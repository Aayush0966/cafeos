// Staff passwords. Keep this file free of app imports: prisma/cafe.mts uses it.
import { randomBytes, randomInt, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const COST = { N: 2 ** 15, r: 8, p: 3 };
export const MIN_PASSWORD = 10;
export const MAX_PASSWORD = 200;

const derive = (password: string, salt: Buffer, options: ScryptOptions) =>
  new Promise<Buffer>((done, fail) =>
    scrypt(password.normalize("NFKC"), salt, 32, { ...options, maxmem: 2 ** 27 }, (error, key) =>
      error ? fail(error) : done(key),
    ),
  );

/** The costs are kept with each hash, so they can go up later without locking anyone out. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64"), key.toString("base64")].join(
    "$",
  );
}

/** Of nothing anyone knows. Checked when there is no account, so that takes as long. */
const NOBODY = `scrypt$${COST.N}$${COST.r}$${COST.p}$${"A".repeat(22)}==$${"A".repeat(43)}=`;

export async function isPassword(password: string, stored: string | null | undefined) {
  const [, N, r, p, salt, key] = (stored ?? NOBODY).split("$");
  const wanted = Buffer.from(key, "base64");
  const got = await derive(password, Buffer.from(salt, "base64"), { N: +N, r: +r, p: +p });
  return timingSafeEqual(wanted, got) && !!stored;
}

/** Easy to read out across a counter: no letters that look alike. */
export function firstPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const part = () => Array.from({ length: 5 }, () => letters[randomInt(letters.length)]).join("");
  return `${part()}-${part()}-${randomInt(10, 100)}`;
}
