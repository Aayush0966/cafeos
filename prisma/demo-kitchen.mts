// Stands in for the kitchen and cashier until those screens exist. While it
// runs, orders at the sample café move along on their own and a requested bill
// is settled. It touches no other café.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
const STEP = Number(process.argv[2] ?? 6) * 1000;
const steps = [
  { from: "PLACED", to: "ACCEPTED", at: "acceptedAt" },
  { from: "ACCEPTED", to: "PREPARING", at: "preparingAt" },
  { from: "PREPARING", to: "READY", at: "readyAt" },
  { from: "READY", to: "SERVED", at: "servedAt" },
] as const;

const cafe = await prisma.restaurant.findUnique({
  where: { slug: "kiln-coffee-house" },
});
if (!cafe) throw new Error("Run `pnpm db:seed` first.");
const restaurantId = cafe.id;
console.log(`Kitchen open. Orders move every ${STEP / 1000} seconds. Ctrl+C to stop.`);

async function tick() {
  const now = new Date();
  const due = { lt: new Date(now.getTime() - STEP + 500) };
  // Last stage first, so an order moves one stage at a time.
  for (const { from, to, at } of steps.toReversed()) {
    const { count } = await prisma.order.updateMany({
      where: { restaurantId, status: from, updatedAt: due },
      data: { status: to, [at]: now },
    });
    if (count) console.log(`${count} order(s) ${to.toLowerCase()}`);
  }
  const { count } = await prisma.visit.updateMany({
    where: { restaurantId, closedAt: null, billRequests: { some: { updatedAt: due } } },
    data: { closedAt: now, openTableId: null },
  });
  if (count) console.log(`${count} table(s) paid`);
}

for (;;) {
  await tick();
  await new Promise((done) => setTimeout(done, 1000));
}
