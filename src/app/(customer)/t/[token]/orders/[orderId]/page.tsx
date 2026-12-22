import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "../../parts";
import { Progress } from "./progress";

export const metadata: Metadata = { title: "Your order" };

export default function Page() {
  return (
    <Suspense fallback={<Loading label="Opening your order" />}>
      <Progress />
    </Suspense>
  );
}
