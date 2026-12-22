// Server side of guest ordering. Every query starts from a table's QR token,
// and everything else is looked up inside that table's restaurant.
import type { Prisma } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import {
  describe,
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
import type { Bill, Method, Split, VisitView } from "./visit";

const HOUR = 60 * 60 * 1000;
/** An open visit with no orders for this long belongs to guests who have left. */
const ABANDONED = 8 * HOUR;
/** How long guests can still look at a bill they have settled. */
const KEEP_SETTLED = 2 * HOUR;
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
    image: row.imageUrl,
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

export async function getCafe(token: string): Promise<Cafe | null> {
  "use cache";
  // Prices and stock are checked again when an order is placed.
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });

  const table = await prisma.cafeTable.findFirst({
    where: { qrToken: token, isActive: true },
    include: { restaurant: true },
  });
  if (!table) return null;
  cacheTag(menuTag(table.restaurantId));

  const orderBy = [{ sortOrder: "asc" }, { name: "asc" }] as const;
  const [categories, items] = await Promise.all([
    prisma.menuCategory.findMany({
      where: { restaurantId: table.restaurantId },
      orderBy: [...orderBy],
    }),
    prisma.menuItem.findMany({
      where: { restaurantId: table.restaurantId },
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
    name: table.restaurant.name,
    priceNote: table.restaurant.priceNote,
    table: table.number,
    categories: menu.filter((category) => category.items.length),
  };
}

function findTable(token: string) {
  return prisma.cafeTable.findFirst({
    where: { qrToken: token, isActive: true },
    select: { id: true, restaurantId: true, restaurant: { select: { timezone: true } } },
  });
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
 * The visit this guest belongs to: the one they ordered in, even just after it
 * was settled, or else whatever is open at the table.
 */
async function findVisit(tableId: string, guest: string | undefined) {
  const now = Date.now();
  const open: Prisma.VisitWhereInput = {
    tableId,
    closedAt: null,
    lastOrderAt: { gt: new Date(now - ABANDONED) },
  };
  if (guest) {
    const mine = await prisma.visit.findFirst({
      where: {
        AND: [
          {
            OR: [
              open,
              { tableId, closedAt: { gt: new Date(now - KEEP_SETTLED) } },
            ],
          },
          {
            OR: [
              { orders: { some: { guestKey: guest } } },
              { billRequests: { some: { guestKey: guest } } },
            ],
          },
        ],
      },
      orderBy: { openedAt: "desc" },
      include: visitInclude,
    });
    if (mine) return mine;
  }
  return prisma.visit.findFirst({ where: open, include: visitInclude });
}

export async function readVisit(
  token: string,
  guest: string | undefined,
): Promise<VisitView | null> {
  const table = await findTable(token);
  if (!table) return null;
  const visit = await findVisit(table.id, guest);
  if (!visit) return null;

  const clock = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: table.restaurant.timezone,
  });
  const time = (date: Date | null) => date && clock.format(date);

  const queued = visit.orders.filter(
    (order) => order.status === "PLACED" || order.status === "ACCEPTED",
  );
  const kitchen = queued.length
    ? await prisma.order.findMany({
        where: {
          restaurantId: table.restaurantId,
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
        image: item.menuItem?.imageUrl ?? null,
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

/**
 * Holds the table's row until the transaction ends, so two phones at one table
 * cannot open two visits, place one order twice or pay for the same cup.
 */
const lockTable = (tx: Prisma.TransactionClient, tableId: string) =>
  tx.$queryRaw`SELECT 1 FROM "CafeTable" WHERE "id" = ${tableId} FOR UPDATE`;

export type OrderProblem = "invalid" | "table" | "changed" | "busy";

export async function createOrder(
  token: string,
  guest: string,
  input: unknown,
): Promise<{ orderId: string } | { problem: OrderProblem; restaurantId?: string }> {
  const order = parseOrder(input);
  if (!order) return { problem: "invalid" };
  const table = await findTable(token);
  if (!table) return { problem: "table" };
  const { id: tableId, restaurantId } = table;

  return prisma.$transaction(async (tx) => {
    await lockTable(tx, tableId);

    // A retry of an order that did arrive.
    const before = await tx.order.findUnique({
      where: { clientKey: order.key },
      select: { id: true, tableId: true },
    });
    if (before)
      return before.tableId === tableId
        ? { orderId: before.id }
        : { problem: "invalid" as const };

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
      return { problem: "changed" as const, restaurantId };

    const now = new Date();
    let visit = await tx.visit.findUnique({ where: { openTableId: tableId } });
    if (visit && now.getTime() - visit.lastOrderAt.getTime() > ABANDONED) {
      await tx.visit.update({
        where: { id: visit.id },
        data: { openTableId: null, closedAt: now },
      });
      visit = null;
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
  token: string,
  guest: string,
  input: unknown,
): Promise<"ok" | "invalid" | "changed"> {
  const bill = parseBill(input);
  const table = bill && (await findTable(token));
  if (!table) return "invalid";

  return prisma.$transaction(async (tx) => {
    await lockTable(tx, table.id);
    const visit = await tx.visit.findUnique({
      where: { openTableId: table.id },
      include: visitInclude,
    });
    if (!visit) return "changed";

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
