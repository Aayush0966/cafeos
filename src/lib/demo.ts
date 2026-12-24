// The public demo is Kiln Coffee House, a separate tenant marked isDemo.
// Visitors pick a table, then use the same guest, kitchen and cashier screens
// as a real café. Reset clears Kiln's orders and payments only.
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
    await prisma.restaurant.update({ where: { id: cafe.id }, data: { isDemo: true } });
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
  return {
    cafe: (await demoCafe())!,
    membershipId: owner.memberships[0].id,
  };
}

/** Sits the visitor at a Kiln table and opens a demo staff session for kitchen and cashier. */
export async function enterDemo(tableNumber: number, heldSeat: string | undefined) {
  const { cafe, membershipId } = await ensureDemo();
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

/** Clears demo orders, payments and seats. Real cafés are left alone. */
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
  });
}
