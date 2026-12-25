import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { demoCafe, ensureDemo } from "@/lib/demo";
import { Waiting } from "../parts";
import { pickDemoTable, restartDemo } from "./action";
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
  await ensureDemo();
  const cafe = await demoCafe();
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
        <form action={restartDemo}>
          <button className="plain">Reset demo</button>
        </form>
      </header>
      <main className="door demo-pick">
        <h1>Pick a table</h1>
        <p>
          A real guest scans the QR on their table. For this demo, choose a
          table and you will enter that table’s order flow.
        </p>
        <div className="demo-tables">
          {cafe.tables.map((table) => (
            <form key={table.id} action={pickDemoTable}>
              <input type="hidden" name="table" value={table.number} />
              <button className="do">Table {table.number}</button>
            </form>
          ))}
        </div>
        <p className="small">
          After you order, open Kitchen from the demo bar. Pay by eSewa or
          Khalti (simulated) from the bill. Cash is settled at Cashier. Demo orders stay on
          Kiln and do not appear in a real café’s reports.
        </p>
        <Link href="/book">Book setup</Link>
      </main>
    </>
  );
}
