// Server side of guest ordering. Every query starts from a guest's seat, and
// everything else is looked up inside that seat's table and restaurant.
import type { Prisma } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { randomBytes } from "node:crypto";
import { balance, guestNames, hasReference, METHODS, shareOf, type Method, type Split } from "./bill";
import {
  describe,
  dishImage,
  MAX_LINES,
  MAX_NAME,
  MAX_NOTE,
  MAX_QUANTITY,
  priceItem,
  type Cafe,
  type Category,
  type Item,
  type LineInput,
} from "./menu";
import { discounted } from "./receipt";
import { prisma } from "./prisma";
import { isMoving, minutesNeeded } from "./progress";
import { lockTable, visitOf, type Seat } from "./seat";
import type { Bill, Payer, TableView, VisitView } from "./visit";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
/** Orders the kitchen has not looked at yet, per table. Stops runaway phones. */
const MAX_WAITING = 12;

const itemInclude = {
  modifiers: {
    orderBy: { sortOrder: "asc" },
    include: { group: { include: { options: { orderBy: { sortOrder: "asc" } } } } },
  },
} satisfies Prisma.MenuItemInclude;

function toItem(
  row: Prisma.MenuItemGetPayload<{ include: typeof itemInclude }>,
): Item {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    image: dishImage(row.name, row.imageUrl),
    price: row.pricePaisa,
    isAvailable: row.isAvailable,
    isVeg: row.isVeg,
    isSpicy: row.isSpicy,
    groups: row.modifiers.map(({ group }) => ({
      id: group.id,
      name: group.name,
      min: group.minSelect,
      max: group.maxSelect,
      options: group.options.map((option) => ({
        id: option.id,
        name: option.name,
        hint: option.hint,
        price: option.pricePaisa,
        isDefault: option.isDefault,
        isAvailable: option.isAvailable,
      })),
    })),
  };
}

/** Everything on a café's menu shares this tag; clear it when the menu changes. */
export const menuTag = (restaurantId: string) => `menu:${restaurantId}`;

/** A café's menu, by its public name. It says nothing about tables. */
export async function getMenu(slug: string) {
  "use cache";
  return readMenu({ slug });
}
export async function getMenuFor({ restaurantId }: Pick<Seat, "restaurantId">) {
  const menu = await getMenuById(restaurantId);
  if (!menu) throw new Error("A seat's restaurant is always there");
  return menu;
}
async function getMenuById(id: string) {
  "use cache";
  return readMenu({ id });
}

async function readMenu(where: { id: string } | { slug: string }): Promise<Cafe | null> {
  // Prices and stock are checked again when an order is placed.
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  const restaurant = await prisma.restaurant.findUnique({
    where,
    select: { id: true, name: true, slug: true, priceNote: true },
  });
  if (!restaurant) return null;
  const { id: restaurantId, name, slug, priceNote } = restaurant;
  cacheTag(menuTag(restaurantId));

  const orderBy = [{ sortOrder: "asc" }, { name: "asc" }] as const;
  const [categories, items] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId },
      orderBy: [...orderBy],
    }),
    prisma.menuItem.findMany({
      where: { restaurantId },
      orderBy: [...orderBy],
      include: itemInclude,
    }),
  ]);
  const inCategory = (id: string | null) =>
    items.filter((item) => item.categoryId === id).map(toItem);
  const menu: Category[] = [
    ...categories.map(({ id, name }) => ({ id, name, items: inCategory(id) })),
    { id: "more", name: "More", items: inCategory(null) },
  ];
  return {
    name,
    slug,
    priceNote,
    categories: menu.filter((category) => category.items.length),
  };
}

const visitInclude = {
  orders: {
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: {
          options: { orderBy: { position: "asc" } },
          menuItem: { select: { imageUrl: true } },
        },
      },
    },
  },
  billRequests: { orderBy: { createdAt: "asc" }, include: { items: true } },
  payments: {
    orderBy: { createdAt: "asc" },
    include: {
      request: { select: { guestKey: true } },
      reversedBy: { select: { id: true } },
    },
  },
} satisfies Prisma.VisitInclude;

/**
 * What a guest may know about their table. A phone that has not proved it is in
 * the café learns only whether anyone has ordered there, never what.
 */
