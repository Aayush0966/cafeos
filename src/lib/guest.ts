// Server side of guest ordering. Every query starts from a guest's seat, and
// everything else is looked up inside that seat's table and restaurant.
import type { Prisma } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import {
  describe,
  dishImage,
  evenShare,
  MAX_LINES,
  MAX_NOTE,
  MAX_QUANTITY,
  priceItem,
  type Cafe,
  type Category,
  type Item,
  type LineInput,
} from "./menu";
import { prisma } from "./prisma";
import { lockTable, visitOf, type Seat } from "./seat";
import type { Bill, Method, Split, TableView, VisitView } from "./visit";

const HOUR = 60 * 60 * 1000;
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
  billRequests: { include: { items: true } },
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
    ? await prisma.order.findMany({
        where: {
          restaurantId,
          status: { in: ["PLACED", "ACCEPTED", "PREPARING"] },
          createdAt: { gt: new Date(Date.now() - 3 * HOUR) },
        },
        select: { createdAt: true },
      })
    : [];

  const mine = visit.billRequests.find((request) => request.guestKey === guest);
  const others = visit.billRequests.filter((request) => request !== mine);
  const taken = new Map<string, number>();
  for (const { orderItemId, quantity } of others.flatMap((other) => other.items))
    taken.set(orderItemId, (taken.get(orderItemId) ?? 0) + quantity);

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
      lines: order.items.map((item) => ({
        id: item.id,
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
      })),
    })),
    total: visitTotal(visit.orders),
    bill: mine
      ? {
          split: mine.split,
          people: mine.people,
          method: mine.method,
          amount: mine.amountPaisa,
          items: Object.fromEntries(
            mine.items.map((item) => [item.orderItemId, item.quantity]),
          ),
        }
      : null,
    askedByOthers: others.reduce((sum, other) => sum + other.amountPaisa, 0),
  };
}

const visitTotal = (orders: { status: string; totalPaisa: number }[]) =>
  orders.reduce(
    (sum, order) => sum + (order.status === "CANCELLED" ? 0 : order.totalPaisa),
    0,
  );

export type OrderProblem = "invalid" | "here" | "over" | "changed" | "busy";

export async function createOrder(
  seat: Seat,
  input: unknown,
): Promise<{ orderId: string } | { problem: OrderProblem }> {
  const order = parseOrder(input);
  if (!order) return { problem: "invalid" };
  const { id: guest, tableId, restaurantId } = seat;

  return prisma.$transaction(async (tx) => {
    await lockTable(tx, tableId);

    // A retry of an order that did arrive.
    const before = await tx.order.findUnique({
      where: { clientKey: order.key },
      select: { id: true, guestKey: true },
    });
    if (before)
      return before.guestKey === guest
        ? { orderId: before.id }
        : { problem: "invalid" as const };

    let visit = await tx.visit.findFirst(visitOf(seat));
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
      return priced ? [{ ...line, ...priced, name: item.name }] : [];
    });
    const total = lines.reduce((sum, line) => sum + line.unit * line.quantity, 0);
    // Never charge an amount the guest has not seen.
    if (lines.length !== order.lines.length || total !== order.expected)
      return { problem: "changed" as const };

    const now = new Date();
    if (!visit) {
      // Whoever left without settling frees the table for the next guests.
      const left = await tx.visit.findUnique({ where: { openTableId: tableId } });
      if (left)
        await tx.visit.update({
          where: { id: left.id },
          data: { openTableId: null, closedAt: left.lastOrderAt },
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

    const { id } = await tx.order.create({
      data: {
        restaurantId,
        tableId,
        visitId: visit.id,
        guestKey: guest,
        clientKey: order.key,
        totalPaisa: total,
        createdAt: now,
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

    const total = visitTotal(visit.orders);
    let amount = total;
    const items = Object.entries(bill.split === "ITEMS" ? bill.items : {});
    if (bill.split === "EVEN") amount = evenShare(total, bill.people).share;
    if (bill.split === "ITEMS") {
      const lines = new Map(
        visit.orders
          .filter((order) => order.status !== "CANCELLED")
          .flatMap((order) => order.items)
          .map((item) => [item.id, item]),
      );
      const others = visit.billRequests
        .filter((request) => request.guestKey !== guest)
        .flatMap((request) => request.items);
      amount = 0;
      for (const [id, quantity] of items) {
        const line = lines.get(id);
        const taken = others
          .filter((other) => other.orderItemId === id)
          .reduce((sum, other) => sum + other.quantity, 0);
        if (!line || quantity > line.quantity - taken) return "changed";
        amount += line.pricePaisa * quantity;
      }
    }
    if (amount <= 0 || amount !== bill.amount) return "changed";

    const data = {
      split: bill.split,
      people: bill.split === "EVEN" ? bill.people : 1,
      method: bill.method,
      amountPaisa: amount,
    };
    const create = items.map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
    await tx.billRequest.upsert({
      where: { visitId_guestKey: { visitId: visit.id, guestKey: guest } },
      create: { ...data, visitId: visit.id, guestKey: guest, items: { create } },
      update: { ...data, items: { deleteMany: {}, create } },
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
  const { split, method, people, amount, items } = input;
  if (!["WHOLE", "ITEMS", "EVEN"].includes(split as string)) return null;
  if (!["CASH", "CARD", "QR"].includes(method as string)) return null;
  if (!isCount(people, 20) || !Number.isSafeInteger(amount)) return null;
  const chosen = Object.entries(items);
  if (chosen.length > 400) return null;
  if (!chosen.every(([id, n]) => isId(id) && isCount(n, MAX_QUANTITY))) return null;
  return {
    split: split as Split,
    method: method as Method,
    people,
    amount: amount as number,
    items: items as Record<string, number>,
  };
}
