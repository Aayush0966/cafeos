import { redirect } from "next/navigation";

/** The sample café's menu, which the landing page points to. */
export default function Page() {
  redirect("/menu/kiln-coffee-house");
}