export async function readTable(seat: Seat): Promise<TableView> {
  if (!seat.joinedAt) {
    const visit = await prisma.visit.findFirst({ ...visitOf(seat), select: { id: true } });
    return { seat: "new", open: !!visit, visit: null };
  }
  const visit = await prisma.visit.findFirst({ ...visitOf(seat), include: visitInclude });
  return {
    seat: visit?.closedAt ? "over" : "here",
    open: !!visit && !visit.closedAt,
    visit: visit && (await describeVisit(seat, visit)),
  };
}

async function describeVisit(
  { id: guest, restaurantId, restaurant: { timezone } }: Seat,
  visit: Prisma.VisitGetPayload<{ include: typeof visitInclude }>,
): Promise<VisitView> {
  const clock = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });
  const time = (date: Date | null) => date && clock.format(date);

  const queued = visit.orders.filter(
    (order) => order.status === "PLACED" || order.status === "ACCEPTED",
  );
  const kitchen = queued.length
    ? await prisma.order.findMany({ where: inKitchen(restaurantId), select: { createdAt: true } })
    : [];

  const owed = balance(visit.orders, visit.payments);
  const open = visit.billRequests.filter(({ paidAt }) => !paidAt);
  const mine = open.find((request) => request.guestKey === guest);
  const others = open.filter((request) => request !== mine);
  const taken = countItems(others);
  const paid = countItems(visit.billRequests.filter(({ paidAt }) => paidAt));
  const prices = new Map(
    visit.orders.flatMap(({ items }) => items.map((item) => [item.id, item.pricePaisa])),
  );
  const name = guestNames([...visit.orders.toReversed(), ...visit.billRequests].map(({ guestKey }) => guestKey));
  const payers: Payer[] = [
    ...visit.payments
      .filter(({ reversesId, reversedBy }) => !reversesId && !reversedBy)
      .map((payment) => ({
        id: payment.id,
        who: payment.payerName ?? "At the counter",
        isMe: payment.request?.guestKey === guest,
        method: payment.method,
        amount: payment.amountPaisa,
        isPaid: true,
      })),
    ...open
      .map((request) => ({
        id: request.id,
        who: request.payerName ?? name(request.guestKey),
        isMe: request === mine,
        method: request.method,
        amount: shareOf(
          owed,
          request.split,
          request.people,
          request.items.reduce(
            (sum, { orderItemId, quantity }) => sum + (prices.get(orderItemId) ?? 0) * quantity,
            0,
          ),
        ),
        isPaid: false,
      }))
      .filter(({ amount }) => amount > 0),
  ];

  return {
    id: visit.id,
    settled: visit.closedAt !== null,
    orders: visit.orders.map((order) => ({
      id: order.id,
      status: order.status,
      times: [
        clock.format(order.createdAt),
        time(order.acceptedAt),
        time(order.preparingAt),
        time(order.readyAt),
      ],
      ahead: queued.includes(order)
        ? kitchen.filter((other) => other.createdAt < order.createdAt).length
        : 0,
      due:
        order.readyBy && isMoving(order.status) && order.status !== "READY"
          ? {
              at: clock.format(order.readyBy),
              minutes: Math.ceil((order.readyBy.getTime() - Date.now()) / MINUTE),
            }
          : null,
      lines: order.items.map((item) => ({
        id: item.id,
        itemId: item.menuItemId,
        options: item.options.map((option) => option.nameSnapshot),
        note: item.note ?? "",
        name: item.nameSnapshot,
        image: dishImage(item.nameSnapshot, item.menuItem?.imageUrl ?? null),
        detail: [
          describe(item.options.map((option) => option.nameSnapshot)),
          item.note,
        ]
          .filter(Boolean)
          .join(". "),
        quantity: item.quantity,
        unit: item.pricePaisa,
        taken: taken.get(item.id) ?? 0,
        paid: paid.get(item.id) ?? 0,
      })),
    })),
    owed,
    bill: mine
      ? {
          split: mine.split,
          people: mine.people,
          method: mine.method,
          name: mine.payerName ?? "",
          amount: mine.amountPaisa,
          items: Object.fromEntries(
            mine.items.map((item) => [item.orderItemId, item.quantity]),
          ),
        }
      : null,
    evenly: others.find(({ split }) => split === "EVEN")?.people ?? null,
    payers,
  };
}

