"use server";

import { updateTag } from "next/cache";
import {
  createOrder,
  menuTag,
  readTable,
  requestBill,
  settleWallet,
  type OrderProblem,
} from "@/lib/guest";
import { isAllowed } from "@/lib/limits";
import { proveByCode, proveByPlace, type Presence } from "@/lib/seat";
import type { TableView } from "@/lib/visit";
import { mySeat } from "./seat-cookie";

// Anyone can call these with anything. Who is asking comes only from the seat
// in their cookie, and lib/guest.ts checks the rest.

export async function placeOrder(
  input: unknown,
): Promise<{ orderId: string; view: TableView } | { problem: OrderProblem | "gone" | "wait" }> {
  const seat = await mySeat();
  if (!seat) return { problem: "gone" };
  if (!(await isAllowed("order", seat.id))) return { problem: "wait" };
  const result = await createOrder(seat, input);
  if ("problem" in result) {
    // The guest saw an older menu, so make sure the next one is fresh.
    if (result.problem === "changed") updateTag(menuTag(seat.restaurantId));
    return result;
  }
  return { orderId: result.orderId, view: await readTable(seat) };
}

export async function askForBill(input: unknown) {
  const seat = await mySeat();
  if (!seat) return { result: "gone" as const, view: null };
  const result = (await isAllowed("bill", seat.id)) ? await requestBill(seat, input) : "wait";
  return { result, view: await readTable(seat) };
}

export async function finishWalletPay() {
  const seat = await mySeat();
  if (!seat) return { result: "gone" as const, view: null };
  const result = (await isAllowed("bill", seat.id)) ? await settleWallet(seat) : "wait";
  return { result, view: await readTable(seat) };
}

export async function proveHere(
  how: "place" | "code",
  proof: unknown,
): Promise<{ result: Presence | "gone"; view: TableView | null }> {
  const seat = await mySeat();
  if (!seat) return { result: "gone", view: null };
  if (!(await isAllowed("prove", seat.id))) return { result: "wait", view: null };
  const result = await (how === "place" ? proveByPlace : proveByCode)(seat, proof);
  if (result !== "here") return { result, view: null };
  // Joined just now, which `seat` does not know yet.
  return {
    result,
    view: await readTable({ ...seat, joinedAt: seat.joinedAt ?? new Date() }),
  };
}
