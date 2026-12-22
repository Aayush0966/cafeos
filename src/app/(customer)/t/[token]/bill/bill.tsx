"use client";

import Link from "next/link";
import { useState } from "react";
import { evenShare, money } from "@/lib/menu";
import type { Bill, Method, Split, VisitView } from "@/lib/visit";
import { askForBill } from "../actions";
import { BackTo } from "../docket";
import { Icon, Offline, Stepper, Total } from "../parts";
import { useTable } from "../provider";

const SPLITS: [Split, string][] = [
  ["WHOLE", "One bill"],
  ["ITEMS", "By item"],
  ["EVEN", "Evenly"],
];
const METHODS: [Method, string, string][] = [
  ["CASH", "Cash", "We’ll bring change to your table."],
  ["CARD", "Card", "We’ll bring the card machine to your table."],
  ["QR", "QR", "We’ll bring the QR code to your table."],
];

export function BillScreen() {
  const { base, visit, online } = useTable();
  if (visit === undefined && online)
    return <div className="loading" role="status" aria-label="Opening your bill" />;
  if (!visit?.total)
    return (
      <main className="notice">
        <h1>{online ? "Nothing to pay yet" : "We can’t reach the café"}</h1>
        <p>
          {online
            ? "Your bill starts with your first order."
            : "Check your connection. This will update by itself."}
        </p>
        <Link className="action" href={`${base}/menu`}>
          Open the menu
        </Link>
      </main>
    );
  return (
    <main className="slip">
      {/* A new visit starts a new bill. */}
      <Paper key={visit.id} visit={visit} />
    </main>
  );
}

function Paper({ visit }: { visit: VisitView }) {
  const { base, cafe, token, showVisit } = useTable();
  const [split, setSplit] = useState<Split>(visit.bill?.split ?? "WHOLE");
  const [people, setPeople] = useState(Math.max(2, visit.bill?.people ?? 2));
  const [method, setMethod] = useState<Method>(visit.bill?.method ?? "CASH");
  const [picked, setPicked] = useState<Record<string, number>>(visit.bill?.items ?? {});
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const lines = visit.orders
    .toReversed()
    .filter(({ status }) => status !== "CANCELLED")
    .flatMap((order) => order.lines);
  const free = (id: string) => {
    const line = lines.find((other) => other.id === id);
    return line ? line.quantity - line.taken : 0;
  };
  // Someone else may have taken an item since it was picked here.
  const mine = Object.fromEntries(
    Object.entries(picked)
      .map(([id, count]) => [id, Math.min(count, free(id))] as const)
      .filter(([, count]) => count > 0),
  );
  const even = evenShare(visit.total, people);
  const amount =
    split === "WHOLE"
      ? visit.total
      : split === "EVEN"
        ? even.share
        : lines.reduce((sum, line) => sum + line.unit * (mine[line.id] ?? 0), 0);
  const bill: Bill = { split, people, method, amount, items: split === "ITEMS" ? mine : {} };
  const asked = !!visit.bill && same(visit.bill, bill);

  async function ask() {
    setAsking(true);
    setProblem(null);
    try {
      const { result, visit: next } = await askForBill(token, bill);
      showVisit(next);
      if (result !== "ok")
        setProblem("Your table’s bill has just changed. Check it and ask again.");
    } catch {
      setProblem("We couldn’t reach the café. Check your connection and try again.");
    }
    setAsking(false);
  }

  if (visit.settled)
    return (
      <>
        <section className="paper">
          <h1>All settled</h1>
          <p className="paper-sub">Thank you for coming to {cafe.name}.</p>
          {lines.map((line) => (
            <div className="bill-line" key={line.id}>
              <span>{line.quantity > 1 ? `${line.quantity} × ${line.name}` : line.name}</span>
              <span>{money(line.unit * line.quantity)}</span>
            </div>
          ))}
          <Total label="Paid" amount={visit.total} />
        </section>
        <div className="dock">
          <Link className="action" href={`${base}/menu`}>
            Order something else
          </Link>
        </div>
      </>
    );

  return (
    <>
      <BackTo href={`${base}/orders/${visit.orders[0].id}`}>Back to your order</BackTo>
      <section className="paper">
        <h1>{split === "WHOLE" ? "Your bill" : "Your share"}</h1>
        <div className="splits" role="group" aria-label="How to split the bill">
          {SPLITS.map(([value, name]) => (
            <button key={value} aria-pressed={split === value} onClick={() => setSplit(value)}>
              {name}
            </button>
          ))}
        </div>
        {lines.map((line) =>
          split !== "ITEMS" ? (
            <div className="bill-line" key={line.id}>
              <span>{line.quantity > 1 ? `${line.quantity} × ${line.name}` : line.name}</span>
              <span>{money(line.unit * line.quantity)}</span>
            </div>
          ) : (
            // One row for each cup, so two people can each take their own.
            Array.from({ length: line.quantity }, (_, i) => {
              const taken = i >= line.quantity - line.taken;
              const on = i < (mine[line.id] ?? 0);
              return (
                <label className="bill-line pick" key={`${line.id}-${i}`} data-on={on}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={taken}
                    onChange={() =>
                      setPicked({ ...mine, [line.id]: (mine[line.id] ?? 0) + (on ? -1 : 1) })
                    }
                  />
                  <span className="box" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                  <span>{line.name}</span>
                  <span>{taken ? "Taken" : money(line.unit)}</span>
                </label>
              );
            })
          ),
        )}
        {split === "EVEN" && (
          <div className="bill-line">
            <span>People</span>
            <Stepper value={people} min={2} max={20} what="people paying" onChange={setPeople} />
          </div>
        )}
        <Total label={split === "WHOLE" ? "To pay" : "You pay"} amount={amount} />
        <p className="paper-note">
          {split === "EVEN" && even.last !== even.share
            ? `The last person pays ${money(even.last)}.`
            : cafe.priceNote}
        </p>
      </section>

      {visit.askedByOthers > 0 && (
        <p className="after">
          Someone else at your table has asked to pay {money(visit.askedByOthers)} of{" "}
          {money(visit.total)}.
        </p>
      )}
      <fieldset className="methods">
        <legend>How would you like to pay?</legend>
        {METHODS.map(([value, name]) => (
          <label key={value}>
            <input
              type="radio"
              name="method"
              checked={method === value}
              onChange={() => setMethod(value)}
            />
            {name}
          </label>
        ))}
      </fieldset>
      <p className="after">{METHODS.find(([value]) => value === method)?.[2]}</p>
      <Offline />

      <div className="dock">
        <p className="problem" role="alert">
          {problem}
        </p>
        <button className="action" data-done={asked} disabled={asking || asked || !amount} onClick={ask}>
          <span aria-live="polite">
            {asked
              ? "Someone is on their way"
              : amount
                ? "Ask for the bill"
                : "Tick what you’re paying for"}
          </span>
        </button>
      </div>
    </>
  );
}

function same(a: Bill, b: Bill) {
  const items = (bill: Bill) => JSON.stringify(Object.entries(bill.items).sort());
  return (
    a.split === b.split &&
    a.method === b.method &&
    a.amount === b.amount &&
    (a.split !== "EVEN" || a.people === b.people) &&
    items(a) === items(b)
  );
}
