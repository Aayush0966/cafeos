import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";
import { openCafe, orderId, PASSWORD, prisma } from "./cafe.mts";
import { isAllowed } from "../../src/lib/limits.ts";
import { readBoard } from "../../src/lib/kitchen.ts";
import { forget, KEEP_DAYS } from "../../src/lib/retention.ts";
import { choosePassword, findStaff, signIn, signOut, switchCafe } from "../../src/lib/staff.ts";
import { addMember, listTeam, removeMember, resetPassword, setRole } from "../../src/lib/team.ts";
import { readLedger, readTill, takePayment } from "../../src/lib/till.ts";
import { requestBill } from "../../src/lib/guest.ts";

after(() => prisma.$disconnect());

const enter = async (email: string, password: string) => {
  const result = await signIn({ email, password }, randomUUID());
  return "key" in result ? findStaff(result.key) : null;
};

test("each role reaches its own screens and no others", async () => {
  const cafe = await openCafe();
  const [kitchen, cashier] = [await cafe.staff("KITCHEN"), await cafe.staff("CASHIER")];
  await readBoard(kitchen);
  await readTill(cashier);
  await assert.rejects(readBoard(cashier), /may not cook/);
  await assert.rejects(readTill(kitchen), /may not settle/);
  await assert.rejects(readLedger(kitchen, null), /may not settle/);
  await assert.rejects(listTeam(cashier), /may not team/);
});

test("signing in takes the right password, and signing out ends it", async () => {
  const cafe = await openCafe();
  const { email } = await cafe.staff("CASHIER");
  assert.deepEqual(await signIn({ email, password: "not the password" }, randomUUID()), {
    problem: "wrong",
  });
  assert.deepEqual(
    await signIn({ email: "nobody@example.com", password: PASSWORD }, randomUUID()),
    { problem: "wrong" },
  );
  assert.deepEqual(await signIn({ email: null, password: { length: 1 } }, randomUUID()), {
    problem: "wrong",
  });
  const result = await signIn(
    { email: ` ${email.toUpperCase()} `, password: PASSWORD },
    randomUUID(),
  );
  assert.ok("key" in result);
  const staff = (await findStaff(result.key))!;
  await signOut(staff);
  assert.equal(await findStaff(result.key), null);
  assert.equal(await findStaff("made-up"), null);
});

test("guessing a password is stopped, without locking the person out", async () => {
  const cafe = await openCafe();
  const { email } = await cafe.staff("CASHIER");
  const thief = randomUUID();
  const tries = [];
  for (let i = 0; i < 9; i++) tries.push(await signIn({ email, password: `guess ${i}` }, thief));
  assert.deepEqual(tries.at(-1), { problem: "wait" });
  assert.deepEqual(await signIn({ email, password: PASSWORD }, thief), { problem: "wait" });
  assert.ok(await enter(email, PASSWORD), "from somewhere else it still works");
});

test("signing in often is no reason to be stopped", async () => {
  const cafe = await openCafe();
  const { email } = await cafe.staff("CASHIER");
  const till = randomUUID();
  for (let i = 0; i < 10; i++) assert.ok("key" in (await signIn({ email, password: PASSWORD }, till)));
  // And it doesn't hand anyone more guesses.
  const tries = [];
  for (let i = 0; i < 9; i++) tries.push(await signIn({ email, password: `guess ${i}` }, till));
  assert.deepEqual(tries.at(-2), { problem: "wrong" });
  assert.deepEqual(tries.at(-1), { problem: "wait" });
});

test("someone new chooses a password before anything else", async () => {
  const cafe = await openCafe();
  const owner = await cafe.staff("OWNER");
  const email = `${randomUUID()}@example.com`;
  const added = await addMember(owner, { name: "Maya", email, role: "KITCHEN" });
  assert.ok("password" in added && added.password);
  assert.deepEqual(await addMember(owner, { name: "Maya", email, role: "KITCHEN" }), {
    problem: "there",
  });

  const maya = (await enter(email, added.password))!;
  assert.ok(maya.mustChoose);
  await assert.rejects(readBoard(maya), /may not cook/);
  const elsewhere = (await enter(email, added.password))!;
  assert.equal(
    await choosePassword(maya, { current: "wrong one here", next: "my own password" }),
    "wrong",
  );
  assert.equal(await choosePassword(maya, { current: added.password, next: "short" }), "short");
  assert.equal(
    await choosePassword(maya, { current: added.password, next: "my own password" }),
    null,
  );
  assert.equal(await prisma.staffSession.count({ where: { id: elsewhere.sessionId } }), 0);
  await readBoard((await enter(email, "my own password"))!);
  assert.equal(await enter(email, added.password), null);
});

