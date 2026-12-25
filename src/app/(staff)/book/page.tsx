import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Book setup" };

export default function Book() {
  return (
    <main className="door">
      <Link href="/">CafeOS</Link>
      <h1>Book setup</h1>
      <p>
        We sell CafeOS to cafés and set it up with you. There is no public
        self-serve signup.
      </p>
      <p>
        Write to us with your café name, city and number of tables. We will
        reply with a setup time and an invite code for the owner account.
      </p>
      <p>
        <a className="do" href="mailto:aayushbudhathoki94@gmail.com?subject=Book%20CafeOS%20setup">
          Email setup
        </a>
      </p>
      <Link href="/demo">Try demo</Link>
      <Link href="/sign-in">Staff sign in</Link>
    </main>
  );
}
