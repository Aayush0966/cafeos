// The cashier's side: what tables owe, the payments they make, and the ledger.
// CafeOS doesn't move any money. Someone at the café sees the cash, or the
// transfer arriving in the café's eSewa or Khalti, and records it here.
import { Prisma } from "@prisma/client";
import {
  balance,
  guestNames,
  hasReference,
  METHODS,
  shareOf,
  type Balance,
  type Method,
  type Split,
} from "./bill";
import { dayAt, isDay, spanOf } from "./days";
import { describe } from "./menu";
import { CODE_TURN, counterCode } from "./presence";
import { prisma } from "./prisma";
import type { Status } from "./progress";
import { lockTable } from "./seat";
import { check, type Staff } from "./staff";

const visitInclude = {
  table: { select: { number: true } },
  orders: {
    orderBy: { createdAt: "asc" },
    include: {
      items: {
        orderBy: { position: "asc" },
        include: { options: { orderBy: { position: "asc" } } },
      },
    },
  },
  billRequests: {
    orderBy: { createdAt: "asc" },
    include: { items: { include: { orderItem: true } } },
  },
  payments: {
    orderBy: { createdAt: "asc" },
    include: { takenBy: { select: { name: true } }, reversedBy: { select: { id: true } } },
  },
} satisfies Prisma.VisitInclude;
type VisitRow = Prisma.VisitGetPayload<{ include: typeof visitInclude }>;

export type Asked = {
  id: string;
  who: string;
  split: Split;
  people: number;
  method: Method;
  amount: number;
  /** "2 × Cappuccino, Banana bread", for a guest paying for their own. */
  items: string;
  askedAt: number;
};
export type Paid = {
  id: string;
  amount: number;
  method: Method;
  reference: string | null;
  who: string | null;
  by: string | null;
  at: number;
  undone: boolean;
};
export type OpenTable = {
  visitId: string;
  table: number;
  openedAt: number;
  orders: {
    id: string;
    status: Status;
    placedAt: number;
    total: number;
    lines: { id: string; name: string; detail: string; quantity: number; sum: number }[];
  }[];
  owed: Balance;
  asked: Asked[];
  paid: Paid[];
};
export type Till = {
  now: number;
  /** For guests whose phones can't share where they are. */
  code: { digits: string; until: number };
  tables: OpenTable[];
};

const times = (quantity: number, name: string) => (quantity > 1 ? `${quantity} × ${name}` : name);

const nameGuests = ({ orders, billRequests }: VisitRow) =>
  guestNames([...orders, ...billRequests].map(({ guestKey }) => guestKey));

/** What a request comes to now: the bill may have changed since it was made. */
const amountOf = (request: VisitRow["billRequests"][number], owed: Balance) =>
  shareOf(
    owed,
    request.split,
    request.people,
    request.items.reduce(
      (sum, { quantity, orderItem }) => sum + quantity * orderItem.pricePaisa,
      0,
    ),
  );

function toTable(visit: VisitRow): OpenTable {
  const owed = balance(visit.orders, visit.payments);
  const guest = nameGuests(visit);
  return {
    visitId: visit.id,
    table: visit.table.number,
    openedAt: visit.openedAt.getTime(),
    owed,
    orders: visit.orders.map((order) => ({
      id: order.id,
      status: order.status,
      placedAt: order.createdAt.getTime(),
      total: order.totalPaisa,
      lines: order.items.map((item) => ({
        id: item.id,
        name: item.nameSnapshot,
        detail: describe(item.options.map((option) => option.nameSnapshot)),
        quantity: item.quantity,
        sum: item.pricePaisa * item.quantity,
      })),
    })),
    asked: visit.billRequests
      .filter(({ paidAt }) => !paidAt)
      .map((request) => ({
        id: request.id,
        who: request.payerName ?? guest(request.guestKey),
        split: request.split,
        people: request.people,
        method: request.method,
        amount: amountOf(request, owed),
        items: request.items
          .map(({ quantity, orderItem }) => times(quantity, orderItem.nameSnapshot))
          .join(", "),
        askedAt: request.updatedAt.getTime(),
      }))
      .filter(({ amount }) => amount > 0),
    paid: visit.payments
      .filter(({ reversesId }) => !reversesId)
      .map((payment) => ({
        id: payment.id,
        amount: payment.amountPaisa,
        method: payment.method,
        reference: payment.reference,
        who: payment.payerName,
        by: payment.takenBy?.name ?? null,
        at: payment.createdAt.getTime(),
        undone: !!payment.reversedBy,
      })),
  };
}

export async function readTill(staff: Staff): Promise<Till> {
  check(staff, "settle");
  const { restaurantId } = staff;
  const now = Date.now();
  const [visits, { counterKey }] = await Promise.all([
    prisma.visit.findMany({
      where: { restaurantId, closedAt: null },
      orderBy: { table: { number: "asc" } },
      include: visitInclude,
    }),
    prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { counterKey: true },
    }),
  ]);
  return {
    now,
    code: {
      digits: counterCode(counterKey, now),
      until: (Math.floor(now / CODE_TURN) + 1) * CODE_TURN,
    },
    tables: visits.map(toTable),
  };
}

