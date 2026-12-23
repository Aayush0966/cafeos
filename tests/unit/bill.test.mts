import assert from "node:assert/strict";
import test from "node:test";
import { balance, guestNames, shareOf } from "../../src/lib/bill.ts";

const orders = [
  { status: "SERVED", totalPaisa: 60000 },
  { status: "CANCELLED", totalPaisa: 99900 },
  { status: "PLACED", totalPaisa: 30000 },
];

test("cancelled orders cost nothing, and undone payments cancel out", () => {
  const { total, paid, remaining } = balance(orders, [
    { split: "WHOLE", amountPaisa: 90000 },
    { split: "WHOLE", amountPaisa: -90000 },
    { split: null, amountPaisa: 20000 },
  ]);
  assert.deepEqual({ total, paid, remaining }, { total: 90000, paid: 20000, remaining: 70000 });
});

test("an even share stays the same while the others pay, and adds up", () => {
  const payments: { split: "EVEN"; amountPaisa: number }[] = [];
  const shares = [];
  for (let i = 0; i < 3; i++) {
    const share = shareOf(
      balance([{ status: "SERVED", totalPaisa: 131000 }], payments),
      "EVEN",
      3,
      0,
    );
    shares.push(share);
    payments.push({ split: "EVEN", amountPaisa: share });
  }
  assert.deepEqual(shares, [43700, 43700, 43600]);
});

test("nobody is asked for more than is still owed", () => {
  const owed = balance(orders, [{ split: "WHOLE", amountPaisa: 80000 }]);
  assert.equal(shareOf(owed, "ITEMS", 1, 30000), 10000);
  assert.equal(shareOf(owed, "WHOLE", 1, 0), 10000);
});

test("guests without a name are numbered as they turned up", () => {
  const name = guestNames(["a", null, "b", "a"]);
  assert.deepEqual([name("a"), name("b")], ["Guest 1", "Guest 2"]);
});
