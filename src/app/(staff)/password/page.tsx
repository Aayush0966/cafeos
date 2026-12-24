import {Code} from "./code";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MIN_PASSWORD } from "@/lib/password";
import { home } from "@/lib/roles";
import { Waiting } from "../parts";
import { me } from "../session";
import { NewPassword } from "./form";

export const metadata: Metadata = { title: "Your password" };

export default function Page() {
  return (
    <Suspense fallback={<Waiting />}>
      <Choose />
    </Suspense>
  );
}

async function Choose() {
  const staff = await me();
  if (!staff) redirect("/sign-in");
  return (
    <main className="door">
      <h1>{staff.mustChoose ? "Choose your password" : "Change your password"}</h1>
      {staff.mustChoose && (
        <p>Payments and orders are recorded under your name, so only you should know it.</p>
      )}
      <NewPassword
        email={staff.email}
        least={MIN_PASSWORD}
        first={staff.mustChoose}
        back={staff.mustChoose ? null : home(staff.role)}
      />
      {!staff.mustChoose&&<Code/>}
    </main>
  );
}
