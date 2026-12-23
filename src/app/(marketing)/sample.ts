// The sample café the landing page tells its story with. Prices match its menu.

/** The sample café's menu, to read but not to order from. The QR code on the 3D card opens it. */
export const MENU_PATH = "/menu";

export const money = (n: number) =>
  "Rs\u00a0" + Math.round(n).toLocaleString("en-IN");

/** Share of the day's sales taken in each hour, from midnight. */
export const HOURS = [
  0, 0, 0, 0, 0, 0, 8, 19, 33, 22, 15, 11, 16, 17, 14, 12, 10, 13, 9, 8, 5, 2,
  0, 0,
];
export const PEAK = 8;
export const SALES = 83060;
const shares = HOURS.reduce((a, b) => a + b);
export const salesAt = (hour: number) => (SALES * HOURS[hour]) / shares;
/** "8 am" for 8. */
export const clock = (hour: number) =>
  (hour % 12 || 12) + (hour % 24 < 12 ? " am" : " pm");

/** What Table 4 ordered. The cappuccino is the 3D cup, so it has no picture of its own here. */
export const ORDER = [
  { id: "cappuccino", name: "cappuccino", cost: 380 },
  { id: "almond-croissant", name: "almond croissant", cost: 310 },
  { id: "masala-chiya", name: "masala chiya", cost: 150 },
  { id: "chicken-momo", name: "chicken momo", cost: 380 },
];
export const WAYS = ["One bill", "By plate", "Evenly"] as const;
export type Way = (typeof WAYS)[number];

export const CHAPTERS = [
  "On the table",
  "Order from the table",
  "Watch it being made",
  "Kitchen display",
  "Bills and payments",
  "Stock",
  "Sales",
  "Meet the café",
  "Take a seat",
];
export const LAST = CHAPTERS.length - 1;
