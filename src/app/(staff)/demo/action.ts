"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { enterDemo, resetDemo } from "@/lib/demo";
import { SEAT_COOKIE } from "@/app/(customer)/table/seat-cookie";
import { STAFF_COOKIE } from "../session";
import { SHIFT } from "@/lib/staff";
import { SEAT_LASTS } from "@/lib/seat";

const cookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function pickDemoTable(form: FormData) {
  const number = Number(form.get("table"));
  if (!Number.isInteger(number) || number < 1) redirect("/demo");
  const jar = await cookies();
  const entered = await enterDemo(number, jar.get(SEAT_COOKIE)?.value);
  if (!entered) redirect("/demo");
  jar.set(SEAT_COOKIE, entered.seatKey, { ...cookie, maxAge: SEAT_LASTS / 1000 });
  jar.set(STAFF_COOKIE, entered.staffKey, { ...cookie, maxAge: SHIFT / 1000 });
  redirect("/table");
}

export async function restartDemo() {
  await resetDemo();
  const jar = await cookies();
  jar.delete(SEAT_COOKIE);
  jar.delete(STAFF_COOKIE);
  redirect("/demo");
}
