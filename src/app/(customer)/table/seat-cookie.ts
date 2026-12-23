import { io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";
import { findSeat } from "@/lib/seat";

/** Browsers only take a "__Host-" cookie over HTTPS, from this very site. */
export const SEAT_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-seat" : "seat";

/** The seat of the phone asking, or null if it has none or it has run out. */
export const mySeat = cache(async () => {
  const key = (await cookies()).get(SEAT_COOKIE)?.value;
  // Whether it has run out depends on the time now, not when a page was prepared.
  await io();
  return findSeat(key);
});
