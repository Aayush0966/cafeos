// What the browser is told about a table's visit. Types, labels and sums only, so
// both the server and client components can use it.

import type { Balance, Method, Split } from "./bill";
import type { Status } from "./progress";

export type OrderLine = {
  id: string;
  /** Null once the dish has left the menu. */
  itemId: string | null;
  name: string;
  image: string | null;
  /** The options as they were named when ordered. */
  options: string[];
  note: string;
  detail: string;
  quantity: number;
  /** Price of one, in paisa. */
  unit: number;
  /** How many of these someone else at the table has offered to pay for. */
  taken: number;
  /** How many of these have been paid for. */
  paid: number;
};
export type OrderView = {
  id: string;
  status: Status;
  /** Time each stage was reached, in the café's own time; null if not yet. */
  times: [string, string | null, string | null, string | null];
  /** Orders the kitchen will get to first. */
  ahead: number;
  /** When it should be ready, while it is being made. `minutes` runs below zero when late. */
  due: { at: string; minutes: number } | null;
  lines: OrderLine[];
};
export type Bill = {
  split: Split;
  people: number;
  method: Method;
  /** What the guest calls themselves. Empty if they didn't say. */
  name: string;
  amount: number;
  /** Units chosen per order line, when paying by item. */
  items: Record<string, number>;
};
/** One person's part of the bill, asked for or already paid. */
export type Payer = {
  id: string;
  who: string;
  isMe: boolean;
  method: Method;
  amount: number;
  isPaid: boolean;
};
export type VisitView = {
  id: string;
  settled: boolean;
  /** Newest first. */
  orders: OrderView[];
  owed: Balance;
  /** This guest's own request for the bill, until it is paid. */
  bill: Bill | null;
  /** How many ways someone else is splitting it evenly. */
  evenly: number | null;
  payers: Payer[];
};

/** What a phone at a table is told each time it asks. */
export type TableView = {
  /** "new" until it proves it is in the café, "over" once its bill is settled. */
  seat: "new" | "here" | "over";
  /** Someone has ordered here and not paid yet. */
  open: boolean;
  visit: VisitView | null;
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
/** The way back to an order from another screen. */
export const ORDER_LINK: Record<Status, string> = {
  PLACED: "Your order is in",
  ACCEPTED: "Your order is in line",
  PREPARING: "Your order is being made",
  READY: "Your order is on its way",
  SERVED: "See your last order",
  CANCELLED: "Your order was cancelled",
};
export type BillUnit = {
  key: string;
  line: OrderLine;
  whose: "mine" | "free" | "taken" | "paid";
};
/**
 * Every cup and plate on the bill, one by one, so two people can each take
 * their own. `picked` holds the keys this guest has chosen. What others have
 * paid for, or offered to, comes out of the ones not picked, and wins if there
 * are too few left.
 */
export function billUnits(visit: VisitView, picked: string[]): BillUnit[] {
  return visit.orders
    .toReversed()
    .filter(({ status }) => status !== "CANCELLED")
    .flatMap(({ lines }) => lines)
    .flatMap((line) => {
      const keys = Array.from({ length: line.quantity }, (_, i) => `${line.id}/${i}`);
      const mine = keys
        .filter((key) => picked.includes(key))
        .slice(0, Math.max(0, line.quantity - line.taken - line.paid));
      const rest = keys.filter((key) => !mine.includes(key));
      const paid = rest.slice(rest.length - line.paid);
      const taken = rest.slice(rest.length - line.paid - line.taken, rest.length - line.paid);
      return keys.map((key) => ({
        key,
        line,
        whose: mine.includes(key)
          ? "mine"
          : paid.includes(key)
            ? "paid"
            : taken.includes(key)
              ? "taken"
              : "free",
      }));
    });
}

/** What the guest has set up on the bill screen, sent or not. */
export type BillDraft = Pick<Bill, "split" | "people" | "method" | "name"> & {
  visit: string;
  picked: string[];
};
export const startDraft = ({ id, bill, evenly }: VisitView): BillDraft => ({
  visit: id,
  split: bill?.split ?? "WHOLE",
  people: Math.max(2, bill?.people ?? 0, bill ? 0 : (evenly ?? 0)),
  method: bill?.method ?? "CASH",
  name: bill?.name ?? "",
  picked: Object.entries(bill?.items ?? {}).flatMap(([line, count]) =>
    Array.from({ length: count }, (_, i) => `${line}/${i}`),
  ),
});
