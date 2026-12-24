// A seat is one phone at one table. Scanning the table's code gives the phone a
// random key; everything a guest does afterwards is looked up from that key, and
// nothing the browser says about which table or café it is at is believed.
import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { isCounterCode, judge, type Position } from "./presence";
import { prisma } from "./prisma";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
/** An open visit with no orders for this long belongs to guests who have left. */
export const ABANDONED = 8 * HOUR;
/** Shorter than ABANDONED, so no seat outlives the visit it was part of. */
export const SEAT_LASTS = 6 * HOUR;
/** A location is checked again after this; phones that allowed it once do so unasked. */
const PLACE_LASTS = 20 * MINUTE;
const CODE_LASTS = 3 * HOUR;
/** Wrong counter codes a table may try before it has to wait. */
const MAX_TRIES = 10;
const TRIES_LAST = 30 * MINUTE;
/** Scans kept per table that have not led to anything. */
const MAX_IDLE = 40;

const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const isKey = (value: unknown): value is string =>
  typeof value === "string" && /^[\w-]{43}$/.test(value);

const seatInclude = {
  table: { select: { number: true } },
  restaurant: { select: { timezone: true, latitude: true, longitude: true, isDemo: true } },
} satisfies Prisma.SeatInclude;
export type Seat = Prisma.SeatGetPayload<{ include: typeof seatInclude }>;

export async function findSeat(key: string | undefined): Promise<Seat | null> {
  if (!isKey(key)) return null;
  return prisma.seat.findFirst({
    where: {
      keyHash: hash(key),
      expiresAt: { gt: new Date() },
      table: { isActive: true },
    },
    include: seatInclude,
  });
}

/**
 * Holds the table's row until the transaction ends, so two phones at one table
 * cannot open two visits, place one order twice or pay for the same cup.
 */
export const lockTable = (tx: Prisma.TransactionClient, tableId: string) =>
  tx.$queryRaw`SELECT 1 FROM "CafeTable" WHERE "id" = ${tableId} FOR UPDATE`;

/**
 * The visit a seat is part of: the first one at its table that was not over yet
 * when the guest joined. Once that one is settled, so is the seat, and ordering
 * again takes a new scan.
 */
export const visitOf = ({ tableId, joinedAt }: Pick<Seat, "tableId" | "joinedAt">) =>
  ({
    where: {
      tableId,
      OR: [
        { closedAt: null, lastOrderAt: { gt: new Date(Date.now() - ABANDONED) } },
        ...(joinedAt ? [{ closedAt: { gt: joinedAt } }] : []),
      ],
    },
    orderBy: { openedAt: "asc" },
  }) satisfies Prisma.VisitFindFirstArgs;

async function isOver(tx: Prisma.TransactionClient, seat: Seat) {
  if (!seat.joinedAt) return false;
  const visit = await tx.visit.findFirst({ ...visitOf(seat), select: { closedAt: true } });
  return !!visit?.closedAt;
}

/**
 * Sits a phone down at the table whose code it scanned, and returns the key it
 * should keep. A phone that is still part of the table's visit keeps its seat.
 */
export async function takeSeat(token: string, held: string | undefined) {
  if (!/^[\w-]{1,64}$/.test(token)) return null;
  const table = await prisma.cafeTable.findFirst({
    where: { qrToken: token, isActive: true, number:{gt:0} },
    select: { id: true, restaurantId: true },
  });
  if (!table) return null;
  const seat = await findSeat(held);
  if (held && seat?.tableId === table.id && !(await isOver(prisma, seat))) return held;

  const key = randomBytes(32).toString("base64url");
  const now = Date.now();
  const idle = await prisma.seat.findMany({
    where: { tableId: table.id, joinedAt: null },
    orderBy: { createdAt: "desc" },
    skip: MAX_IDLE - 1,
    select: { id: true },
  });
  await prisma.$transaction([
    prisma.seat.deleteMany({
      where: {
        tableId: table.id,
        OR: [{ expiresAt: { lt: new Date(now) } }, { id: { in: idle.map(({ id }) => id) } }],
      },
    }),
    prisma.seat.create({
      data: {
        keyHash: hash(key),
        tableId: table.id,
        restaurantId: table.restaurantId,
        expiresAt: new Date(now + SEAT_LASTS),
      },
    }),
  ]);
  return key;
}

export type Presence = "here" | "far" | "vague" | "wrong" | "wait" | "over";

async function join(tx: Prisma.TransactionClient, seat: Seat, lasts: number) {
  if (await isOver(tx, seat)) return "over" as const;
  const now = new Date();
  const until = new Date(now.getTime() + lasts);
  await tx.seat.update({
    where: { id: seat.id },
    data: {
      joinedAt: seat.joinedAt ?? now,
      hereUntil: seat.hereUntil && seat.hereUntil > until ? seat.hereUntil : until,
    },
  });
  return "here" as const;
}

/** Checks where a phone says it is. The position itself is not kept. */
export async function proveByPlace(seat: Seat, input: unknown): Promise<Presence> {
  const phone = parsePosition(input);
  const cafe = await prisma.restaurant.findUniqueOrThrow({
    where: { id: seat.restaurantId },
    select: { latitude: true, longitude: true, radiusMetres: true },
  });
  const { latitude, longitude, radiusMetres } = cafe;
  if (!phone || latitude === null || longitude === null) return "vague";
  const verdict = judge({ latitude, longitude, radiusMetres }, phone);
  return verdict === "here" ? join(prisma, seat, PLACE_LASTS) : verdict;
}

export async function proveByCode(seat: Seat, input: unknown): Promise<Presence> {
  const code = typeof input === "string" ? input.slice(0, 20).replace(/\D/g, "") : "";
  return prisma.$transaction(async (tx) => {
    // Tries are counted one at a time, so many at once can't slip past the limit.
    await lockTable(tx, seat.tableId);
    const { codeTries, codeTriesFrom, restaurant } = await tx.cafeTable.findUniqueOrThrow({
      where: { id: seat.tableId },
      select: {
        codeTries: true,
        codeTriesFrom: true,
        restaurant: { select: { counterKey: true } },
      },
    });
    const now = Date.now();
    const recent = !!codeTriesFrom && now - codeTriesFrom.getTime() < TRIES_LAST;
    if (recent && codeTries >= MAX_TRIES) return "wait";
    if (isCounterCode(restaurant.counterKey, code, now)) return join(tx, seat, CODE_LASTS);
    await tx.cafeTable.update({
      where: { id: seat.tableId },
      data: recent
        ? { codeTries: { increment: 1 } }
        : { codeTries: 1, codeTriesFrom: new Date(now) },
    });
    return "wrong";
  });
}

function parsePosition(input: unknown): Position | null {
  if (typeof input !== "object" || input === null) return null;
  const { latitude, longitude, accuracy } = input as Record<string, unknown>;
  const within = (value: unknown, min: number, max: number): value is number =>
    typeof value === "number" && value >= min && value <= max;
  return within(latitude, -90, 90) && within(longitude, -180, 180) && within(accuracy, 0, 1e7)
    ? { latitude, longitude, accuracy }
    : null;
}
