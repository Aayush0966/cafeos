import type { Metadata } from "next";
import { may } from "@/lib/roles";
import { readLedger } from "@/lib/till";
import { Screen } from "../screen";
import { Entries } from "./entries";

export const metadata: Metadata = { title: "Ledger" };

/** Every payment recorded on one day. */
export default function Page({ searchParams }: PageProps<"/ledger">) {
  return (
    <Screen task="settle">
      {async (staff) => (
        <Entries
          ledger={await readLedger(staff, (await searchParams).day)}
          canCorrect={may(staff.role, "correct")}
        />
      )}
    </Screen>
  );
}
