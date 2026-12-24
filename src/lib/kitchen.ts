// The kitchen's side of an order.
import type { Prisma } from "@prisma/client";
import { balance } from "./bill";
import { prisma } from "./prisma";
import { canCancel, lastStatus, nextStatus, REACHED, type Status } from "./progress";
import { lockTable } from "./seat";
import { check, type Staff } from "./staff";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
/** Older than this, an order was forgotten rather than still being made. */
const STALE = 18 * HOUR;

export type Ticket = {
  id: string;
  /** Null once its table has been removed. */
  table: number | null;
  status: Status;
  /** Times are in milliseconds, so a board can count up from them. */
  placedAt: number;
  readyBy: number | null;
  readyAt: number | null;
  lines: { id: string; name: string; quantity: number; options: string[]; note: string | null }[];
};
/** `now` is the server's clock. A tablet's own may be wrong. */
export type Board = { now: number; tickets: Ticket[] };

export async function readBoard(staff: Staff): Promise<Board> {
  check(staff, "cook");
  const now = Date.now();
  const orders = await prisma.order.findMany({
    where: {
      restaurantId: staff.restaurantId,
      status: { in: ["PLACED", "ACCEPTED", "PREPARING", "READY"] },
      createdAt: { gt: new Date(now - STALE) },
    },
    orderBy: { createdAt: "asc" },
    include: {
      table: { select: { number: true } },
      items: {
        orderBy: { position: "asc" },
        include: { options: { orderBy: { position: "asc" } } },
      },
    },
  });
  return {
    now,
    tickets: orders.map((order) => ({
      id: order.id,
      table: order.table?.number ?? null,
      status: order.status,
      placedAt: order.createdAt.getTime(),
      readyBy: order.readyBy?.getTime() ?? null,
      readyAt: order.readyAt?.getTime() ?? null,
      lines: order.items.map((item) => ({
        id: item.id,
        name: item.nameSnapshot,
        quantity: item.quantity,
        options: item.options.map((option) => option.nameSnapshot),
        note: item.note,
      })),
    })),
  };
}

export type MoveProblem = "moved" | "invalid" | "paid";

/**
 * Moves an order one step on or back. `from` is what the board showed, so two
 * people tapping the same ticket move it once.
 */
export async function moveOrder(
  staff: Staff,
  input: { id: unknown; from: unknown; to: unknown },
): Promise<MoveProblem | null> {
  const { id } = input;
  const from = input.from as Status;
  const to = input.to as Status;
  if (typeof id !== "string") return "invalid";
  if (to === "CANCELLED") return canCancel(from) ? cancelOrder(staff, id, from) : "invalid";
  const on = to === nextStatus(from);
  if (!to || (!on && to !== lastStatus(from))) return "invalid";
  check(staff, from === "READY" && on ? "serve" : "cook");
  const at = REACHED[(on ? to : from) as keyof typeof REACHED];
  const { count } = await prisma.order.updateMany({
    where: { id, restaurantId: staff.restaurantId, status: from },
    data: { status: to, [at]: on ? new Date() : null },
  });
  return count ? null : "moved";
}

async function cancelOrder(staff: Staff, id: string, from: Status): Promise<MoveProblem | null> {
  check(staff, "serve");
  const { restaurantId } = staff;
  const order = await prisma.order.findFirst({
    where: { id, restaurantId },
    select: { tableId: true, visitId: true },
  });
  if (!order) return "moved";
  return prisma.$transaction(async (tx) => {
    // Nobody can pay for it, or ask to, while it is being taken off the bill.
    if (order.tableId) await lockTable(tx, order.tableId);
    if (order.visitId) {
      const { visitId } = order;
      const orders = await tx.order.findMany({ where: { visitId, id: { not: id } } });
      const payments = await tx.payment.findMany({ where: { visitId } });
      const { total, paid } = balance(orders, payments);
      if (paid > total) return "paid";
    }
    const { count } = await tx.order.updateMany({
      where: { id, restaurantId, status: from },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    if (!count) return "moved";
    const used=await tx.stockUse.findMany({where:{orderId:id},orderBy:{stockId:"asc"}});
    for(const part of used){
      await tx.stockItem.update({where:{id:part.stockId,restaurantId},data:{quantity:{increment:part.quantity}}});
    }
    await tx.cafeEvent.create({data:{actorId:staff.userId,restaurantId,action:"Cancelled order",detail:id}});
    await dropFromRequests(tx, id);
    return null;
  });
}

/** Guests who asked to pay for something in a cancelled order no longer do. */
async function dropFromRequests(tx: Prisma.TransactionClient, orderId: string) {
  const asked = { orderItem: { orderId }, request: { paidAt: null } };
  const rows = await tx.billRequestItem.findMany({ where: asked, select: { requestId: true } });
  if (!rows.length) return;
  await tx.billRequestItem.deleteMany({ where: asked });
  await tx.billRequest.deleteMany({
    where: {
      id: { in: rows.map(({ requestId }) => requestId) },
      split: "ITEMS",
      items: { none: {} },
    },
  });
}

/** Tells the guest it will take this much longer than they were told. */
export async function delayOrder(staff: Staff, id: unknown, minutes: number) {
  check(staff, "cook");
  if (typeof id !== "string") return;
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id,
        restaurantId: staff.restaurantId,
        status: { in: ["PLACED", "ACCEPTED", "PREPARING"] },
      },
      select: { readyBy: true },
    });
    if (!order) return;
    const from = Math.max(Date.now(), order.readyBy?.getTime() ?? 0);
    await tx.order.update({ where: { id }, data: { readyBy: new Date(from + minutes * MINUTE) } });
  });
}

export type Stock = { name: string; items: { id: string; name: string; isAvailable: boolean }[] }[];

export async function readStock(staff: Staff): Promise<Stock> {
  check(staff, "cook");
  const { restaurantId } = staff;
  const items = await prisma.menuItem.findMany({
    where: { restaurantId },
    orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, isAvailable: true, category: { select: { name: true } } },
  });
  const sections = new Map<string, Stock[number]["items"]>();
  for (const { category, ...item } of items) {
    const name = category?.name ?? "More";
    sections.set(name, [...(sections.get(name) ?? []), item]);
  }
  return Array.from(sections, ([name, items]) => ({ name, items }));
}

export async function setStock(staff: Staff, id: unknown, isAvailable: unknown) {
  check(staff, "cook");
  if (typeof id !== "string" || typeof isAvailable !== "boolean") return;
  await prisma.menuItem.updateMany({
    where: { id, restaurantId: staff.restaurantId },
    data: { isAvailable },
  });
}
