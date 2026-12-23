"use client";

import Link from "next/link";
import { useState } from "react";
import { evenShare, money } from "@/lib/menu";
import {
  billUnits,
  type Bill,
  type BillDraft,
  type Method,
  type OrderLine,
  type Split,
  type VisitView,
} from "@/lib/visit";
import { askForBill } from "../actions";
import { Here } from "../here";
import { BackTo, Loading, Offline, Stepper } from "../parts";
import { useTable } from "../provider";
import { togglePick } from "../stage";

const SPLITS: [Split, string][] = [
  ["WHOLE", "One bill"],
  ["ITEMS", "By plate"],
  ["EVEN", "Evenly"],
];
const METHODS: [Method, string, string][] = [
  ["CASH", "Cash", "We’ll bring change to your table."],
  ["CARD", "Card", "We’ll bring the card machine to your table."],
  ["QR", "QR", "We’ll bring the QR code to your table."],
];

export function BillScreen() {
  const { base, visit, bill, online, seat, open } = useTable();
  if (visit === undefined && online)
    return (
      <main className="panel">
        <Loading label="Opening your bill" />
      </main>
    );
  if (seat === "new" && open)
    return (
      <main className="panel">
        <BackTo href={`${base}/menu`}>Back to the menu</BackTo>
        <Here why="Only guests in the café can see a table’s orders." />
      </main>
    );
  if (!visit?.total || !bill)
    return (
      <main className="panel">
        <div className="notice">
          <h1>{online ? "Nothing to pay yet" : "We can’t reach the café"}</h1>
          <p className="lead">
            {online
              ? "Your bill starts with your first order."
              : "Check your connection. This will update by itself."}
          </p>
          <Link className="do" href={`${base}/menu`}>
            See the menu
          </Link>
        </div>
      </main>
    );
  return visit.settled ? <Settled visit={visit} /> : <Pay visit={visit} draft={bill} />;
}

function Settled({ visit }: { visit: VisitView }) {
  const { cafe } = useTable();
  return (
    <main className="panel">
      <h1 className="title">All settled</h1>
      <p className="lead">Thank you for coming to {cafe.name}.</p>
      <Lines lines={linesOf(visit)} />
      <div className="foot">
        <p className="total">
          <span>Paid</span>
          <strong>{money(visit.total)}</strong>
        </p>
        <p className="small">
          Would you like something else? Scan the code on your table again.
        </p>
      </div>
    </main>
  );
}

const linesOf = (visit: VisitView) => [
  ...new Set(billUnits(visit, []).map(({ line }) => line)),
];
const Lines = ({ lines }: { lines: OrderLine[] }) => (
  <ul className="lines bill-lines">
    {lines.map((line) => (
      <li key={line.id}>
        <span>{line.quantity > 1 ? `${line.quantity} × ${line.name}` : line.name}</span>
        <span>{money(line.unit * line.quantity)}</span>
      </li>
    ))}
  </ul>
);

function Pay({ visit, draft }: { visit: VisitView; draft: BillDraft }) {
  const { base, showView, editBill, gone } = useTable();
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { split, people, method, picked } = draft;

  const units = billUnits(visit, picked);
  const mine = units.filter(({ whose }) => whose === "mine");
  const even = evenShare(visit.total, people);
  const amount = {
    WHOLE: visit.total,
    EVEN: even.share,
    ITEMS: mine.reduce((sum, { line }) => sum + line.unit, 0),
  }[split];
  const items: Bill["items"] = {};
  if (split === "ITEMS") for (const { line } of mine) items[line.id] = (items[line.id] ?? 0) + 1;
  const bill: Bill = { split, people, method, amount, items };
  const asked = !!visit.bill && same(visit.bill, bill);

  async function ask() {
    setAsking(true);
    setProblem(null);
    try {
      const { result, view } = await askForBill(bill);
      if (!view) return gone();
      showView(view);
      if (result !== "ok")
        setProblem("Your table’s bill has just changed. Check it and ask again.");
    } catch {
      setProblem("We couldn’t reach the café. Check your connection and try again.");
    }
    setAsking(false);
  }

  return (
    <main className="panel">
      <BackTo href={`${base}/orders/${visit.orders[0].id}`}>Back to your order</BackTo>
      <h1 className="amount">
        <span className="hidden">{split === "WHOLE" ? "Your bill: " : "Your share: "}</span>
        {money(amount)}
      </h1>
      <p className="lead" aria-live="polite">
        {split === "WHOLE"
          ? "Everything on the table."
          : split === "ITEMS"
            ? mine.length
              ? `${mine.length} of ${units.length} plates are yours. Tap one to add or drop it.`
              : "Tap the plates that are yours."
            : `Each, for ${people} people. The whole bill is ${money(visit.total)}.` +
              (even.last === even.share ? "" : ` The last person pays ${money(even.last)}.`)}
      </p>
      <div className="pills" role="group" aria-label="How to split the bill">
        {SPLITS.map(([value, name]) => (
          <button
            key={value}
            className="pill"
            aria-pressed={split === value}
            onClick={() => editBill({ split: value })}
          >
            {name}
          </button>
        ))}
      </div>

      {split === "WHOLE" && <Lines lines={linesOf(visit)} />}
      {split === "ITEMS" && (
        <ul className="lines bill-lines">
          {units.map(({ key, line, whose }) => (
            <li key={key}>
              <button
                aria-pressed={whose === "mine"}
                disabled={whose === "taken"}
                onClick={() => editBill({ picked: togglePick(units, key) })}
              >
                <span>{line.name}</span>
                <span>{whose === "taken" ? "Someone else has this" : money(line.unit)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {split === "EVEN" && (
        <div className="people">
          <span>People paying</span>
          <Stepper
            value={people}
            min={2}
            max={20}
            less="One person fewer"
            more="One person more"
            onChange={(next) => editBill({ people: next })}
          />
        </div>
      )}

      <div className="foot">
        {visit.askedByOthers > 0 && (
          <p className="small">
            Someone else at your table has asked to pay {money(visit.askedByOthers)} of{" "}
            {money(visit.total)}.
          </p>
        )}
        <Offline />
        <p className="problem" role="alert">
          {problem}
        </p>
        <fieldset>
          <legend className="hidden">How would you like to pay?</legend>
          <div className="pills">
            <span aria-hidden="true">Pay by</span>
            {METHODS.map(([value, name]) => (
              <label key={value} className="pill">
                <input
                  type="radio"
                  name="method"
                  checked={method === value}
                  onChange={() => editBill({ method: value })}
                />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <button
          className="do"
          data-done={asked}
          disabled={asking || asked || !amount}
          onClick={ask}
        >
          <span aria-live="polite">
            {asked
              ? "Someone is on their way"
              : amount
                ? "Ask for the bill"
                : "Tap the plates that are yours"}
          </span>
        </button>
        {asked && (
          <p className="small">{METHODS.find(([value]) => value === method)?.[2]}</p>
        )}
      </div>
    </main>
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
