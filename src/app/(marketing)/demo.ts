export const chapters = [
  "The pour",
  "Ordering",
  "Kitchen",
  "Payments",
  "Inventory",
  "Analytics",
  "Close",
];
export const features = [
  "QR Table Ordering",
  "Kitchen Display",
  "POS & Payments",
  "Inventory",
  "Analytics",
];
export const hourlySales = [
  0, 0, 0, 0, 0, 0, 8, 19, 33, 22, 15, 11, 16, 17, 14, 12, 10, 13, 9, 8, 5, 2,
  0, 0,
];
export const initialOrder = {
  oat: true,
  pastry: true,
  split: true,
  progress: 0,
  cash: null as boolean[] | null,
  soldOut: false,
  service: "Open",
  drafts: {} as Record<string, number>,
};
export type Order = typeof initialOrder;
export const money = (n: number) =>
  "Rs " + Math.round(n).toLocaleString("en-IN");
export function receipt(order: Order) {
  const milk = order.oat ? "Oat milk" : "Whole milk";
  const amount = order.oat ? 380 : 320;
  const total = amount + (order.pastry ? 310 : 0);
  return { milk, amount, total, sales: 81840 + total };
}
