import type { Metadata } from "next";
import { listTeam } from "@/lib/team";
import { Screen } from "../screen";
import { People } from "./people";

export const metadata: Metadata = { title: "Team" };

export default function Page() {
  return (
    <Screen task="team">
      {async (staff) => <People team={await listTeam(staff)} myRole={staff.role} />}
    </Screen>
  );
}