/** Orders the kitchen still has to make. One this old was forgotten. */
const inKitchen = (restaurantId: string) =>
  ({
    restaurantId,
    status: { in: ["PLACED", "ACCEPTED", "PREPARING"] },
    createdAt: { gt: new Date(Date.now() - 3 * HOUR) },
  }) satisfies Prisma.OrderWhereInput;

/** How many of each order line some requests cover. */
function countItems(requests: { items: { orderItemId: string; quantity: number }[] }[]) {
  const counts = new Map<string, number>();
  for (const { orderItemId, quantity } of requests.flatMap(({ items }) => items))
    counts.set(orderItemId, (counts.get(orderItemId) ?? 0) + quantity);
  return counts;
}

export type OrderProblem = "invalid" | "here" | "over" | "changed" | "busy";

export async function createOrder(
  seat: Pick<Seat,"id"|"tableId"|"restaurantId"|"joinedAt"|"hereUntil">,
  input: unknown,
  counter?: {visit:string|null;discountBps:number;actorId:string},
): Promise<{ orderId: string } | { problem: OrderProblem }> {
  const order = parseOrder(input);
  if (!order) return { problem: "invalid" };
  const { id: guest, tableId, restaurantId } = seat;

  return prisma.$transaction(async (tx) => {
    await lockTable(tx, tableId);

    const place = await tx.cafeTable.findFirst({
      where: {id:tableId, restaurantId, isActive:true},
      select: {restaurant:{select:{taxBps:true,serviceBps:true}}},
    });
    if (!place) return {problem:"over" as const};
    // A QR replacement or archive may have revoked the seat while this
    // order was waiting for the table lock.
    if (!counter && !await tx.seat.findFirst({
      where:{id:guest,tableId,restaurantId,expiresAt:{gt:new Date()}},select:{id:true},
    })) return {problem:"over" as const};

    // A retry of an order that did arrive.
    const before = await tx.order.findUnique({
      where: { clientKey: order.key },
      select: { id: true, guestKey: true, tableId:true },
    });
    if (before)
      return before.guestKey === guest && before.tableId===tableId
        ? { orderId: before.id }
        : { problem: "invalid" as const };

    let visit = counter
      ? await tx.visit.findUnique({where:{openTableId:tableId}})
      : await tx.visit.findFirst(visitOf(seat));
    if(counter && (visit?.id??null)!==counter.visit) return {problem:"changed" as const};
    if (visit?.closedAt) return { problem: "over" as const };
    if (!seat.hereUntil || seat.hereUntil < new Date()) return { problem: "here" as const };

    const rows = await tx.menuItem.findMany({
      where: { restaurantId, id: { in: order.lines.map((line) => line.itemId) } },
      include: itemInclude,
    });
    const items = new Map(rows.map((row) => [row.id, toItem(row)]));
    const lines = order.lines.flatMap((line) => {
      const item = items.get(line.itemId);
      const priced = item && priceItem(item, line.optionIds);
      return priced ? [{ ...line, ...priced, unit:discounted(priced.unit,counter?.discountBps??0), name: item.name }] : [];
    });
    const total = lines.reduce((sum, line) => sum + line.unit * line.quantity, 0);
    // Never charge an amount the guest has not seen.
    if (lines.length !== order.lines.length || total > 2147483647 || total !== order.expected)
      return { problem: "changed" as const };

    const now = new Date();
    if (!visit) {
      // Whoever left without settling frees the table for the next guests.
      const left = await tx.visit.findUnique({ where: { openTableId: tableId } });
      if (left)
        await tx.visit.update({
          where: { id: left.id },
          data: { openTableId: null, closedAt: left.lastOrderAt, closeNote:"Automatically closed after eight hours without orders" },
        });
    }
    if (visit) {
      const waiting = await tx.order.count({
        where: { visitId: visit.id, status: "PLACED" },
      });
      if (waiting >= MAX_WAITING) return { problem: "busy" as const };
      await tx.visit.update({ where: { id: visit.id }, data: { lastOrderAt: now } });
    } else {
      visit = await tx.visit.create({
        data: { restaurantId, tableId, openTableId: tableId, openedAt: now, lastOrderAt: now },
      });
    }

    const ahead = await tx.order.count({ where: inKitchen(restaurantId) });
    const minutes = minutesNeeded(rows.map(({ prepMinutes }) => prepMinutes), ahead);

    const { id } = await tx.order.create({
      data: {
        restaurantId,
        tableId,
        visitId: visit.id,
        guestKey: guest,
        clientKey: order.key,
        totalPaisa: total,
        ...place.restaurant,
        discountBps:counter?.discountBps??0,
        createdAt: now,
        readyBy: new Date(now.getTime() + minutes * MINUTE),
        items: {
          create: lines.map((line, position) => ({
            menuItemId: line.itemId,
            position,
            nameSnapshot: line.name,
            pricePaisa: line.unit,
            quantity: line.quantity,
            note: line.note || null,
            options: {
              create: line.options.map((option, i) => ({
                position: i,
                nameSnapshot: option.name,
                pricePaisa: option.price,
              })),
            },
          })),
        },
      },
    });
    if(counter)await tx.cafeEvent.create({data:{
      restaurantId, actorId:counter.actorId, action:"Staff order",
      detail:id+" · "+total+" paisa · "+counter.discountBps/100+"% off",
    }});
    // Save actual use with the order. Tomorrow's recipe may be different.
    const recipe=await tx.recipePart.findMany({
      where:{itemId:{in:lines.map(l=>l.itemId)},stock:{restaurantId}}
    });
    const uses=new Map<string,number>();
    for(const part of recipe){
      const count=lines.filter(l=>l.itemId===part.itemId).reduce((sum,l)=>sum+l.quantity,0);
      uses.set(part.stockId,(uses.get(part.stockId)??0)+count*part.quantity);
    }
    for(const stockId of Array.from(uses.keys()).sort()){
      const quantity=uses.get(stockId)!;
      await tx.stockItem.update({where:{id:stockId,restaurantId},data:{quantity:{decrement:quantity}}});
      await tx.stockUse.create({data:{orderId:id,stockId,quantity}});
    }
    return { orderId: id };
  });
}

