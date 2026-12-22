import { redirect } from "next/navigation";

/** Guests always arrive through their table's own link; this shows a sample one. */
export default function Page() {
  redirect("/t/kiln-table-4");
}
