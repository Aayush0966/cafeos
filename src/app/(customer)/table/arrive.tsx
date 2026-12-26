"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { ORDER_LINK } from "@/lib/visit";
import { useTable } from "./provider";

export function Arrive() {
  const { cafe, table, base, visit, seat, open, demo } = useTable();
  const restart = demo && seat === "over";
  const latest = visit && !visit.settled ? visit.orders[0] : undefined;
  // "Table 4" and "Table 1204" both have to fit between the plates.
  const digits = String(table?.number).length;
  const fit = digits > 2 ? 8 / (6 + digits) : 1;
  return (
    <main className="middle">
      <p className="cafe">{cafe.name}</p>
      <h1 style={{ "--fit": fit } as CSSProperties}>Table&nbsp;{table?.number}</h1>
      <p className="lead">
        {restart
          ? "Your bill is settled. Pick a table to try the demo again."
          : seat === "over"
            ? "Your bill is settled. Scan the code on your table to order again."
            : "Order from here and stay in your seat. We’ll bring it over."}
      </p>
      <Link className="enter" href={restart ? "/demo" : `${base}/menu`}>
        {restart ? "Pick another table" : "See the menu"}
      </Link>
      {latest && (
        <Link className="quiet" href={`${base}/orders/${latest.id}`}>
          {ORDER_LINK[latest.status]}
        </Link>
      )}
      {seat === "new" && open && (
        <Link className="quiet" href={`${base}/bill`}>
          See what’s been ordered here
        </Link>
      )}
    </main>
  );
}
