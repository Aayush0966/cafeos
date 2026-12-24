import type { Metadata } from "next";
import { may } from "@/lib/roles";
import { readTill } from "@/lib/till";
import { Screen } from "../screen";
import { Counter } from "./counter";

export const metadata: Metadata = { title: "Cashier" };

export default function Page() {
  return (
    <Screen task="settle">
      {async (staff) => (
        <Counter
          first={await readTill(staff)}
          timezone={staff.cafe.timezone}
          canCorrect={may(staff.role, "correct")}
          demo={staff.cafe.isDemo}
        />
      )}
    </Screen>
  );
}
