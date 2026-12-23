"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { menuTag } from "@/lib/guest";
import * as kitchen from "@/lib/kitchen";
import { home } from "@/lib/roles";
import {
  choosePassword,
  NotAllowed,
  SHIFT,
  signIn,
  signOut,
  switchCafe,
  type PasswordProblem,
  type Staff,
} from "@/lib/staff";
import * as team from "@/lib/team";
import * as till from "@/lib/till";
import { me, myAddress, STAFF_COOKIE } from "./session";

// Anyone can call these with anything. Who is asking comes only from their
// cookie, and the functions in lib check what they may do and whose café it is.

/** Signed out, or not allowed. Either way the page has to be asked for again. */
type Out = "out";

async function as<T>(run: (staff: Staff) => Promise<T>): Promise<T | Out> {
  const staff = await me();
  if (!staff) return "out";
  try {
    return await run(staff);
  } catch (error) {
    if (error instanceof NotAllowed) return "out";
    throw error;
  }
}

export async function enterCafe(_: unknown, form: FormData): Promise<"wrong" | "wait"> {
  const result = await signIn(
    { email: form.get("email"), password: form.get("password") },
    await myAddress(),
  );
  if ("problem" in result) return result.problem;
  (await cookies()).set(STAFF_COOKIE, result.key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SHIFT / 1000,
  });
  redirect("/staff");
}

export async function leave() {
  const staff = await me();
  if (staff) await signOut(staff);
  (await cookies()).delete({ name: STAFF_COOKIE, path: "/", secure: true });
  redirect("/sign-in");
}

export async function newPassword(_: unknown, form: FormData): Promise<PasswordProblem | null> {
  const staff = await me();
  if (!staff) redirect("/sign-in");
  const problem = await choosePassword(staff, {
    current: form.get("current"),
    next: form.get("next"),
  });
  if (problem) return problem;
  redirect(home(staff.role));
}

export async function goToCafe(membershipId: string) {
  await as((staff) => switchCafe(staff, membershipId));
  redirect("/staff");
}

export const moveOrder = async (input: { id: string; from: string; to: string }) =>
  as((staff) => kitchen.moveOrder(staff, input));
export const delayOrder = async (id: string) => as((staff) => kitchen.delayOrder(staff, id, 5));
export const readStock = async () => as(kitchen.readStock);
export const setStock = async (id: string, isAvailable: boolean) =>
  as(async (staff) => {
    await kitchen.setStock(staff, id, isAvailable);
    updateTag(menuTag(staff.restaurantId));
  });

export const takePayment = async (input: Record<string, unknown>) =>
  as((staff) => till.takePayment(staff, input));
export const undoPayment = async (id: string, reason: string) =>
  as((staff) => till.undoPayment(staff, { id, reason }));
export const closeVisit = async (visitId: string, reason: string | null) =>
  as((staff) => till.closeVisit(staff, { visitId, reason }));

export const addMember = async (input: { name: string; email: string; role: string }) =>
  as((staff) => team.addMember(staff, input));
export const setRole = async (id: string, role: string) =>
  as((staff) => team.setRole(staff, id, role));
export const removeMember = async (id: string) => as((staff) => team.removeMember(staff, id));
export const resetPassword = async (id: string) => as((staff) => team.resetPassword(staff, id));