test("managers run the team but can't touch owners, and nobody changes themselves", async () => {
  const cafe = await openCafe();
  const [owner, manager, cashier] = [
    await cafe.staff("OWNER"),
    await cafe.staff("MANAGER"),
    await cafe.staff("CASHIER"),
  ];
  assert.equal(await setRole(manager, owner.membershipId, "CASHIER"), "gone");
  assert.equal(await removeMember(manager, owner.membershipId), "gone");
  assert.deepEqual(await resetPassword(manager, owner.membershipId), { problem: "gone" });
  assert.equal(await setRole(manager, cashier.membershipId, "OWNER"), "refused");
  assert.equal(await setRole(manager, manager.membershipId, "KITCHEN"), "gone");
  assert.equal(await setRole(manager, cashier.membershipId, "KITCHEN"), null);

  assert.equal(await removeMember(manager, cashier.membershipId), null);
  assert.equal(
    await prisma.staffSession.count({ where: { id: cashier.sessionId } }),
    0,
    "signed out at once",
  );
});

test("a team is its own café's business, even for someone who works at two", async () => {
  const [ours, theirs] = [await openCafe(), await openCafe()];
  const [mine, their] = [await ours.staff("OWNER"), await theirs.staff("OWNER")];
  const cashier = await theirs.staff("CASHIER");
  assert.equal(await setRole(mine, cashier.membershipId, "KITCHEN"), "gone");
  assert.equal(await removeMember(mine, cashier.membershipId), "gone");
  assert.equal((await listTeam(mine)).length, 1);

  assert.deepEqual(
    await addMember(mine, { name: "Same person", email: cashier.email, role: "KITCHEN" }),
    { password: null },
    "they keep the password they have",
  );
  const here = (await listTeam(mine)).find(({ email }) => email === cashier.email)!;
  assert.deepEqual(await resetPassword(mine, here.id), { problem: "elsewhere" });
  const { key } = (await signIn({ email: cashier.email, password: PASSWORD }, randomUUID())) as {
    key: string;
  };
  const both = (await findStaff(key))!;
  for (const [membership, cafe] of [
    [here.id, ours],
    [cashier.membershipId, theirs],
  ] as const) {
    await switchCafe(both, membership);
    assert.equal((await findStaff(key))!.restaurantId, cafe.id);
  }
  await switchCafe(both, their.membershipId);
  assert.equal(
    (await findStaff(key))!.membershipId,
    cashier.membershipId,
    "never into someone else's",
  );
});

test("a limit counts tries that arrive together, and starts over", async () => {
  const who = randomUUID();
  const now = Date.now();
  const tries = await Promise.all(Array.from({ length: 14 }, () => isAllowed("order", who, now)));
  assert.equal(tries.filter(Boolean).length, 10);
  assert.equal(await isAllowed("order", randomUUID(), now), true);
  assert.equal(await isAllowed("order", who, now + 59_000), false);
  assert.equal(await isAllowed("order", who, now + 61_000), true);
  assert.equal(await prisma.rateLimit.count({ where: { key: { contains: who } } }), 0);
});

test("old visits lose what points to a person and keep what was sold", async () => {
  const cafe = await openCafe();
  const cashier = await cafe.staff("CASHIER");
  const visits = [];
  for (const table of [0, 1]) {
    const guest = await cafe.sit(table);
    orderId(await guest.order(1, 0, { note: "Allergic to nuts" }));
    await requestBill(await guest.seat(), {
      split: "WHOLE",
      people: 1,
      method: "CASH",
      name: "Asha",
      amount: 15000,
      items: {},
    });
    const { visitId, asked } = (await readTill(cashier)).tables.at(-1)!;
    await takePayment(cashier, {
      visitId,
      requestId: asked[0].id,
      amount: 15000,
      method: "CASH",
      reference: null,
      tendered: null,
      key: randomUUID(),
    });
    visits.push(visitId);
  }
  const [old, recent] = visits;
  const day = 24 * 60 * 60 * 1000;
  await prisma.visit.update({
    where: { id: old },
    data: { lastOrderAt: new Date(Date.now() - (KEEP_DAYS + 1) * day) },
  });
  await prisma.seat.updateMany({
    where: { tableId: cafe.tables[0].id },
    data: { expiresAt: new Date(Date.now() - day) },
  });
  await forget();

  const read = (id: string) =>
    prisma.visit.findUniqueOrThrow({
      where: { id },
      include: { orders: { include: { items: true } }, billRequests: true, payments: true },
    });
  const [gone, kept] = [await read(old), await read(recent)];
  assert.deepEqual(
    [
      gone.orders[0].guestKey,
      gone.orders[0].items[0].note,
      gone.payments[0].payerName,
      gone.billRequests.length,
    ],
    [null, null, null, 0],
  );
  assert.deepEqual([gone.orders[0].totalPaisa, gone.payments[0].amountPaisa], [15000, 15000]);
  assert.deepEqual(
    [
      !!kept.orders[0].guestKey,
      kept.orders[0].items[0].note,
      kept.payments[0].payerName,
      kept.billRequests.length,
    ],
    [true, "Allergic to nuts", "Asha", 1],
  );
  assert.equal(await prisma.seat.count({ where: { tableId: cafe.tables[0].id } }), 0);
  assert.equal(await prisma.seat.count({ where: { tableId: cafe.tables[1].id } }), 1);
});
