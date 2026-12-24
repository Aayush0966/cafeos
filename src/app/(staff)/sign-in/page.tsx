import Link from "next/link";
import type { Metadata } from "next";
import { SignIn } from "./form";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return (
    <main className="door">
      <h1>Sign in</h1>
      <SignIn />
      <p className="small">
        No account, or lost your password? Ask the owner or a manager of your café.
      </p>
      <Link href="/recover">Use a recovery code</Link>
      <Link href="/start">Set up a café</Link>
      <Link href="/demo">Try the demo</Link>
    </main>
  );
}
