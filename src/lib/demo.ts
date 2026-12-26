// The public demo is Kiln Coffee House, a separate tenant marked isDemo.
// Visitors pick a table, then use the same guest, kitchen and cashier screens
// as a real café. Reset clears Kiln's orders and payments, then puts the
// sample order back, so the demo is ready to show again.
import type { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { hashPassword } from "./password";
import { prisma } from "./prisma";
import { findSeat, SEAT_LASTS, takeSeat } from "./seat";
import { openSession } from "./staff";

export const DEMO_SLUG = "kiln-coffee-house";
export const DEMO_OWNER_EMAIL = "demo-owner@kiln.cafeos";
const PLACE_LASTS = 3 * 60 * 60 * 1000;

const dishes = [
  { name: "Cappuccino", rupees: 320, veg: true, takes: 4 },
  { name: "Flat white", rupees: 340, veg: true, takes: 4 },
  { name: "Espresso", rupees: 180, veg: true, takes: 3 },
  { name: "Chicken momo", rupees: 380, spicy: true, takes: 15 },
  { name: "Almond croissant", rupees: 310, takes: 3 },
];

export async function demoCafe() {
  return prisma.restaurant.findFirst({
    where: { slug: DEMO_SLUG, isDemo: true },
    include: {
      tables: { where: { isActive: true, number: { gt: 0 } }, orderBy: { number: "asc" } },
    },
  });
}

/** Makes sure Kiln exists as the demo tenant, with tables, a short menu and a demo owner. */
export async function ensureDemo() {
  let cafe = await prisma.restaurant.findUnique({
    where: { slug: DEMO_SLUG },
    include: { tables: true, items: { select: { id: true } }, memberships: true },
  });
  if (!cafe) {
    cafe = await prisma.restaurant.create({
      data: {
        name: "Kiln Coffee House",
        slug: DEMO_SLUG,
        isDemo: true,
        priceNote: "Tax and service are already included.",
        tables: { create: Array.from({ length: 8 }, (_, i) => ({ number: i + 1 })) },
      },
      include: { tables: true, items: { select: { id: true } }, memberships: true },
    });
  } else if (!cafe.isDemo) {
    // Only the seed or migration can designate an existing café as the demo.
    return null;
  }
  if (!cafe.tables.length) {
    await prisma.cafeTable.createMany({
      data: Array.from({ length: 8 }, (_, i) => ({ restaurantId: cafe!.id, number: i + 1 })),
    });
  }
  if (!cafe.items.length) {
    const category = await prisma.menuCategory.create({
      data: { restaurantId: cafe.id, name: "Menu", sortOrder: 0 },
    });
    await prisma.menuItem.createMany({
      data: dishes.map((dish, sortOrder) => ({
        restaurantId: cafe!.id,
        categoryId: category.id,
        name: dish.name,
        pricePaisa: dish.rupees * 100,
        isVeg: !!dish.veg,
        isSpicy: !!dish.spicy,
        prepMinutes: dish.takes,
        sortOrder,
      })),
    });
  }
  let owner = await prisma.user.findUnique({
    where: { email: DEMO_OWNER_EMAIL },
    include: { memberships: { where: { restaurantId: cafe.id } } },
  });
  if (!owner) {
    owner = await prisma.user.create({
      data: {
        email: DEMO_OWNER_EMAIL,
        name: "Demo owner",
        passwordHash: await hashPassword(randomBytes(24).toString("base64url")),
        memberships: { create: { restaurantId: cafe.id, role: "OWNER" } },
      },
      include: { memberships: { where: { restaurantId: cafe.id } } },
    });
  } else if (!owner.memberships.length) {
    await prisma.membership.create({
      data: { userId: owner.id, restaurantId: cafe.id, role: "OWNER" },
    });
    owner = await prisma.user.findUniqueOrThrow({
      where: { email: DEMO_OWNER_EMAIL },
      include: { memberships: { where: { restaurantId: cafe.id } } },
    });
  }
  const demo = await demoCafe();
  return demo && { cafe: demo, membershipId: owner.memberships[0].id };
}

/** Sits the visitor at a Kiln table and opens a demo staff session for kitchen and cashier. */
export async function enterDemo(tableNumber: number, heldSeat: string | undefined) {
  const demo = await ensureDemo();
  if (!demo) return null;
  const { cafe, membershipId } = demo;
  const table = cafe.tables.find((row) => row.number === tableNumber);
  if (!table) return null;
  const seatKey = await takeSeat(table.qrToken, heldSeat);
  if (!seatKey) return null;
  const seat = await findSeat(seatKey);
  if (seat?.restaurant.isDemo) {
    const now = new Date();
    await prisma.seat.update({
      where: { id: seat.id },
      data: {
        joinedAt: seat.joinedAt ?? now,
        hereUntil: new Date(now.getTime() + PLACE_LASTS),
        expiresAt: new Date(now.getTime() + SEAT_LASTS),
      },
    });
  }
  return { seatKey, staffKey: await openSession(membershipId) };
}

/** The sample order the demo opens with: Table 1, one Cappuccino and one Flat white. */
const SAMPLE_ORDER = [
  { name: "Cappuccino", quantity: 1 },
  { name: "Flat white", quantity: 1 },
];
const SAMPLE_GUEST_KEY = "demo-sample";

/**
 * Puts the sample order back on Table 1, so the kitchen and Manage have
 * something to show right after a reset. Demo only: the caller has already
 * cleared this tenant, and no other table is touched.
 *
 * Uses the named sample dishes when they are on the menu, and falls back to
 * whatever the menu has when one is missing, so a reset always leaves a
 * sample order behind. A demo with no Table 1 or an empty menu is a broken
 * demo, not an empty one, so that fails loudly instead of silently leaving
 * nothing behind.
 *
 * The sample order lives on a visit that is already closed, so it shows in
 * the kitchen and on Manage without becoming a guest's own order.
 */
async function seedDemoOrder(tx: Prisma.TransactionClient, restaurantId: string) {
  const table = await tx.cafeTable.findFirst({ where: { restaurantId, number: 1 } });
  if (!table) throw new Error("seedDemoOrder: demo has no Table 1");
  const items = await tx.menuItem.findMany({
    where: { restaurantId },
    orderBy: { sortOrder: "asc" },
  });
  if (!items.length) throw new Error("seedDemoOrder: demo menu is empty");
  // Use the named sample dishes when they are on the menu; fall back to
  // whatever the menu has, so a reset always leaves a sample order behind.
  const lines: { item: (typeof items)[number]; quantity: number }[] = [];
  for (const line of SAMPLE_ORDER) {
    const item = items.find((row) => row.name === line.name);
    if (item) lines.push({ item, quantity: line.quantity });
  }
  if (!lines.length) lines.push({ item: items[0], quantity: 1 });
  const cafe = await tx.restaurant.findUniqueOrThrow({
    where: { id: restaurantId },
    select: { taxBps: true, serviceBps: true },
  });
  const now = new Date();
  const total = lines.reduce((sum, { item, quantity }) => sum + item.pricePaisa * quantity, 0);
  const readyBy = new Date(
    now.getTime() + Math.max(...lines.map(({ item }) => item.prepMinutes)) * 60_000,
  );
  // The sample order sits on a visit that is already closed, so a guest
  // sitting down at Table 1 starts a visit of their own instead of
  // inheriting this one as "Your order" (and its bill).
  const visit = await tx.visit.create({
    data: {
      restaurantId,
      tableId: table.id,
      openTableId: null,
      openedAt: now,
      lastOrderAt: now,
      closedAt: now,
      closeNote: "Sample order",
    },
  });
  await tx.order.create({
    data: {
      restaurantId,
      tableId: table.id,
      visitId: visit.id,
      guestKey: SAMPLE_GUEST_KEY,
      clientKey: "demo-sample-order",
      totalPaisa: total,
      taxBps: cafe.taxBps,
      serviceBps: cafe.serviceBps,
      createdAt: now,
      readyBy,
      items: {
        create: lines.map(({ item, quantity }, position) => ({
          menuItemId: item.id,
          position,
          nameSnapshot: item.name,
          pricePaisa: item.pricePaisa,
          quantity,
        })),
      },
    },
  });
}

/** Clears demo orders, payments and seats, then puts the sample order back. Real cafés are left alone. */
export async function resetDemo() {
  const cafe = await prisma.restaurant.findFirst({
    where: { slug: DEMO_SLUG, isDemo: true },
    select: { id: true },
  });
  if (!cafe) return;
  const restaurantId = cafe.id;
  await prisma.$transaction(async (tx) => {
    const used = await tx.stockUse.findMany({ where: { order: { restaurantId } } });
    for (const part of used)
      await tx.stockItem.update({
        where: { id: part.stockId },
        data: { quantity: { increment: part.quantity } },
      });
    await tx.payment.deleteMany({ where: { restaurantId } });
    await tx.billRequest.deleteMany({ where: { visit: { restaurantId } } });
    await tx.stockUse.deleteMany({ where: { order: { restaurantId } } });
    await tx.order.deleteMany({ where: { restaurantId } });
    await tx.visit.deleteMany({ where: { restaurantId } });
    await tx.seat.deleteMany({ where: { restaurantId } });
    await tx.cafeEvent.deleteMany({ where: { restaurantId } });
    await seedDemoOrder(tx, restaurantId);
  });
}
