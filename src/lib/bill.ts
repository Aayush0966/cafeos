// What a table owes. The guest's screen, the cashier's and the server all work
// it out here, so they can’t disagree.
import { evenShare } from "./menu";

export type Split = "WHOLE" | "ITEMS" | "EVEN";
export type Method = "CASH" | "ESEWA" | "KHALTI" | "CARD" | "QR";
/** The ways to pay that are offered. The others are only in old records. */
export const METHODS: Method[] = ["CASH", "ESEWA", "KHALTI"];
export const METHOD_NAMES: Record<Method, string> = {
  CASH: "Cash",
  ESEWA: "eSewa",
  KHALTI: "Khalti",
  CARD: "Card",
  QR: "QR",
};
/** A transfer leaves a code behind, and the ledger keeps it. Cash doesn't. */
export const hasReference = (method: Method) => method !== "CASH";

export type Balance = {
  total: number;
  paid: number;
  remaining: number;
  /** What an even split divides: the bill, less anything paid some other way. */
  shared: number;
};

export function balance(
  orders: { status: string; totalPaisa: number }[],
  payments: { split: Split | null; amountPaisa: number }[],
): Balance {
  const total = orders.reduce(
    (sum, order) => sum + (order.status === "CANCELLED" ? 0 : order.totalPaisa),
    0,
  );
  const sum = (rows: typeof payments) => rows.reduce((all, row) => all + row.amountPaisa, 0);
  const paid = sum(payments);
  return {
    total,
    paid,
    remaining: Math.max(0, total - paid),
    shared: Math.max(0, total - sum(payments.filter(({ split }) => split !== "EVEN"))),
  };
}

/**
 * "Guest 2", for people who gave no name. Takes the keys of everyone who has
 * ordered or asked to pay at a table, in the order they turned up.
 *
 * Numbering follows first appearance, oldest first. Every caller must pass
 * the keys in that order, or the same guest gets a different number on
 * different screens: the bill view and the till both pass orders oldest
 * first, and settleWallet must do the same when it records a payer name.
 */
export function guestNames(keys: (string | null)[]) {
  const seen = [...new Set(keys.filter((key) => key !== null))];
  return (key: string) => `Guest ${seen.indexOf(key) + 1}`;
}

/**
 * What one guest's share comes to right now. An even share stays the same as
 * the others pay theirs, and nobody is asked for more than is still owed.
 */
export function shareOf(
  { remaining, shared }: Pick<Balance, "remaining" | "shared">,
  split: Split,
  people: number,
  items: number,
) {
  if (split === "WHOLE") return remaining;
  return Math.min(remaining, split === "EVEN" ? evenShare(shared, people).share : items);
}
