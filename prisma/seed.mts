// Adds the sample café, Kiln Coffee House, once. Safe to run again: a café that
// is already there keeps everything it has, and only gets what its sample dishes
// are missing: pictures, and what guests can filter the menu by.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { databaseUrl } from "../src/lib/database.ts";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl() }),
});

type Dish = {
  name: string;
  description: string;
  rupees: number;
  milk?: boolean;
  /** No meat, fish or egg. */
  veg?: boolean;
  spicy?: boolean;
  /** Minutes in the kitchen. */
  takes: number;
  soldOut?: boolean;
};
const menu: Record<string, Dish[]> = {
  Coffee: [
    { name: "Cappuccino", description: "Double espresso under close, silky foam", rupees: 320, milk: true, takes: 4, veg: true },
    { name: "Flat white", description: "Two ristretto shots, thin foam", rupees: 340, milk: true, takes: 4, veg: true },
    { name: "Gulmi pour over", description: "Orange, honey, black tea", rupees: 420, takes: 6, veg: true },
    { name: "Espresso", description: "Our house blend, 18 grams", rupees: 180, takes: 3, veg: true },
    { name: "Mocha", description: "Dark chocolate melted into the shot", rupees: 380, milk: true, takes: 5, veg: true },
  ],
  Iced: [
    { name: "Iced americano", description: "Long, dark and very cold", rupees: 280, takes: 3, veg: true },
    { name: "Iced latte", description: "Milk first, espresso on top", rupees: 350, milk: true, takes: 4, veg: true },
    { name: "Coffee lemonade", description: "Cold brew, lemon, a little salt", rupees: 360, takes: 4, veg: true },
  ],
  Tea: [
    { name: "Masala chiya", description: "Boiled with milk, ginger and cardamom", rupees: 150, takes: 7, veg: true },
    { name: "Ilam first flush", description: "Light, floral, served without milk", rupees: 220, takes: 5, veg: true },
    { name: "Ginger, lemon, honey", description: "No caffeine", rupees: 200, takes: 4, veg: true },
  ],
  Bakery: [
    { name: "Almond croissant", description: "Filled, then baked a second time", rupees: 310, takes: 3 },
    { name: "Banana bread", description: "Toasted, with salted butter", rupees: 220, takes: 4 },
    { name: "Cinnamon roll", description: "Back tomorrow morning", rupees: 260, soldOut: true, takes: 3, veg: true },
  ],
  Kitchen: [
    { name: "Avocado toast", description: "Sourdough, chilli, lime, soft egg", rupees: 480, takes: 10, spicy: true },
    { name: "Turkish eggs", description: "Garlic yogurt, chilli butter, toast", rupees: 450, takes: 12, spicy: true },
    { name: "Chicken momo", description: "Ten pieces, tomato and timur achar", rupees: 380, takes: 15, spicy: true },
  ],
};

const slug = "kiln-coffee-house";
/** Pictures are named after the dish: "Ginger, lemon, honey" is ginger-lemon-honey. */
const picture = (name: string) =>
  `/dishes/${name.toLowerCase().replace(/[^a-z]+/g, "-")}.webp`;

const traits = ({ veg = false, spicy = false, takes }: Dish) => ({
  isVeg: veg,
  isSpicy: spicy,
  prepMinutes: takes,
});

async function addCafe() {
  await prisma.$transaction(async (tx) => {
    const { id: restaurantId } = await tx.restaurant.create({
      data: {
        name: "Kiln Coffee House",
        slug,
        isDemo: true,
        priceNote: "Tax and service are already included.",
        // Each table gets a random link of its own; see `pnpm cafe cards`.
        tables: { create: Array.from({ length: 8 }, (_, i) => ({ number: i + 1 })) },
      },
    });
    const group = (name: string, minSelect: number, options: object[]) =>
      tx.modifierGroup.create({
        data: {
          restaurantId,
          name,
          minSelect,
          options: {
            create: options.map((option, sortOrder) => ({
              name: "",
              ...option,
              sortOrder,
            })),
          },
        },
      });
    const groups = [
      await group("Size", 1, [
        { name: "Regular", hint: "180 ml", isDefault: true },
        { name: "Large", pricePaisa: 5000 },
      ]),
      await group("Milk", 1, [
        { name: "Whole milk", isDefault: true },
        { name: "Oat milk", pricePaisa: 6000 },
        { name: "Almond milk", pricePaisa: 8000 },
      ]),
      await group("Extras", 0, [{ name: "Extra espresso shot", pricePaisa: 7000 }]),
    ];
    for (const [sortOrder, [name, dishes]] of Object.entries(menu).entries()) {
      const category = await tx.menuCategory.create({
        data: { restaurantId, name, sortOrder },
      });
      for (const [i, dish] of dishes.entries())
        await tx.menuItem.create({
          data: {
            restaurantId,
            categoryId: category.id,
            name: dish.name,
            description: dish.description,
            imageUrl: picture(dish.name),
            pricePaisa: dish.rupees * 100,
            isAvailable: !dish.soldOut,
            ...traits(dish),
            sortOrder: i,
            modifiers: {
              create: dish.milk
                ? groups.map((g, order) => ({ groupId: g.id, sortOrder: order }))
                : [],
            },
          },
        });
    }
  }, { maxWait: 10000, timeout: 30000 });
}

/** For a café added before its menu had pictures, or with the first few it had. */
async function addPictures(restaurantId: string) {
  let added = 0;
  for (const { name } of Object.values(menu).flat()) {
    const { count } = await prisma.menuItem.updateMany({
      where: {
        restaurantId,
        name,
        OR: [{ imageUrl: null }, { imageUrl: { startsWith: "/landing/" } }],
      },
      data: { imageUrl: picture(name) },
    });
    added += count;
  }
  return added;
}

/** For a café added before dishes had these. One that has set any is left alone. */
async function addTraits(restaurantId: string) {
  const set = { restaurantId, OR: [{ isVeg: true }, { isSpicy: true }, { prepMinutes: { not: 8 } }] };
  if (await prisma.menuItem.count({ where: set })) return false;
  for (const dish of Object.values(menu).flat())
    await prisma.menuItem.updateMany({ where: { restaurantId, name: dish.name }, data: traits(dish) });
  return true;
}

try {
  const cafe = await prisma.restaurant.findUnique({ where: { slug } });
  if (cafe) {
    if (!cafe.isDemo) await prisma.restaurant.update({ where: { id: cafe.id }, data: { isDemo: true } });
    const added = await addPictures(cafe.id);
    const marked = await addTraits(cafe.id);
    console.log(
      [
        "Kiln Coffee House is already in this database.",
        added && `Added ${added} pictures to its menu.`,
        marked && "Marked which dishes are vegetarian or spicy.",
        !added && !marked && "Nothing changed.",
      ]
        .filter(Boolean)
        .join(" "),
    );
  } else {
    await addCafe();
    console.log("Added Kiln Coffee House.");
  }
  console.log("For the tables' QR codes, run `pnpm cafe cards http://localhost:3000`.");
} finally {
  await prisma.$disconnect();
}
