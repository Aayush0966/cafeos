"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import {
  createOrder,
  menuTag,
  readVisit,
  requestBill,
  type OrderProblem,
} from "@/lib/guest";
import type { VisitView } from "@/lib/visit";
import { GUEST_COOKIE } from "./guest-cookie";

/** The guest's random id, made the first time they order or ask for the bill. */
async function guestKey(token: string) {
  const jar = await cookies();
  const known = jar.get(GUEST_COOKIE)?.value;
  if (known && /^[\w-]{36}$/.test(known)) return known;
  const key = crypto.randomUUID();
  jar.set(GUEST_COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    path: `/t/${encodeURIComponent(token)}`,
    maxAge: 60 * 60 * 24,
  });
  return key;
}

export async function placeOrder(
  token: string,
  input: unknown,
): Promise<{ orderId: string; visit: VisitView | null } | { problem: OrderProblem }> {
  if (typeof token !== "string") return { problem: "invalid" };
  const guest = await guestKey(token);
  const result = await createOrder(token, guest, input);
  if ("problem" in result) {
    // The guest saw an older menu, so make sure the next one is fresh.
    if (result.restaurantId) updateTag(menuTag(result.restaurantId));
    return { problem: result.problem };
  }
  return { orderId: result.orderId, visit: await readVisit(token, guest) };
}

export async function askForBill(token: string, input: unknown) {
  if (typeof token !== "string") return { result: "invalid" as const, visit: null };
  const guest = await guestKey(token);
  const result = await requestBill(token, guest, input);
  return { result, visit: await readVisit(token, guest) };
}
