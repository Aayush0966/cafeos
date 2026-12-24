import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";
import { openCafe, orderId, prisma } from "./cafe.mts";
import { readTable, requestBill } from "../../src/lib/guest.ts";
import { delayOrder, moveOrder, readBoard, readStock, setStock } from "../../src/lib/kitchen.ts";
import { closeVisit, readLedger, readTill, takePayment, undoPayment } from "../../src/lib/till.ts";
import type { Bill } from "../../src/lib/visit.ts";

after(() => prisma.$disconnect());

const ask = (bill: Partial<Bill>): Bill => ({
  split: "WHOLE",
  people: 1,
  method: "CASH",
  name: "",
  amount: 0,
  items: {},
  ...bill,
});
const pay = (more: Record<string, unknown>) => ({
  requestId: null,
  method: "CASH",
  reference: null,
  tendered: null,
  key: randomUUID(),
  ...more,
});

test("an order goes from the table to the kitchen, back to the guest, and is paid", async () => {
  const cafe = await openCafe();
  const [kitchen, cashier] = [await cafe.staff("KITCHEN"), await cafe.staff("CASHIER")];
  const guest = await cafe.sit();
  const id = orderId(await guest.order(2, 1, { note: "No sugar" }));

  const { tickets } = await readBoard(kitchen);
  assert.deepEqual(
    tickets.map(({ table, status, lines }) => [
      table,
      status,
      lines.map((l) => [l.name, l.quantity, l.note]),
    ]),
    [
      [
        1,
        "PLACED",
        [
          ["Chiya", 2, "No sugar"],
          ["Momo", 1, "No sugar"],
        ],
      ],
    ],
  );
  for (const [from, to] of [
    ["PLACED", "ACCEPTED"],
    ["ACCEPTED", "PREPARING"],
    ["PREPARING", "READY"],
  ])
    assert.equal(await moveOrder(kitchen, { id, from, to }), null);
  assert.equal(await moveOrder(cashier, { id, from: "READY", to: "SERVED" }), null);
  assert.equal((await readBoard(kitchen)).tickets.length, 0);

  const seen = (await readTable(await guest.seat())).visit!;
  assert.equal(seen.orders[0].status, "SERVED");
  assert.ok(seen.orders[0].times.every(Boolean));

  assert.equal(
    await requestBill(await guest.seat(), ask({ amount: 68000, method: "ESEWA" })),
    "ok",
  );
  const [table] = (await readTill(cashier)).tables;
  assert.deepEqual(
    [table.owed.remaining, table.asked[0].amount, table.asked[0].who],
    [68000, 68000, "Guest 1"],
  );
  const { visitId } = table;
  const payment = pay({
    visitId,
    requestId: table.asked[0].id,
    amount: 68000,
    method: "ESEWA",
    reference: "0a1b 2c",
  });
  assert.equal(await takePayment(cashier, payment), null);
  assert.equal(await takePayment(cashier, payment), null, "a retry is fine");
  assert.equal(await closeVisit(cashier, { visitId, reason: null }), null);

  const over = await readTable(await guest.seat());
  assert.equal(over.seat, "over");
  assert.deepEqual(
    over.visit!.payers.map(({ isMe, amount, isPaid }) => [isMe, amount, isPaid]),
    [[true, 68000, true]],
  );
  assert.deepEqual(await guest.order(1), { problem: "over" });

  const ledger = await readLedger(cashier, null);
  assert.equal(ledger.entries.length, 1, "and recorded once");
  assert.equal(ledger.entries[0].reference, "0A1B2C");
  assert.deepEqual(ledger.totals.find(({ method }) => method === "ESEWA")?.amount, 68000);
});

test("two people tapping one ticket move it once, and a wrong tap can be taken back", async () => {
  const cafe = await openCafe();
  const kitchen = await cafe.staff("KITCHEN");
  const id = orderId(await (await cafe.sit()).order(1));
  const taps = await Promise.all(
    [1, 2, 3].map(() => moveOrder(kitchen, { id, from: "PLACED", to: "ACCEPTED" })),
  );
  assert.deepEqual(taps.sort(), ["moved", "moved", null]);
  assert.equal(
    await moveOrder(kitchen, { id, from: "ACCEPTED", to: "READY" }),
    "invalid",
    "no skipping",
  );
  assert.equal(await moveOrder(kitchen, { id, from: "ACCEPTED", to: "PLACED" }), null);
  const order = await prisma.order.findUniqueOrThrow({ where: { id } });
  assert.deepEqual([order.status, order.acceptedAt], ["PLACED", null]);
});

