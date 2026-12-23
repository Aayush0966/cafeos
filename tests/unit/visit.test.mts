import assert from "node:assert/strict";
import test from "node:test";
import { billUnits, startDraft, type OrderLine, type VisitView } from "../../src/lib/visit.ts";

const line = (id: string, quantity: number, taken = 0, paid = 0): OrderLine => ({
  id,
  itemId: id,
  name: id,
  image: null,
  detail: "",
  options: [],
  note: "",
  quantity,
  unit: 10000,
  taken,
  paid,
});
const visit = (lines: OrderLine[], more: Partial<VisitView> = {}): VisitView => ({
  id: "visit",
  settled: false,
  orders: [{ id: "order", status: "SERVED", times: ["10:00", null, null, null], ahead: 0, due: null, lines }],
  owed: { total: 0, paid: 0, remaining: 0, shared: 0 },
  evenly: null,
  payers: [],
  bill: null,
  ...more,
});
const whose = (...args: Parameters<typeof billUnits>) =>
  billUnits(...args).map((unit) => unit.whose);

test("every cup on the bill can be picked on its own", () => {
  const table = visit([line("chiya", 3)]);
  assert.deepEqual(whose(table, []), ["free", "free", "free"]);
  assert.deepEqual(whose(table, ["chiya/1"]), ["free", "mine", "free"]);
});

test("what others pay for comes out of the cups not picked", () => {
  assert.deepEqual(whose(visit([line("chiya", 3, 1)]), ["chiya/2"]), ["free", "taken", "mine"]);
});

test("when others have taken too many, they win", () => {
  const table = visit([line("chiya", 2, 1)]);
  assert.deepEqual(whose(table, ["chiya/0", "chiya/1"]), ["mine", "taken"]);
  assert.deepEqual(whose(visit([line("chiya", 1, 1)]), ["chiya/0"]), ["taken"]);
});

test("cancelled orders are not on the bill, and the first order comes first", () => {
  const [latest] = visit([line("momo", 1)]).orders;
  const orders = [
    latest,
    { ...latest, id: "gone", status: "CANCELLED" as const, lines: [line("mocha", 1)] },
    { ...latest, id: "first", lines: [line("chiya", 1)] },
  ];
  assert.deepEqual(
    billUnits(visit([], { orders }), []).map((unit) => unit.key),
    ["chiya/0", "momo/0"],
  );
});

test("a bill that was asked for opens as it was sent", () => {
  const bill = { split: "ITEMS", people: 1, method: "ESEWA", name: "Asha", amount: 20000, items: { chiya: 2 } } as const;
  const table = visit([line("chiya", 3)], { bill });
  const draft = startDraft(table);
  assert.equal(draft.people, 2);
  assert.equal(draft.name, "Asha");
  assert.deepEqual(whose(table, draft.picked), ["mine", "mine", "free"]);
});
