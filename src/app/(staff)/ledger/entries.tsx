"use client";

import {placeName} from "@/lib/receipt";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { METHOD_NAMES } from "@/lib/bill";
import { shiftDay } from "@/lib/days";
import { money } from "@/lib/menu";
import type { Ledger } from "@/lib/till";
import { undoPayment } from "../actions";
import { goOut, Reason } from "../parts";

/** Below zero for a payment taken back. */
const signed = (amount: number) => (amount < 0 ? `−${money(-amount)}` : money(amount));

export function Entries({ ledger, canCorrect }: { ledger: Ledger; canCorrect: boolean }) {
  const { day, today, entries, totals, total, unpaid } = ledger;
  const router = useRouter();
  const [undoing, setUndoing] = useState<string | null>(null);
  const isToday = day === today;
  const date = new Date(day).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return (
    <main className="ledger">
      <header>
        <h1>{isToday ? "Today" : date}</h1>
        <nav aria-label="Day">
          <Link className="plain" href={`/ledger?day=${shiftDay(day, -1)}`}>
            Day before
          </Link>
          {!isToday && (
            <Link className="plain" href={`/ledger?day=${shiftDay(day, 1)}`}>
              Day after
            </Link>
          )}
          <button className="plain" onClick={() => router.refresh()}>
            Refresh
          </button>
        </nav>
      </header>
      <dl className="totals">
        <div>
          <dt>Taken in</dt>
          <dd>{signed(total)}</dd>
        </div>
        {totals.map(({ method, amount }) => (
          <div key={method}>
            <dt>{METHOD_NAMES[method]}</dt>
            <dd>{signed(amount)}</dd>
          </div>
        ))}
      </dl>
      {unpaid.length > 0 && (
        <section className="unpaid">
          <h2>Closed without paying</h2>
          <ul>
            {unpaid.map((visit) => (
              <li key={visit.id}>
                <span>
                  {placeName(visit.table)}, {money(visit.amount)}
                </span>
                <small>
                  {visit.at}
                  {visit.by && `, ${visit.by}`}: {visit.note}
                </small>
              </li>
            ))}
          </ul>
        </section>
      )}
      {entries.length ? (
        <table>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Table</th>
              <th scope="col">Paid by</th>
              <th scope="col">Recorded by</th>
              <th scope="col">Amount</th>
              {canCorrect && (
                <th scope="col">
                  <span className="hidden">Undo</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} data-off={entry.undone || entry.undoes}>
                <td>{entry.at}</td>
                <td>{placeName(entry.table)}</td>
                <td>
                  {METHOD_NAMES[entry.method]}
                  {entry.who && `, ${entry.who}`}
                  {entry.reference && <small>{entry.reference}</small>}
                  {entry.undoes && <small>Undoes a payment: {entry.note}</small>}
                  {entry.undone && <small>Undone since</small>}
                </td>
                <td>{entry.by}</td>
                <td>{signed(entry.amount)}</td>
                {canCorrect && (
                  <td>
                    {!entry.undoes && !entry.undone && (
                      <button
                        className="plain"
                        aria-label={`Undo ${money(entry.amount)} at ${placeName(entry.table).toLowerCase()}, ${entry.at}`}
                        onClick={() => setUndoing(entry.id)}
                      >
                        Undo
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="none">{isToday ? "No payments yet today." : "No payments that day."}</p>
      )}
      {undoing && (
        <Reason
          title="Undo this payment"
          say="The ledger keeps both the payment and this correction. If its table is closed and free, it opens again so you can take the right payment."
          action="Undo payment"
          onClose={() => setUndoing(null)}
          onSend={async (reason) => {
            const wrong = await undoPayment(undoing, reason);
            if (wrong === "out") goOut();
            router.refresh();
            return wrong && wrong !== "undone"
              ? "That didn’t work. Write a short reason and try again."
              : null;
          }}
        />
      )}
    </main>
  );
}