test("guests are told when to expect an order, and told again when it slips", async () => {
  const cafe = await openCafe();
  const kitchen = await cafe.staff("KITCHEN");
  const guest = await cafe.sit();
  orderId(await guest.order(1));
  const id = orderId(await guest.order(1, 1));
  const due = async () =>
    (await readTable(await guest.seat())).visit!.orders.find((order) => order.id === id)!.due;
  assert.equal((await due())?.minutes, 17, "the slowest dish, and one order ahead");
  await delayOrder(kitchen, id, 5);
  assert.equal((await due())?.minutes, 22);
  await prisma.order.update({
    where: { id },
    data: { readyBy: new Date(Date.now() - 10 * 60000) },
  });
  assert.ok((await due())!.minutes < 0);
  await delayOrder(kitchen, id, 5);
  assert.equal((await due())?.minutes, 5, "counted from now, not from a time long gone");
});

test("a table can split its bill, and every share adds up", async () => {
  const cafe = await openCafe();
  const cashier = await cafe.staff("CASHIER");
  const [one, two, three] = [await cafe.sit(), await cafe.sit(), await cafe.sit()];
  const first = orderId(await one.order(2, 1));
  orderId(await two.order(0, 1));
  const chiya = (
    await prisma.orderItem.findFirstOrThrow({ where: { orderId: first, nameSnapshot: "Chiya" } })
  ).id;

  // One guest pays for a cup of their own.
  assert.equal(
    await requestBill(
      await one.seat(),
      ask({ split: "ITEMS", items: { [chiya]: 1 }, amount: 15000, name: "Asha" }),
    ),
    "ok",
  );
  assert.equal(
    await requestBill(
      await two.seat(),
      ask({ split: "ITEMS", items: { [chiya]: 2 }, amount: 30000 }),
    ),
    "changed",
    "one of the two cups is spoken for",
  );
  let [table] = (await readTill(cashier)).tables;
  const { visitId } = table;
  assert.deepEqual([table.asked[0].who, table.asked[0].items], ["Asha", "Chiya"]);
  assert.equal(
    await takePayment(
      cashier,
      pay({ visitId, requestId: table.asked[0].id, amount: 15000, tendered: 50000 }),
    ),
    null,
  );

  // The other two split what is left: 91000 paisa, in whole rupees.
  assert.equal(
    await requestBill(await two.seat(), ask({ split: "EVEN", people: 2, amount: 45500 })),
    "ok",
  );
  assert.equal(
    await requestBill(await three.seat(), ask({ split: "EVEN", people: 2, amount: 45500 })),
    "ok",
  );
  for (const left of [45500, 0]) {
    [table] = (await readTill(cashier)).tables;
    assert.equal(
      await takePayment(cashier, pay({ visitId, requestId: table.asked[0].id, amount: 45500 })),
      null,
    );
    assert.equal((await readTill(cashier)).tables[0].owed.remaining, left);
  }
  const { visit } = await readTable(await three.seat());
  assert.deepEqual(
    visit!.payers.map(({ who, isMe, amount }) => [who, isMe, amount]),
    [
      ["Asha", false, 15000],
      ["Guest 2", false, 45500],
      ["Guest 3", true, 45500],
    ],
  );

  // Someone orders another cup, and can ask to pay again.
  orderId(await one.order(1));
  assert.equal(await requestBill(await one.seat(), ask({ amount: 15000 })), "ok");
});

