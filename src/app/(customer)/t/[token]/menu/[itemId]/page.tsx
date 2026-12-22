import type { Metadata } from "next";
import { Suspense } from "react";
import { ItemScreen } from "./item";

export const metadata: Metadata = { title: "Make it yours" };

export default function Page() {
  return (
    <Suspense fallback={<div className="loading" role="status" aria-label="Opening" />}>
      <ItemScreen />
    </Suspense>
  );
}
