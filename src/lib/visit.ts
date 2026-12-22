// What the browser is told about a table's visit. Types and labels only, so
// both the server and client components can use it.

export type Status =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY"
  | "SERVED"
  | "CANCELLED";
export type Split = "WHOLE" | "ITEMS" | "EVEN";
export type Method = "CASH" | "CARD" | "QR";

export type OrderLine = {
  id: string;
  name: string;
  detail: string;
  quantity: number;
  /** Price of one, in paisa. */
  unit: number;
  /** How many of these someone else at the table has offered to pay for. */
  taken: number;
};
export type OrderView = {
  id: string;
  status: Status;
  /** Time each stage was reached, in the café's own time; null if not yet. */
  times: [string, string | null, string | null, string | null];
  /** Orders the kitchen will get to first. */
  ahead: number;
  lines: OrderLine[];
};
export type Bill = {
  split: Split;
  people: number;
  method: Method;
  amount: number;
  /** Units chosen per order line, when paying by item. */
  items: Record<string, number>;
};
export type VisitView = {
  id: string;
  settled: boolean;
  /** Newest first. */
  orders: OrderView[];
  total: number;
  /** This guest's own request for the bill. */
  bill: Bill | null;
  /** What others at the table have asked to pay, in paisa. */
  askedByOthers: number;
};

export const STAGE: Record<Status, number> = {
  PLACED: 0,
  ACCEPTED: 1,
  PREPARING: 2,
  READY: 3,
  SERVED: 4,
  CANCELLED: 0,
};
export const HEADLINE: Record<Status, string> = {
  PLACED: "We’ve got your order",
  ACCEPTED: "Next in line",
  PREPARING: "Being made now",
  READY: "On its way",
  SERVED: "Enjoy it",
  CANCELLED: "Order cancelled",
};
export const isMoving = (status: Status) =>
  status !== "SERVED" && status !== "CANCELLED";
