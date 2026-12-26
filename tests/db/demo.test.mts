import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";
import { openCafe, orderId, prisma } from "./cafe.mts";
import { DEMO_SLUG, ensureDemo, enterDemo, resetDemo } from "../../src/lib/demo.ts";
import { requestBill, settleWallet } from "../../src/lib/guest.ts";
import { findSeat } from "../../src/lib/seat.ts";
import { readLedger } from "../../src/lib/till.ts";
import type { Bill } from "../../src/lib/visit.ts";

after(() => prisma.$disconnect());

test("demo orders stay on Kiln and reset without touching a real café", async () => {
  const real = await openCafe();
  const guest = await real.sit();
  orderId(await guest.order(1));
  const owner = await real.staff("OWNER");
  const before = await readLedger(owner, null);

  await ensureDemo();
  await resetDemo();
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
  // Reset puts the sample order back, and touches nothing else.
  const after = await prisma.order.findMany({ where: { restaurantId: demo.id } });
  assert.equal(after.length, 1);
  assert.equal(after[0].guestKey, "demo-sample");
  assert.equal(await prisma.order.count({ where: { restaurantId: real.id } }), 1);
});

const ask = (bill: Partial<Bill>): Bill => ({
  split: "WHOLE",
  people: 1,
  method: "ESEWA",
  name: "",
  amount: 0,
  items: {},
  ...bill,
});

test("eSewa and Khalti settle when the wallet confirms, in a real café and the demo", async () => {
  const real = await openCafe();
  const realGuest = await real.sit();
  orderId(await realGuest.order(1));
  const realSeat = await realGuest.seat();
  assert.equal(await requestBill(realSeat, ask({ amount: real.chiya.pricePaisa })), "ok");
  assert.equal(await prisma.payment.count({ where: { restaurantId: real.id } }), 0);
  assert.equal(await settleWallet(realSeat), "ok");
  const realPaid = await prisma.payment.findFirstOrThrow({ where: { restaurantId: real.id } });
  assert.equal(realPaid.method, "ESEWA");
  assert.equal(realPaid.amountPaisa, real.chiya.pricePaisa);
  assert.match(realPaid.reference ?? "", /^ESEWA-/);
  assert.equal(await settleWallet(realSeat), "ok");

  await ensureDemo();
  await resetDemo();
  const entered = await enterDemo(3, undefined);
  assert.ok(entered);
  const seat = await findSeat(entered.seatKey);
  assert.ok(seat?.joinedAt);
  const item = await prisma.menuItem.findFirstOrThrow({
    where: { restaurantId: seat.restaurantId, modifiers: { none: {} } },
  });
  const { createOrder } = await import("../../src/lib/guest.ts");
  const placed = await createOrder(seat, {
    key: randomUUID(),
    expected: item.pricePaisa,
    lines: [{ itemId: item.id, quantity: 1, optionIds: [], note: "" }],
  });
  assert.ok(!("problem" in placed));
  assert.equal(await requestBill(seat, ask({ amount: item.pricePaisa, method: "KHALTI" })), "ok");
  assert.equal(await settleWallet(seat), "ok");
  const paid = await prisma.payment.findFirstOrThrow({
    where: { restaurantId: seat.restaurantId, visit: { tableId: seat.tableId } },
  });
  assert.equal(paid.method, "KHALTI");
  assert.equal(paid.amountPaisa, item.pricePaisa);
  assert.match(paid.reference ?? "", /^KHALTI-/);
  assert.equal(
    await prisma.billRequest.count({
      where: { visit: { restaurantId: seat.restaurantId, tableId: seat.tableId }, paidAt: null },
    }),
    0,
  );
  await resetDemo();
});

test("a public demo visit cannot turn a matching non-demo café into Kiln", async () => {
  const demo = await ensureDemo();
  assert.ok(demo);
  const where = { id: demo.cafe.id };
  await prisma.restaurant.update({ where, data: { isDemo: false } });
  try {
    assert.equal(await ensureDemo(), null);
    assert.equal(await enterDemo(2, undefined), null);
    assert.equal((await prisma.restaurant.findUniqueOrThrow({ where })).isDemo, false);
  } finally {
    await prisma.restaurant.update({ where, data: { isDemo: true } });
  }
});
