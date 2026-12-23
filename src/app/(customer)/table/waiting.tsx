"use client";

import { usePathname } from "next/navigation";
import { Loading, MenuSkeleton } from "./parts";

/** Each screen's own shape while the table is looked up. */
export function Waiting() {
  return usePathname() === "/table/menu" ? (
    <MenuSkeleton />
  ) : (
    <Loading label="Opening your table" />
  );
}
