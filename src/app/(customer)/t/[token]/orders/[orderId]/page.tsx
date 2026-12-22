import type { Metadata } from "next";
import { Suspense } from "react";
import { Progress } from "./progress";

export const metadata: Metadata = { title: "Your order" };

export default function Page() {
  return (
    <Suspense fallback={<div className="loading" role="status" aria-label="Opening your order" />}>
      <Progress />
    </Suspense>
  );
}
