import type { Metadata } from "next";
import NotFound from "./(customer)/not-found";
import GuestLayout from "./(customer)/layout";

export const metadata: Metadata = { title: "This page isn’t here" };

/** For addresses that belong to no part of the site. */
export default function GlobalNotFound() {
  return (
    <GuestLayout>
      <NotFound />
    </GuestLayout>
  );
}