export async function requestBill(
  { id: guest, tableId, joinedAt }: Seat,
  input: unknown,
): Promise<"ok" | "invalid" | "changed"> {
  const bill = parseBill(input);
  if (!bill || !joinedAt) return "invalid";

  return prisma.$transaction(async (tx) => {
    await lockTable(tx, tableId);
    const visit = await tx.visit.findFirst({
      ...visitOf({ tableId, joinedAt }),
      include: visitInclude,
    });
    if (!visit || visit.closedAt) return "changed";

    const mine = visit.billRequests.find(({ guestKey, paidAt }) => guestKey === guest && !paidAt);
    const items = Object.entries(bill.split === "ITEMS" ? bill.items : {});
    let sum = 0;
    if (bill.split === "ITEMS") {
      const lines = new Map(
        visit.orders
          .filter((order) => order.status !== "CANCELLED")
          .flatMap((order) => order.items)
          .map((item) => [item.id, item]),
      );
      const taken = countItems(visit.billRequests.filter((request) => request !== mine));
      for (const [id, quantity] of items) {
        const line = lines.get(id);
        if (!line || quantity > line.quantity - (taken.get(id) ?? 0)) return "changed";
        sum += line.pricePaisa * quantity;
      }
    }
    const amount = shareOf(balance(visit.orders, visit.payments), bill.split, bill.people, sum);
    if (amount <= 0 || amount !== bill.amount) return "changed";

    const data = {
      split: bill.split,
      people: bill.split === "EVEN" ? bill.people : 1,
      method: bill.method,
      payerName: bill.name || null,
      amountPaisa: amount,
    };
    const create = items.map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
    if (mine)
      await tx.billRequest.update({
        where: { id: mine.id },
        data: { ...data, items: { deleteMany: {}, create } },
      });
    else
      await tx.billRequest.create({
        data: { ...data, visitId: visit.id, guestKey: guest, items: { create } },
      });
    return "ok";
  });
}

/**
 * Records an eSewa or Khalti payment after the wallet confirms it.
 * Cash still waits for the cashier. A retry of a payment that already landed is fine.
 */
