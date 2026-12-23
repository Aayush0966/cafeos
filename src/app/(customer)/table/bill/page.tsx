import type { Metadata } from "next";
import { BillScreen } from "./bill";

export const metadata: Metadata = { title: "Your bill" };

export default function Page() {
  return <BillScreen />;
}