test("nobody pays more than is owed, twice, or with a code already used", async () => {
  const cafe = await openCafe();
  const cashier = await cafe.staff("CASHIER");
  for (const table of [0, 1]) orderId(await (await cafe.sit(table)).order(1, 1));
  const [a, b] = (await readTill(cashier)).tables;
  assert.equal(await takePayment(cashier, pay({ visitId: a.visitId, amount: 53001 })), "changed");
  assert.equal(
    await takePayment(cashier, pay({ visitId: a.visitId, amount: 1000, tendered: 500 })),
    "short",
  );
  assert.equal(
    await takePayment(cashier, pay({ visitId: a.visitId, amount: 1000, method: "KHALTI" })),
    "reference",
  );
  assert.equal(
    await takePayment(
      cashier,
      pay({ visitId: a.visitId, amount: 1000, method: "CARD", reference: "ABCD" }),
    ),
    "invalid",
  );
  assert.equal(await takePayment(cashier, pay({ visitId: a.visitId, amount: -1000 })), "invalid");

  const khalti = { method: "KHALTI", reference: "TX12345", amount: 1000 };
  assert.equal(await takePayment(cashier, pay({ ...khalti, visitId: a.visitId })), null);
  assert.equal(
    await takePayment(cashier, pay({ ...khalti, visitId: b.visitId, reference: "tx 12345" })),
    "used",
  );

  const rush = await Promise.all(
    [1, 2, 3].map(() => takePayment(cashier, pay({ visitId: b.visitId, amount: 53000 }))),
  );
  assert.deepEqual(rush.sort(), ["changed", "changed", null]);
});

test("a payment is undone, never erased, and its table opens again", async () => {
  const cafe = await openCafe();
  const [cashier, manager] = [await cafe.staff("CASHIER"), await cafe.staff("MANAGER")];
  const guest = await cafe.sit();
  orderId(await guest.order(1));
  await requestBill(await guest.seat(), ask({ amount: 15000 }));
  const [{ visitId, asked }] = (await readTill(cashier)).tables;
  await takePayment(
    cashier,
    pay({ visitId, requestId: asked[0].id, amount: 15000, method: "ESEWA", reference: "WRONG1" }),
  );
  await closeVisit(cashier, { visitId, reason: null });
  const [entry] = (await readLedger(manager, null)).entries;

  await assert.rejects(
    undoPayment(cashier, { id: entry.id, reason: "Typed it wrong" }),
    /may not correct/,
  );
  assert.equal(await undoPayment(manager, { id: entry.id, reason: "" }), "reason");
  assert.equal(await undoPayment(manager, { id: entry.id, reason: "It was cash" }), null);
  assert.equal(await undoPayment(manager, { id: entry.id, reason: "It was cash" }), "undone");

  const [table] = (await readTill(cashier)).tables;
  assert.deepEqual([table.visitId, table.owed.remaining, table.asked.length], [visitId, 15000, 1]);
  assert.equal(
    await takePayment(cashier, pay({ visitId, requestId: table.asked[0].id, amount: 15000 })),
    null,
  );
  const ledger = await readLedger(manager, null);
  assert.deepEqual(
    ledger.entries.map(({ amount }) => amount),
    [15000, -15000, 15000],
  );
  assert.equal(ledger.total, 15000);
});

test("only a manager closes a table that still owes, and says why", async () => {
  const cafe = await openCafe();
  const [cashier, manager] = [await cafe.staff("CASHIER"), await cafe.staff("MANAGER")];
  orderId(await (await cafe.sit()).order(1));
  const [{ visitId }] = (await readTill(cashier)).tables;
  assert.equal(await closeVisit(cashier, { visitId, reason: null }), "owed");
  await assert.rejects(closeVisit(cashier, { visitId, reason: "They left" }), /may not correct/);
  assert.equal(await closeVisit(manager, { visitId, reason: "They left" }), null);
  const { unpaid } = await readLedger(manager, null);
  assert.deepEqual(
    unpaid.map(({ amount, note }) => [amount, note]),
    [[15000, "They left"]],
  );
});

test("a cancelled order leaves the bill, unless it has been paid for", async () => {
  const cafe = await openCafe();
  const [kitchen, cashier] = [await cafe.staff("KITCHEN"), await cafe.staff("CASHIER")];
  const guest = await cafe.sit();
  const [first, second] = [orderId(await guest.order(1)), orderId(await guest.order(0, 1))];
  const momo = (await prisma.orderItem.findFirstOrThrow({ where: { orderId: second } })).id;
  await requestBill(
    await guest.seat(),
    ask({ split: "ITEMS", items: { [momo]: 1 }, amount: 38000 }),
  );

  assert.equal(await moveOrder(kitchen, { id: second, from: "PLACED", to: "CANCELLED" }), null);
  const [table] = (await readTill(cashier)).tables;
  assert.deepEqual([table.owed.total, table.asked.length], [15000, 0]);

  await takePayment(cashier, pay({ visitId: table.visitId, amount: 15000 }));
  assert.equal(await moveOrder(kitchen, { id: first, from: "PLACED", to: "CANCELLED" }), "paid");
});