export async function settleWallet({
  id: guest,
  tableId,
  joinedAt,
  restaurantId,
}: Seat): Promise<"ok" | "invalid" | "changed"> {
  if (!joinedAt) return "invalid";
  return prisma.$transaction(async (tx) => {
    await lockTable(tx, tableId);
    const visit = await tx.visit.findFirst({
      ...visitOf({ tableId, joinedAt }),
      include: visitInclude,
    });
    if (!visit || visit.closedAt) return "changed";
    const request = visit.billRequests.find(({ guestKey, paidAt }) => guestKey === guest && !paidAt);
    if (!request) {
      const paid = visit.payments.some(
        (payment) =>
          payment.request?.guestKey === guest && !payment.reversedBy && payment.amountPaisa > 0,
      );
      return paid ? "ok" : "invalid";
    }
    if (!hasReference(request.method)) return "invalid";

    const prices = new Map(
      visit.orders.flatMap(({ items }) => items.map((item) => [item.id, item.pricePaisa])),
    );
    const owed = balance(visit.orders, visit.payments);
    const amount = shareOf(
      owed,
      request.split,
      request.people,
      request.items.reduce(
        (sum, { orderItemId, quantity }) => sum + (prices.get(orderItemId) ?? 0) * quantity,
        0,
      ),
    );
    if (amount <= 0 || amount > owed.remaining) return "changed";

    const key = randomBytes(16).toString("hex");
    const reference = `${request.method}-${key.slice(0, 12).toUpperCase()}`;
    const name = guestNames(
      [...visit.orders.toReversed(), ...visit.billRequests].map(({ guestKey }) => guestKey),
    );
    await tx.payment.create({
      data: {
        restaurantId,
        visitId: visit.id,
        requestId: request.id,
        split: request.split,
        amountPaisa: amount,
        method: request.method,
        reference,
        referenceKey: `${restaurantId}:${request.method}:${reference}`,
        payerName: request.payerName ?? name(guest),
        clientKey: `wallet-${key}`,
      },
    });
    await tx.billRequest.update({
      where: { id: request.id },
      data: { paidAt: new Date() },
    });
    return "ok";
  });
}

// Server actions are public endpoints: check everything that arrives.

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string =>
  typeof value === "string" && /^[\w-]{1,64}$/.test(value);
const isCount = (value: unknown, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= max;

function parseOrder(input: unknown) {
  if (!isRecord(input) || !isId(input.key) || input.key.length < 16) return null;
  if (!Number.isSafeInteger(input.expected) || !Array.isArray(input.lines)) return null;
  if (!input.lines.length || input.lines.length > MAX_LINES) return null;
  const lines: LineInput[] = [];
  for (const line of input.lines) {
    if (!isRecord(line) || !isId(line.itemId)) return null;
    if (!isCount(line.quantity, MAX_QUANTITY) || typeof line.note !== "string") return null;
    if (!Array.isArray(line.optionIds) || line.optionIds.length > 40) return null;
    if (!line.optionIds.every(isId)) return null;
    lines.push({
      itemId: line.itemId,
      optionIds: line.optionIds,
      // PostgreSQL text cannot hold NUL.
      note: line.note.replaceAll("\0", "").trim().slice(0, MAX_NOTE),
      quantity: line.quantity,
    });
  }
  return { key: input.key, expected: input.expected as number, lines };
}

function parseBill(input: unknown): Bill | null {
  if (!isRecord(input) || !isRecord(input.items)) return null;
  const { split, method, people, name, amount, items } = input;
  if (!["WHOLE", "ITEMS", "EVEN"].includes(split as string)) return null;
  if (!METHODS.includes(method as Method) || typeof name !== "string") return null;
  if (!isCount(people, 20) || !Number.isSafeInteger(amount)) return null;
  const chosen = Object.entries(items);
  if (chosen.length > 400) return null;
  if (!chosen.every(([id, n]) => isId(id) && isCount(n, MAX_QUANTITY))) return null;
  return {
    split: split as Split,
    method: method as Method,
    people,
    name: name.replaceAll("\0", "").trim().slice(0, MAX_NAME),
    amount: amount as number,
    items: items as Record<string, number>,
  };
}
