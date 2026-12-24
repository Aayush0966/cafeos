import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";
import { openCafe, orderId, prisma } from "./cafe.mts";
import { DEMO_SLUG, ensureDemo, enterDemo, resetDemo } from "../../src/lib/demo.ts";
import { readLedger } from "../../src/lib/till.ts";

after(() => prisma.$disconnect());

test("demo orders stay on Kiln and reset without touching a real café", async () => {
  const real = await openCafe();
  const guest = await real.sit();
  orderId(await guest.order(1));
  const owner = await real.staff("OWNER");
  const before = await readLedger(owner, null);

  await ensureDemo();
  const entered = await enterDemo(2, undefined);
  assert.ok(entered);
  const demo = await prisma.restaurant.findUniqueOrThrow({ where: { slug: DEMO_SLUG } });
  assert.equal(demo.isDemo, true);
  const table = await prisma.cafeTable.findFirstOrThrow({
    where: { restaurantId: demo.id, number: 2 },
  });
  const item = await prisma.menuItem.findFirstOrThrow({ where: { restaurantId: demo.id } });
  const visit = await prisma.visit.create({
    data: { restaurantId: demo.id, tableId: table.id, openTableId: table.id },
  });
  await prisma.order.create({
    data: {
      restaurantId: demo.id,
      tableId: table.id,
      visitId: visit.id,
      clientKey: randomUUID(),
      totalPaisa: item.pricePaisa,
      items: {
        create: {
          nameSnapshot: item.name,
          quantity: 1,
          pricePaisa: item.pricePaisa,
          menuItemId: item.id,
        },
      },
    },
  });

  const afterReal = await readLedger(owner, null);
  assert.equal(afterReal.total, before.total);
  assert.equal(await prisma.order.count({ where: { restaurantId: real.id } }), 1);
  assert.ok((await prisma.order.count({ where: { restaurantId: demo.id } })) >= 1);

  await resetDemo();
  assert.equal(await prisma.order.count({ where: { restaurantId: demo.id } }), 0);
  assert.equal(await prisma.order.count({ where: { restaurantId: real.id } }), 1);
});
