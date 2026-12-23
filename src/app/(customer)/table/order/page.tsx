import type { Metadata } from "next";
import { Order } from "./order";

export const metadata: Metadata = { title: "Your order" };

export default function Page() {
  return <Order />;
}
