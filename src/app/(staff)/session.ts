import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { addressOf } from "@/lib/limits";
import { home, may, type Task } from "@/lib/roles";
import { findStaff } from "@/lib/staff";

export const STAFF_COOKIE = process.env.NODE_ENV === "production" ? "__Host-staff" : "staff";

/** The member of staff asking, or null if nobody is signed in on this device. */
export const me = cache(async () => {
  const key = (await cookies()).get(STAFF_COOKIE)?.value;
  await io();
  return findStaff(key);
});

/** For pages: whoever may not be here is sent where they should be. */
export async function enter(task: Task) {
  const staff = await me();
  if (!staff) redirect("/sign-in");
  if (staff.mustChoose) redirect("/password");
  if (!may(staff.role, task)) redirect(home(staff.role));
  return staff;
}

export const myAddress = async () => addressOf(await headers());
