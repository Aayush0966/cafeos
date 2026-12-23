// Menu types and price rules shared by the guest's browser and the server.
// Keep this file free of imports: the server recalculates every price with the
// same code the guest saw, and the tests run it directly.

export type Option = {
  id: string;
  name: string;
  hint: string | null;
  price: number;
  isDefault: boolean;
  isAvailable: boolean;
};
export type OptionGroup = {
  id: string;
  name: string;
  min: number;
  max: number;
  options: Option[];
};
export type Item = {
  id: string;
  name: string;
  description: string | null;
  image: string | null;
  price: number;
  isAvailable: boolean;
  /** No meat, fish or egg. */
  isVeg: boolean;
  isSpicy: boolean;
  groups: OptionGroup[];
};
export type Category = { id: string; name: string; items: Item[] };
export type Cafe = {
  name: string;
  /** Its public name, as in /menu/kiln-coffee-house. */
  slug: string;
  priceNote: string | null;
  categories: Category[];
};
/** One line of an order, as the browser sends it. Never carries a price. */
export type LineInput = {
  itemId: string;
  optionIds: string[];
  note: string;
  quantity: number;
};

/**
 * The sample café's dish photos live in public/dishes, named after the dish.
 * A menu row seeded before those photos existed has no image (or one of the
 * landing page's), so fall back to the dish's own photo by name. A café's own
 * uploaded photo always wins.
 */
const DISH_PHOTOS = new Set([
  "almond-croissant", "avocado-toast", "banana-bread", "cappuccino",
  "chicken-momo", "cinnamon-roll", "coffee-lemonade", "espresso",
  "flat-white", "ginger-lemon-honey", "gulmi-pour-over", "iced-americano",
  "iced-latte", "ilam-first-flush", "masala-chiya", "mocha", "turkish-eggs",
]);

export function dishImage(name: string, image: string | null) {
  if (image && !image.startsWith("/landing/")) return image;
  const slug = name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
  return DISH_PHOTOS.has(slug) ? `/dishes/${slug}.webp` : image;
}

export const MAX_QUANTITY = 20;
export const MAX_LINES = 30;
export const MAX_NOTE = 140;
/** What a guest calls themselves when they split the bill. */
export const MAX_NAME = 30;

/** All amounts are whole paisa. The space never breaks across lines. */
export function money(paisa: number) {
  const whole = paisa % 100 === 0;
  return (
    "Rs\u00a0" +
    (paisa / 100).toLocaleString("en-IN", {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

/** What is chosen before the guest touches anything. */
export function defaultOptions(item: Item) {
  return item.groups.flatMap((group) => {
    const open = group.options.filter((option) => option.isAvailable);
    const chosen = open.filter((option) => option.isDefault);
    if (chosen.length < group.min)
      chosen.push(
        ...open
          .filter((option) => !chosen.includes(option))
          .slice(0, group.min - chosen.length),
      );
    return chosen.slice(0, group.max).map((option) => option.id);
  });
}

/**
 * Checks a choice against the menu and prices one of the item.
 * Returns null when it cannot be ordered: sold out, an option that is not
 * offered, or too few or too many choices in a group.
 */
export function priceItem(item: Item, optionIds: string[]) {
  if (!item.isAvailable || new Set(optionIds).size !== optionIds.length)
    return null;
  const options: Option[] = [];
  for (const group of item.groups) {
    const chosen = group.options.filter((option) =>
      optionIds.includes(option.id),
    );
    if (chosen.length < group.min || chosen.length > group.max) return null;
    if (chosen.some((option) => !option.isAvailable)) return null;
    options.push(...chosen);
  }
  if (options.length !== optionIds.length) return null;
  return {
    options,
    unit: options.reduce((sum, option) => sum + option.price, item.price),
  };
}

/** "Large, oat milk, extra espresso shot" */
export function describe(names: string[]) {
  return names
    .map((name, i) => (i ? name[0].toLowerCase() + name.slice(1) : name))
    .join(", ");
}

/**
 * An even share in whole rupees. Everyone pays `share` except one person, who
 * pays `last`, so the shares always add up to the bill.
 */
export function evenShare(total: number, people: number) {
  const share = Math.ceil(total / people / 100) * 100;
  const last = total - share * (people - 1);
  return last < 0 ? { share: total, last: 0 } : { share, last };
}
