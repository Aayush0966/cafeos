// Limits on how often something can be tried. The counts are in the database,
// because a deployment runs as many copies of the server as it needs, and each
// has a memory of its own.
import { createHmac } from "node:crypto";
import { databaseUrl } from "./database";
import { prisma } from "./prisma";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/**
 * Everyone in a café shares one internet address, so the limits per address are
 * loose. The tight ones are per seat, which is one phone.
 */
const LIMITS = {
  recover: {times:10,within:15*MINUTE},
  register: {times: 5, within: 60 * MINUTE},
  /** Scanning a table's code, per address. */
  scan: { times: 120, within: 10 * MINUTE },
  /** Per seat. */
  order: { times: 10, within: MINUTE },
  bill: { times: 20, within: MINUTE },
  prove: { times: 20, within: 10 * MINUTE },
  /** Signing in: per address, per account from one address, and per account. */
  signInFrom: { times: 40, within: 15 * MINUTE },
  signInAs: { times: 8, within: 15 * MINUTE },
  signInTo: { times: 60, within: 15 * MINUTE },
} as const;
type Limited = keyof typeof LIMITS;

/** Addresses and emails are personal, so only a hash with a secret in it is kept. */
const keyFor = (what: Limited, who: string) =>
  createHmac("sha256", databaseUrl() ?? "")
    .update(`${what}:${who}`)
    .digest("base64url");

/** Counts one more try, and says whether it is still within the limit. */
export async function isAllowed(what: Limited, who: string, now = Date.now()) {
  const { times, within } = LIMITS[what];
  const resetsAt = new Date(now + within);
  const start = new Date(now);
  const [{ count }] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetsAt")
    VALUES (${keyFor(what, who)}, 1, ${resetsAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetsAt" <= ${start} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetsAt" = CASE WHEN "RateLimit"."resetsAt" <= ${start} THEN ${resetsAt} ELSE "RateLimit"."resetsAt" END
    RETURNING "count"`;
  return count <= times;
}

/** Takes a try back, for something that turned out to be fine. */
export const giveBack = (what: Limited, who: string) =>
  prisma.rateLimit.updateMany({
    where: { key: keyFor(what, who), count: { gt: 0 } },
    data: { count: { decrement: 1 } },
  });

const polls = new Map<string, { count: number; resetsAt: number }>();
/**
 * Phones and boards ask for changes every few seconds. Writing each time down
 * would cost more than answering, so this one is counted in memory, per copy.
 */
export function mayPoll(who: string, now = Date.now()) {
  if (polls.size > 5000)
    for (const [key, { resetsAt }] of polls) if (resetsAt <= now) polls.delete(key);
  const last = polls.get(who);
  if (!last || last.resetsAt <= now) {
    polls.set(who, { count: 1, resetsAt: now + MINUTE });
    return true;
  }
  return ++last.count <= 90;
}

/**
 * The address a request came from. Vercel sets both headers itself, so they
 * can't be made up there. On another host, check that its proxy does the same.
 */
export const addressOf = (headers: { get(name: string): string | null }) =>
  headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
