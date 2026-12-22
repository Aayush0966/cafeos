"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { ORDER_LINK } from "@/lib/visit";
import { useTable } from "./provider";

export function Arrive() {
  const { cafe, base, visit } = useTable();
  const latest = visit && !visit.settled ? visit.orders[0] : undefined;
  // "Table 4" and "Table 1204" both have to fit between the plates.
  const digits = String(cafe.table).length;
  const fit = digits > 2 ? 8 / (6 + digits) : 1;
  return (
    <main className="middle">
      <p className="cafe">{cafe.name}</p>
      <h1 style={{ "--fit": fit } as CSSProperties}>Table&nbsp;{cafe.table}</h1>
      <p className="lead">Order from here and stay in your seat. We’ll bring it over.</p>
      <Link className="enter" href={`${base}/menu`}>
        See the menu
      </Link>
      {latest && (
        <Link className="quiet" href={`${base}/orders/${latest.id}`}>
          {ORDER_LINK[latest.status]}
        </Link>
      )}
    </main>
  );
}
