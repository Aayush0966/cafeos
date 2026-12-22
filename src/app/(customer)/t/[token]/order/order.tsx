"use client";

import { BackTo, Docket, PlaceOrder } from "../docket";
import { useTable } from "../provider";

export function Order() {
  const { base } = useTable();
  return (
    <main className="slip">
      <BackTo href={`${base}/menu`}>Back to the menu</BackTo>
      <Docket />
      <p className="after">You pay at the end, so add more whenever you like.</p>
      <div className="dock">
        <PlaceOrder />
      </div>
    </main>
  );
}
