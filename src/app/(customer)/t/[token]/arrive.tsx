"use client";

import Link from "next/link";
import { Photo } from "./parts";
import { useTable } from "./provider";

const NUMBERS =
  "zero one two three four five six seven eight nine ten eleven twelve".split(" ");

export function Arrive() {
  const { cafe, base, visit } = useTable();
  return (
    <main className="arrive">
      {cafe.heroImage && (
        <div className="arrive-photo">
          <Photo src={cafe.heroImage} alt="" sizes="(min-width: 1000px) 62vw, 160vw" eager />
        </div>
      )}
      <p className="cafe-name">{cafe.name}</p>
      <div className="arrive-text">
        <h1>
          Table <br />
          {NUMBERS[cafe.table] ?? cafe.table}
        </h1>
        <p className="lead">Order from your phone and stay in your seat. We’ll bring it over.</p>
        <Link className="action" href={`${base}/menu`}>
          Open the menu
        </Link>
        {visit?.orders[0] && !visit.settled && (
          <Link className="quiet" href={`${base}/orders/${visit.orders[0].id}`}>
            See your order
          </Link>
        )}
        <p className="small">Sitting somewhere else? Scan the code on your own table.</p>
      </div>
    </main>
  );
}
