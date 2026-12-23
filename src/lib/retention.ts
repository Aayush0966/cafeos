// What is kept about guests, and for how long. The café's sales stay on record;
// what could point to a person doesn't.
import { prisma } from "./prisma";
import { ABANDONED } from "./seat";

const DAY = 24 * 60 * 60 * 1000;
/** Long enough to sort out a complaint about a visit or a transfer. */
export const KEEP_DAYS = 30;

/** Safe to run at any time, and again if it was cut short. */
export async function forget(now = Date.now()) {
  const ago = (time: number) => new Date(now - time);
  // Measured from the last order, so tables nobody ever closed are included.
  const old = { lastOrderAt: { lt: ago(KEEP_DAYS * DAY) } };
  const [seats, sessions, limits, requests, , notes, payers] = await prisma.$transaction([
    // A seat links a phone to its orders while the visit is on.
    prisma.seat.deleteMany({ where: { expiresAt: { lt: ago(ABANDONED) } } }),
    prisma.staffSession.deleteMany({ where: { expiresAt: { lt: ago(0) } } }),
    prisma.rateLimit.deleteMany({ where: { resetsAt: { lt: ago(0) } } }),
    // Who asked to pay for what. The payments themselves are kept.
    prisma.billRequest.deleteMany({ where: { visit: old } }),
    prisma.order.updateMany({
      where: {
        visit: old,
        OR: [{ guestKey: { not: null } }, { note: { not: null } }, { clientKey: { not: null } }],
      },
      data: { guestKey: null, clientKey: null, note: null },
    }),
    // Notes to the kitchen can mention allergies.
    prisma.orderItem.updateMany({
      where: { order: { visit: old }, note: { not: null } },
      data: { note: null },
    }),
    prisma.payment.updateMany({
      where: { visit: old, payerName: { not: null } },
      data: { payerName: null },
    }),
  ]);
  return {
    seats: seats.count,
    sessions: sessions.count,
    limits: limits.count,
    requests: requests.count,
    notes: notes.count,
    payers: payers.count,
  };
}
