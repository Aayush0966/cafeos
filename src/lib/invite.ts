// Owner setup is invite-only. The code lives in CAFEOS_INVITE_CODE and is
// checked on the server. A missing env value blocks every signup.
import { timingSafeEqual } from "node:crypto";

const same = (given: string, expected: string) => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    timingSafeEqual(b, b);
    return false;
  }
  return timingSafeEqual(a, b);
};

const configured = (code = process.env.CAFEOS_INVITE_CODE) => code?.trim() ?? "";

export const inviteConfigured = (code = process.env.CAFEOS_INVITE_CODE) => !!configured(code);

export function inviteMatches(given: unknown, code = process.env.CAFEOS_INVITE_CODE) {
  const expected = configured(code);
  if (!expected) return false;
  const value = typeof given === "string" ? given.trim() : "";
  return !!value && same(value, expected);
}
