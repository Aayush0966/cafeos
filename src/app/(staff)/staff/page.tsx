import { redirect } from "next/navigation";
import { Suspense } from "react";
import { home } from "@/lib/roles";
import { Waiting } from "../parts";
import { me } from "../session";

/** The one address to remember. It opens the screen that suits the person. */
export default function Page() {
  return (
    <Suspense fallback={<Waiting />}>
      <Door />
    </Suspense>
  );
}

async function Door(): Promise<never> {
  const staff = await me();
  if (!staff) redirect("/sign-in");
  redirect(staff.mustChoose ? "/password" : home(staff.role));
}