export type PayProblem = "invalid" | "reference" | "used" | "short" | "changed" | "closed";

const isKey = (value: unknown): value is string =>
  typeof value === "string" && /^[\w-]{16,64}$/.test(value);
const isAmount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0;

/** Records money someone at the café has already received. */
export async function takePayment(
  staff: Staff,
  input: Record<string, unknown>,
): Promise<PayProblem | null> {
  check(staff, "settle");
  const { restaurantId } = staff;
  const { visitId, requestId, key, amount, tendered } = input;
  const method = input.method as Method;
  if (typeof visitId !== "string" || !isKey(key) || !isAmount(amount)) return "invalid";
  if (requestId !== null && typeof requestId !== "string") return "invalid";
  if (!METHODS.includes(method)) return "invalid";
  let reference =
    hasReference(method) && typeof input.reference === "string"
      ? input.reference.replace(/\s/g, "").toUpperCase()
      : null;
  // Demo visitors have no real transfer to copy. A unique demo code still lands in the ledger.
  if (hasReference(method) && staff.cafe.isDemo && !reference)
    reference = `DEMO-${key.slice(0, 12).toUpperCase()}`;
  if (hasReference(method) && !/^[A-Z0-9-]{4,40}$/.test(reference ?? "")) return "reference";
  if (tendered !== null && (method !== "CASH" || !isAmount(tendered))) return "invalid";
  if (tendered !== null && tendered < amount) return "short";

  const place = await prisma.visit.findFirst({
    where: { id: visitId, restaurantId },
    select: { tableId: true },
  });
  if (!place) return "invalid";
  try {
    return await prisma.$transaction(async (tx) => {
      await lockTable(tx, place.tableId);
      // A retry of a payment that did arrive.
      const before = await tx.payment.findUnique({ where: { clientKey: key } });
      if (before) return before.visitId === visitId ? null : "invalid";

      const visit = await tx.visit.findUniqueOrThrow({
        where: { id: visitId },
        include: visitInclude,
      });
      if (visit.closedAt) return "closed";
      const owed = balance(visit.orders, visit.payments);
      const request = visit.billRequests.find(({ id, paidAt }) => id === requestId && !paidAt);
      if (requestId && (!request || amountOf(request, owed) !== amount)) return "changed";
      if (amount > owed.remaining) return "changed";

      await tx.payment.create({
        data: {
          restaurantId,
          visitId,
          requestId,
          split: request?.split,
          amountPaisa: amount,
          method,
          reference,
          referenceKey: reference && `${restaurantId}:${method}:${reference}`,
          tenderedPaisa: tendered,
          payerName: request && (request.payerName ?? nameGuests(visit)(request.guestKey)),
          takenById: staff.userId,
          clientKey: key,
        },
      });
      if (request)
        await tx.billRequest.update({ where: { id: request.id }, data: { paidAt: new Date() } });
      return null;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return "used";
    throw error;
  }
}

const reasonFrom = (value: unknown) => {
  const reason = typeof value === "string" ? value.replaceAll("\0", "").trim().slice(0, 200) : "";
  return reason.length >= 3 ? reason : null;
};

export type UndoProblem = "invalid" | "reason" | "undone";
/**
 * Undoes a payment with a second row below zero. If its table has been closed
 * and nobody new has sat down, it opens again, so the right payment can be taken.
 */
export async function undoPayment(
  staff: Staff,
  input: { id: unknown; reason: unknown },
): Promise<UndoProblem | null> {
  check(staff, "correct");
  const { restaurantId } = staff;
  const note = reasonFrom(input.reason);
  if (!note) return "reason";
  if (typeof input.id !== "string") return "invalid";
  const payment = await prisma.payment.findFirst({
    where: { id: input.id, restaurantId, reversesId: null },
    include: { visit: { select: { id: true, tableId: true } } },
  });
  if (!payment) return "invalid";
  const { tableId } = payment.visit;
  return prisma.$transaction(async (tx) => {
    await lockTable(tx, tableId);
    if (await tx.payment.findUnique({ where: { reversesId: payment.id } })) return "undone";
    await tx.payment.create({
      data: {
        restaurantId,
        visitId: payment.visitId,
        split: payment.split,
        amountPaisa: -payment.amountPaisa,
        method: payment.method,
        reference: payment.reference,
        payerName: payment.payerName,
        takenById: staff.userId,
        note,
        reversesId: payment.id,
        clientKey: `undo-${payment.id}`,
      },
    });
    await tx.payment.update({ where: { id: payment.id }, data: { referenceKey: null } });

    if (payment.requestId) await askAgain(tx, payment.requestId);
    const { closedAt } = await tx.visit.findUniqueOrThrow({ where: { id: payment.visitId } });
    const taken = await tx.visit.findUnique({ where: { openTableId: tableId } });
    if (closedAt && taken)
      await tx.visit.update({
        where: { id: payment.visitId },
        data: { closeNote: "Payment reversed after the table was reused" },
      });
    if (closedAt && !taken)
      await tx.visit.update({
        where: { id: payment.visitId },
        data: { closedAt: null, closedById: null, closeNote: null, openTableId: tableId },
      });
    return null;
  });
}

/** The guest is asking to pay again, unless they have asked for something else since. */
async function askAgain(tx: Prisma.TransactionClient, id: string) {
  const { visitId, guestKey } = await tx.billRequest.findUniqueOrThrow({ where: { id } });
  const newer = await tx.billRequest.findFirst({ where: { visitId, guestKey, paidAt: null } });
  if (newer) await tx.billRequest.delete({ where: { id } });
  else await tx.billRequest.update({ where: { id }, data: { paidAt: null } });
}

export type CloseProblem = "invalid" | "owed" | "reason";
/** Ends a visit. With money still owed, only a manager can, and has to say why. */
export async function closeVisit(
  staff: Staff,
  input: { visitId: unknown; reason: unknown },
): Promise<CloseProblem | null> {
  check(staff, "settle");
  const { visitId } = input;
  if (typeof visitId !== "string") return "invalid";
  const place = await prisma.visit.findFirst({
    where: { id: visitId, restaurantId: staff.restaurantId },
    select: { tableId: true },
  });
  if (!place) return "invalid";
  return prisma.$transaction(async (tx) => {
    await lockTable(tx, place.tableId);
    const visit = await tx.visit.findUniqueOrThrow({
      where: { id: visitId },
      include: { orders: true, payments: true },
    });
    if (visit.closedAt) return null;
    let closeNote: string | null = null;
    if (balance(visit.orders, visit.payments).remaining) {
      if (input.reason === null) return "owed";
      check(staff, "correct");
      closeNote = reasonFrom(input.reason);
      if (!closeNote) return "reason";
    }
    await tx.visit.update({
      where: { id: visitId },
      data: { closedAt: new Date(), openTableId: null, closedById: staff.userId, closeNote },
    });
    return null;
  });
}

export type Entry = {
  id: string;
  at: string;
  table: number;
  amount: number;
  method: Method;
  reference: string | null;
  who: string | null;
  by: string | null;
  /** Why it was undone, on the row that undoes it. */
  note: string | null;
  undoes: boolean;
  undone: boolean;
};
export type Ledger = {
  day: string;
  today: string;
  /** Newest first. */
  entries: Entry[];
  totals: { method: Method; amount: number }[];
  total: number;
  unpaid: {
    id: string;
    at: string;
    table: number;
    amount: number;
    note: string;
    by: string | null;
  }[];
};

export async function readLedger(staff: Staff, wanted: unknown): Promise<Ledger> {
  check(staff, "settle");
  const { restaurantId, cafe } = staff;
  const today = dayAt(new Date(), cafe.timezone);
  const day = isDay(wanted) && wanted < today ? wanted : today;
  const { from, to } = spanOf(day, cafe.timezone);
  const clock = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: cafe.timezone,
  });
  const within = { gte: from, lt: to };
  const [payments, unpaid] = await Promise.all([
    prisma.payment.findMany({
      where: { restaurantId, createdAt: within },
      orderBy: { createdAt: "desc" },
      include: {
        takenBy: { select: { name: true } },
        reversedBy: { select: { id: true } },
        visit: { select: { table: { select: { number: true } } } },
      },
    }),
    prisma.visit.findMany({
      where: { restaurantId, closedAt: within },
      orderBy: { closedAt: "desc" },
      include: {
        orders: true,
        payments: true,
        table: { select: { number: true } },
        closedBy: { select: { name: true } },
      },
    }),
  ]);
  const used = [...new Set([...METHODS, ...payments.map(({ method }) => method)])];
  const sum = (rows: typeof payments) => rows.reduce((all, row) => all + row.amountPaisa, 0);
  return {
    day,
    today,
    entries: payments.map((payment) => ({
      id: payment.id,
      at: clock.format(payment.createdAt),
      table: payment.visit.table.number,
      amount: payment.amountPaisa,
      method: payment.method,
      reference: payment.reference,
      who: payment.payerName,
      by: payment.takenBy?.name ?? null,
      note: payment.note,
      undoes: !!payment.reversesId,
      undone: !!payment.reversedBy,
    })),
    totals: used.map((method) => ({
      method,
      amount: sum(payments.filter((payment) => payment.method === method)),
    })),
    total: sum(payments),
    unpaid: unpaid.map((visit) => ({
      id: visit.id,
      at: clock.format(visit.closedAt!),
      table: visit.table.number,
      amount: balance(visit.orders, visit.payments).remaining,
      note: visit.closeNote ?? "Closed with an outstanding balance",
      by: visit.closedBy?.name ?? null,
    })).filter(row=>row.amount>0),
  };
}
