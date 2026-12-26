import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ensureDemo } from "@/lib/demo";
import { Waiting } from "../parts";
import { pickDemoTable } from "./action";
import { PickTable, ResetDemo } from "./controls";
import "./demo.css";

export const metadata: Metadata = { title: "Try demo" };

export default function Demo() {
  return (
    <Suspense fallback={<Waiting />}>
      <Picker />
    </Suspense>
  );
}

async function Picker() {
  const cafe = (await ensureDemo())?.cafe;
  if (!cafe)
    return (
      <main className="door">
        <h1>Demo café unavailable</h1>
        <p>Kiln Coffee House could not be opened. Try again in a moment.</p>
        <Link href="/">Back to CafeOS</Link>
      </main>
    );
  return (
    <>
      <header className="bar trial">
        <Link href="/">CafeOS</Link>
        <p>Kiln Coffee House demo</p>
        <ResetDemo />
      </header>
      <main className="door demo-pick">
        <h1>Pick a table</h1>
        <p>
          Choose a table to try guest ordering. This café is shared with other
          visitors, so you may see their orders too.
        </p>
        <div className="demo-tables">
          {cafe.tables.map((table) => (
            <form key={table.id} action={pickDemoTable}>
              <input type="hidden" name="table" value={table.number} />
              <PickTable number={table.number} />
            </form>
          ))}
        </div>
        <p className="small">
          Open Kitchen to prepare your order, then Cashier to record cash.
          You can also try eSewa or Khalti from your bill. All payments are simulated.
        </p>
        <Link href="/book">Book setup</Link>
      </main>
    </>
  );
}
