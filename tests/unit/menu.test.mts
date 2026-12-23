import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultOptions,
  describe,
  dishImage,
  evenShare,
  money,
  priceItem,
  type Item,
} from "../../src/lib/menu.ts";

const option = (id: string, price = 0, more = {}) => ({
  id,
  name: id,
  hint: null,
  price,
  isDefault: false,
  isAvailable: true,
  ...more,
});
const latte: Item = {
  id: "latte",
  name: "Latte",
  description: null,
  image: null,
  price: 32000,
  isAvailable: true,
  isVeg: true,
  isSpicy: false,
  groups: [
    {
      id: "milk",
      name: "Milk",
      min: 1,
      max: 1,
      options: [
        option("whole", 0, { isDefault: true }),
        option("oat", 6000),
        option("soy", 6000, { isAvailable: false }),
      ],
    },
    { id: "extra", name: "Extras", min: 0, max: 1, options: [option("shot", 7000)] },
  ],
};

test("options are added to the price of the item", () => {
  assert.equal(priceItem(latte, ["whole"])?.unit, 32000);
  assert.equal(priceItem(latte, ["oat", "shot"])?.unit, 45000);
});

test("choices the menu does not offer are refused", () => {
  assert.equal(priceItem(latte, []), null, "milk is required");
  assert.equal(priceItem(latte, ["whole", "oat"]), null, "one milk only");
  assert.equal(priceItem(latte, ["soy"]), null, "sold out option");
  assert.equal(priceItem(latte, ["whole", "gold"]), null, "unknown option");
  assert.equal(priceItem(latte, ["whole", "shot", "shot"]), null, "repeated");
  assert.equal(priceItem({ ...latte, isAvailable: false }, ["whole"]), null);
});

test("defaults always make an item that can be ordered", () => {
  assert.deepEqual(defaultOptions(latte), ["whole"]);
  const noDefault = structuredClone(latte);
  noDefault.groups[0].options[0].isDefault = false;
  noDefault.groups[0].options[0].isAvailable = false;
  assert.deepEqual(defaultOptions(noDefault), ["oat"]);
});

test("even shares add up to the bill", () => {
  for (const total of [100, 69000, 131000, 45550, 99900])
    for (let people = 2; people <= 9; people++) {
      const { share, last } = evenShare(total, people);
      assert.ok(share >= last && last >= 0);
      if (last > 0) assert.equal(share * (people - 1) + last, total);
    }
  assert.deepEqual(evenShare(131000, 3), { share: 43700, last: 43600 });
});

test("amounts and options read naturally", () => {
  assert.equal(money(69000), "Rs\u00a0690");
  assert.equal(money(12345600), "Rs\u00a01,23,456");
  assert.equal(money(45550), "Rs\u00a0455.50");
  assert.equal(describe(["Large", "Oat milk"]), "Large, oat milk");
});

test("sample dishes get their photo even when the row has none", () => {
  assert.equal(dishImage("Cappuccino", null), "/dishes/cappuccino.webp");
  assert.equal(dishImage("Ginger, lemon, honey", "/landing/latte.webp"), "/dishes/ginger-lemon-honey.webp");
  assert.equal(dishImage("Chicken momo", "/uploads/mine.jpg"), "/uploads/mine.jpg");
  assert.equal(dishImage("Something else", null), null);
});
