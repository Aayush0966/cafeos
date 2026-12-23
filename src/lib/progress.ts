// How an order moves through the kitchen, and when to expect it. Keep this file
// free of imports: both boards use it, and the tests run it directly.

export type Status = "PLACED" | "ACCEPTED" | "PREPARING" | "READY" | "SERVED" | "CANCELLED";

const LINE: Status[] = ["PLACED", "ACCEPTED", "PREPARING", "READY", "SERVED"];

/** Null for served and for cancelled orders, which stay where they are. */
export const nextStatus = (status: Status): Status | null =>
  isMoving(status) ? (LINE[LINE.indexOf(status) + 1] ?? null) : null;
/** One step back, for a tap on the wrong ticket. */
export const lastStatus = (status: Status): Status | null => LINE[LINE.indexOf(status) - 1] ?? null;

export const isMoving = (status: Status) => status !== "SERVED" && status !== "CANCELLED";
/** Food that is already plated is served or taken back, not cancelled. */
export const canCancel = (status: Status) =>
  status === "PLACED" || status === "ACCEPTED" || status === "PREPARING";

/** Which column of `Order` holds the time a stage was reached. */
export const REACHED = {
  ACCEPTED: "acceptedAt",
  PREPARING: "preparingAt",
  READY: "readyAt",
  SERVED: "servedAt",
} as const;

const PER_ORDER_AHEAD = 2;
const LONGEST_WAIT = 90;

/**
 * Minutes until an order should be ready. Dishes are made side by side, so the
 * slowest one decides, and every order in front adds a little.
 */
export const minutesNeeded = (prepMinutes: number[], ahead: number) =>
  Math.min(LONGEST_WAIT, Math.max(1, ...prepMinutes) + ahead * PER_ORDER_AHEAD);