test("one café never sees or touches another's", async () => {
  const [ours, theirs] = [await openCafe(), await openCafe()];
  const [mine, their] = [await ours.staff("OWNER"), await theirs.staff("OWNER")];
  const id = orderId(await (await theirs.sit()).order(1));
  const [{ visitId }] = (await readTill(their)).tables;
  await takePayment(their, pay({ visitId, amount: 5000 }));
  const [entry] = (await readLedger(their, null)).entries;

  assert.equal((await readBoard(mine)).tickets.length, 0);
  assert.equal((await readTill(mine)).tables.length, 0);
  assert.equal((await readLedger(mine, null)).entries.length, 0);
  assert.equal(await moveOrder(mine, { id, from: "PLACED", to: "ACCEPTED" }), "moved");
  assert.equal(await moveOrder(mine, { id, from: "PLACED", to: "CANCELLED" }), "moved");
  assert.equal(await takePayment(mine, pay({ visitId, amount: 1000 })), "invalid");
  assert.equal(await undoPayment(mine, { id: entry.id, reason: "Not mine" }), "invalid");
  assert.equal(await closeVisit(mine, { visitId, reason: "Not mine" }), "invalid");
  await setStock(mine, theirs.chiya.id, false);
  assert.ok(
    (await readStock(their)).flatMap(({ items }) => items).every(({ isAvailable }) => isAvailable),
  );
});

test("a dish the kitchen has run out of can't be ordered", async () => {
  const cafe = await openCafe();
  await setStock(await cafe.staff("KITCHEN"), cafe.momo.id, false);
  const guest = await cafe.sit();
  assert.deepEqual(await guest.order(0, 1), { problem: "changed" });
  orderId(await guest.order(1));
});

test("an order sent twice is saved once", async () => {
  const guest = await (await openCafe()).sit();
  const key = randomUUID();
  const sent = await Promise.all([1, 2, 3].map(() => guest.order(1, 0, { key })));
  assert.equal(new Set(sent.map(orderId)).size, 1);
});

test("an abandoned unpaid visit stays in its original day's ledger",async()=>{
 const cafe=await openCafe();
 const manager=await cafe.staff("MANAGER");
 const first=await cafe.sit();
 orderId(await first.order(1));
 const [old]=(await readTill(manager)).tables;
 const lastOrderAt=new Date(Date.now()-9*3600000);
 await prisma.visit.update({where:{id:old.visitId},data:{lastOrderAt,openedAt:lastOrderAt}});
 const second=await cafe.sit();
 orderId(await second.order(2));
 const day=new Intl.DateTimeFormat("en-CA",{dateStyle:"short",timeZone:cafe.timezone}).format(lastOrderAt);
 const ledger=await readLedger(manager,day);
 assert.equal(ledger.unpaid[0]?.amount,15000);
 assert.equal((await readTable(await second.seat())).visit?.owed.total,30000);
});
test("reversal on a reused table does not charge the next party or disappear",async()=>{
 const cafe=await openCafe();
 const manager=await cafe.staff("MANAGER");
 orderId(await (await cafe.sit()).order(1));
 const [old]=(await readTill(manager)).tables;
 assert.equal(await takePayment(manager,pay({visitId:old.visitId,amount:15000})),null);
 const [entry]=(await readLedger(manager,null)).entries;
 await closeVisit(manager,{visitId:old.visitId,reason:null});
 orderId(await (await cafe.sit()).order(2));
 assert.equal(await undoPayment(manager,{id:entry.id,reason:"Wrong till"}),null);
 assert.equal((await readTill(manager)).tables[0].owed.remaining,30000);
 assert.equal((await readLedger(manager,null)).unpaid[0]?.amount,15000);
});
