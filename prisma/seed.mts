// Adds the sample café, Kiln Coffee House, once. Safe to run again: a café that
// is already there keeps everything it has, and only gets pictures for sample
// dishes that have none of their own.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

type Dish = {
  name: string;
  description: string;
  rupees: number;
  milk?: boolean;
  soldOut?: boolean;
};
const menu: Record<string, Dish[]> = {
  Coffee: [
    { name: "Cappuccino", description: "Double espresso under close, silky foam", rupees: 320, milk: true },
    { name: "Flat white", description: "Two ristretto shots, thin foam", rupees: 340, milk: true },
    { name: "Gulmi pour over", description: "Orange, honey, black tea", rupees: 420 },
    { name: "Espresso", description: "Our house blend, 18 grams", rupees: 180 },
    { name: "Mocha", description: "Dark chocolate melted into the shot", rupees: 380, milk: true },
  ],
  Iced: [
    { name: "Iced americano", description: "Long, dark and very cold", rupees: 280 },
    { name: "Iced latte", description: "Milk first, espresso on top", rupees: 350, milk: true },
    { name: "Coffee lemonade", description: "Cold brew, lemon, a little salt", rupees: 360 },
  ],
  Tea: [
    { name: "Masala chiya", description: "Boiled with milk, ginger and cardamom", rupees: 150 },
    { name: "Ilam first flush", description: "Light, floral, served without milk", rupees: 220 },
    { name: "Ginger, lemon, honey", description: "No caffeine", rupees: 200 },
  ],
  Bakery: [
    { name: "Almond croissant", description: "Filled, then baked a second time", rupees: 310 },
    { name: "Banana bread", description: "Toasted, with salted butter", rupees: 220 },
    { name: "Cinnamon roll", description: "Back tomorrow morning", rupees: 260, soldOut: true },
  ],
  Kitchen: [
    { name: "Avocado toast", description: "Sourdough, chilli, lime, soft egg", rupees: 480 },
    { name: "Turkish eggs", description: "Garlic yogurt, chilli butter, toast", rupees: 450 },
    { name: "Chicken momo", description: "Ten pieces, tomato and timur achar", rupees: 380 },
  ],
};

const slug = "kiln-coffee-house";
const token = (table: number) => `kiln-table-${table}`;
/** Pictures are named after the dish: "Ginger, lemon, honey" is ginger-lemon-honey. */
const picture = (name: string) =>
  `/dishes/${name.toLowerCase().replace(/[^a-z]+/g, "-")}.webp`;

async function addCafe() {
  await prisma.$transaction(async (tx) => {
    const { id: restaurantId } = await tx.restaurant.create({
      data: {
        name: "Kiln Coffee House",
        slug,
        priceNote: "Tax and service are already included.",
        // Real tables get a random token; these are readable so the demo has
        // links that are easy to share.
        tables: {
          create: Array.from({ length: 8 }, (_, i) => ({
            number: i + 1,
            qrToken: token(i + 1),
          })),
        },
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

try {
  const cafe = await prisma.restaurant.findUnique({ where: { slug } });
  if (cafe) {
    const added = await addPictures(cafe.id);
    console.log(
      `Kiln Coffee House is already in this database. ${added ? `Added ${added} pictures to its menu.` : "Nothing changed."}`,
    );
  } else {
    await addCafe();
    console.log("Added Kiln Coffee House.");
  }
  console.log(`Sit at table 4: http://localhost:3000/t/${token(4)}`);
} finally {
  await prisma.$disconnect();
}
