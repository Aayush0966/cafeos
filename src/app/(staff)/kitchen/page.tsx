import type { Metadata } from "next";
import { readBoard } from "@/lib/kitchen";
import { Screen } from "../screen";
import { KitchenBoard } from "./board";

export const metadata: Metadata = { title: "Kitchen" };

export default function Page() {
  return (
    <Screen task="cook">{async (staff) => <KitchenBoard first={await readBoard(staff)} />}</Screen>
  );
}
