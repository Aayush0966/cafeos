import assert from "node:assert/strict";
import test from "node:test";
import { sameAgain } from "../../src/app/(customer)/table/cart.ts";
import type { Cafe, Item } from "../../src/lib/menu.ts";

const item = (id: string, more: Partial<Item> = {}): Item => ({
  id,
  name: id,
  description: null,
  image: null,
  price: 10000,
  isAvailable: true,
  isVeg: false,
  isSpicy: false,
  groups: [],
  ...more,
});
const milk = {
  id: "milk",
  name: "Milk",
  min: 1,
  max: 1,
  options: ["Whole milk", "Oat milk"].map((name, i) => ({
    id: `milk-${i}`,
    name,
    hint: null,
    price: 0,
    isDefault: !i,
    isAvailable: true,
  })),
};
const cafe = {
  categories: [
    {
      id: "all",
      name: "All",
      items: [
        item("latte", { groups: [milk] }),
        item("roll", { isAvailable: false }),
        item("momo"),
      ],
    },
  ],
} as unknown as Cafe;
const line = (itemId: string | null, more = {}) => ({
  id: "line",
  itemId,
  name: itemId ?? "Old dish",
  image: null,
  options: [] as string[],
  note: "",
  detail: "",
  quantity: 1,
  unit: 10000,
  taken: 0,
  paid: 0,
  ...more,
});

test("an order can be sent again with the same options and note", () => {
  const lines = [
    line("latte", { options: ["Oat milk"], quantity: 2 }),
    line("momo", { note: "Mild" }),
  ];
  assert.deepEqual(sameAgain(cafe, { lines }), {
    lines: [
      { itemId: "latte", optionIds: ["milk-1"], note: "", quantity: 2 },
      { itemId: "momo", optionIds: [], note: "Mild", quantity: 1 },
    ],
    missing: [],
  });
});

test("what is sold out, gone, or no longer made that way is left out", () => {
  const lines = [line("roll"), line(null), line("latte", { options: ["Soy milk"] }), line("momo")];
  const { lines: again, missing } = sameAgain(cafe, { lines });
  assert.deepEqual(
    again.map(({ itemId }) => itemId),
    ["momo"],
  );
  assert.deepEqual(missing, ["roll", "Old dish", "latte"]);
});
