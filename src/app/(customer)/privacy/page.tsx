import type { Metadata } from "next";
import { KEEP_DAYS } from "@/lib/retention";

export const metadata: Metadata = {
  title: "What we keep about you",
  robots: { index: false },
};

/** Has to say the same as lib/retention.ts does. */
export default function Page() {
  return (
    <main className="plain-page">
      <h1>What we keep about you</h1>
      <p>
        You don’t need an account to order, and nothing on these pages follows you around the web.
      </p>
      <h2>While you’re at the table</h2>
      <p>
        Your phone holds a key that says which table you’re at. It stops working when your bill is
        settled, or after six hours. If you share your location, we check that you’re in the café
        and don’t save where you were.
      </p>
      <h2>For {KEEP_DAYS} days</h2>
      <p>
        Which orders came from the same phone, your notes to the kitchen, and the name you gave when
        you split a bill. Then they’re erased.
      </p>
      <h2>In the café’s books</h2>
      <p>
        What was ordered and paid, when, and at which table. For eSewa and Khalti that includes the
        transaction code. None of it has your name on it.
      </p>
      <p>Ask at the counter if you’d like something removed sooner.</p>
    </main>
  );
}
