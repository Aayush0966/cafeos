"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { hasReference, METHOD_NAMES, METHODS, shareOf, type Method, type Split } from "@/lib/bill";
import { MAX_NAME, money } from "@/lib/menu";
import {
  billUnits,
  type Bill,
  type BillDraft,
  type OrderLine,
  type Payer,
  type VisitView,
} from "@/lib/visit";
import { askForBill, finishWalletPay } from "../actions";
import { Here } from "../here";
import { BackTo, Loading, Offline, Stepper } from "../parts";
import { useTable } from "../provider";
import { togglePick } from "../stage";
import { WalletPay } from "./wallet";

const SPLITS: [Split, string][] = [
  ["WHOLE", "All of it"],
  ["EVEN", "Split evenly"],
  ["ITEMS", "Just mine"],
];
const HOW: Partial<Record<Method, string>> = {
  CASH: "We’ll bring change to your table.",
  ESEWA: "Simulated — no real money moves.",
  KHALTI: "Simulated — no real money moves.",
};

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
  if (!visit?.owed.total || !bill)
    return (
      <main className="panel">
        <Offline />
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
  return visit.settled || !visit.owed.remaining ? (
    <Paid visit={visit} />
  ) : (
    <Pay visit={visit} draft={bill} />
  );
}

/** Nothing left to pay. The table may still be open for another order. */
function Paid({ visit }: { visit: VisitView }) {
  const { base, cafe, demo } = useTable();
  return (
    <main className="panel">
      <h1 className="title">All settled</h1>
      <p className="lead">Thank you for coming to {cafe.name}.</p>
      <div className="scrolls">
        <Lines lines={linesOf(visit)} />
        <Payers payers={visit.payers} />
      </div>
      <div className="foot">
        <p className="total">
          <span>Bill</span>
          <strong>{money(visit.owed.total)}</strong>
        </p>
        {demo && visit.settled ? (
          <Link className="do do-line" href="/demo">
            Pick another table
          </Link>
        ) : visit.settled ? (
          <p className="small">
            Would you like something else? Scan the code on your table again.
          </p>
        ) : (
          <Link className="do do-line" href={`${base}/menu`}>
            Order something else
          </Link>
        )}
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

/** Who is paying what, so nobody has to ask around the table. */
const Payers = ({ payers }: { payers: Payer[] }) =>
  payers.length ? (
    <section className="payers">
      <h2>Who’s paying</h2>
      <ul>
        {payers.map((payer) => (
          <li key={payer.id} data-paid={payer.isPaid}>
            <span>
              {payer.isMe ? "You" : payer.who}
              <small>
                {payer.isPaid ? "Paid" : "Will pay"} by {METHOD_NAMES[payer.method]}
              </small>
            </span>
            <span>{money(payer.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  ) : null;

function Pay({ visit, draft }: { visit: VisitView; draft: BillDraft }) {
  const { base, cafe, showView, editBill, gone } = useTable();
  const [asking, setAsking] = useState(false);
  const [wallet, setWallet] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { split, people, method, name, picked } = draft;
  const paysNow = hasReference(method);
  const { owed } = visit;

  const units = billUnits(visit, picked);
  const mine = units.filter(({ whose }) => whose === "mine");
  const amount = shareOf(
    owed,
    split,
    people,
    mine.reduce((sum, { line }) => sum + line.unit, 0),
  );
  const items: Bill["items"] = {};
  if (split === "ITEMS")
    for (const { line } of mine) items[line.id] = (items[line.id] ?? 0) + 1;
  const bill: Bill = { split, people, method, name: name.trim(), amount, items };
  const asked = !!visit.bill && same(visit.bill, bill);

  async function ask() {
    setAsking(true);
    setProblem(null);
    try {
      const { result, view } = await askForBill(bill);
      if (!view) return gone();
      showView(view);
      if (result === "wait")
        setProblem("That’s a lot of changes at once. Wait a minute and ask again.");
      else if (result !== "ok")
        setProblem("Your table’s bill has just changed. Check it and ask again.");
      else if (paysNow) setWallet(true);
    } catch {
      setProblem("We couldn’t reach the café. Check your connection and try again.");
    }
    setAsking(false);
  }

  const paidInWallet = useCallback(async () => {
    const { result, view } = await finishWalletPay();
    if (!view) return gone();
    showView(view);
    if (result === "ok") return setWallet(false);
    setWallet(false);
    setProblem(
      result === "wait"
        ? "That’s a lot of changes at once. Wait a minute and ask again."
        : "Your table’s bill has just changed. Check it and ask again.",
    );
  }, [gone, showView]);

  if (wallet)
    return (
      <WalletPay
        cafe={cafe.name}
        method={method}
        amount={amount}
        onPaid={paidInWallet}
        onCancel={() => setWallet(false)}
      />
    );

  return (
    <main className="panel">
      <BackTo href={`${base}/orders/${visit.orders[0].id}`}>Back to your order</BackTo>
      <h1 className="amount">
        <span className="hidden">
          {split === "WHOLE" ? "Left to pay: " : "Your share: "}
        </span>
        {money(amount)}
      </h1>
      <p className="lead" aria-live="polite">
        {split === "WHOLE"
          ? owed.paid
            ? "Everything that’s still to pay."
            : "Everything on the table."
          : split === "ITEMS"
            ? mine.length
              ? `${mine.length} of ${units.length} plates are yours. Tap one to add or drop it.`
              : "Tap the plates that are yours."
            : amount === owed.remaining
              ? "The last share."
              : `Your share, for ${people} people.`}
      </p>
      <div className="pills" role="group" aria-label="What you’re paying for">
        {SPLITS.map(([value, label]) => (
          <button
            key={value}
            className="pill"
            aria-pressed={split === value}
            onClick={() => editBill({ split: value })}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="scrolls">
        {split === "WHOLE" && <Lines lines={linesOf(visit)} />}
        {split === "ITEMS" && (
          <ul className="lines bill-lines">
            {units.map(({ key, line, whose }) => (
              <li key={key}>
                <button
                  aria-pressed={whose === "mine"}
                  disabled={whose === "taken" || whose === "paid"}
                  onClick={() => editBill({ picked: togglePick(units, key) })}
                >
                  <span className="tick" aria-hidden="true" />
                  <span>{line.name}</span>
                  <span>
                    {whose === "paid"
                      ? "Paid"
                      : whose === "taken"
                        ? "Someone else has this"
                        : money(line.unit)}
                  </span>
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
        {split !== "WHOLE" && (
          <label className="note">
            Your name, so the others know this share is yours
            <input
              className="field"
              autoComplete="given-name"
              placeholder="If you like"
              maxLength={MAX_NAME}
              value={name}
              onChange={(event) => editBill({ name: event.target.value })}
            />
          </label>
        )}
        <Payers payers={visit.payers} />
      </div>

      <div className="foot bill-foot">
        <dl className="owed">
          <div>
            <dt>Bill</dt>
            <dd>{money(owed.total)}</dd>
          </div>
          {owed.paid > 0 && (
            <div>
              <dt>Paid</dt>
              <dd>{money(owed.paid)}</dd>
            </div>
          )}
          <div>
            <dt>Left to pay</dt>
            <dd>{money(owed.remaining)}</dd>
          </div>
        </dl>
        <Offline />
        <p className="problem" role="alert">
          {problem}
        </p>
        <fieldset>
          <legend className="hidden">How would you like to pay?</legend>
          <div className="pills">
            <span aria-hidden="true">Pay by</span>
            {METHODS.map((value) => (
              <label key={value} className="pill">
                <input
                  type="radio"
                  name="method"
                  checked={method === value}
                  onChange={() => editBill({ method: value })}
                />
                {METHOD_NAMES[value]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="ask">
          <button
            className="do"
            data-done={asked}
            disabled={asking || (asked && !paysNow) || !amount}
            onClick={ask}
          >
            <span aria-live="polite">
              {asked && !paysNow
                ? "Someone is on their way"
                : !amount
                  ? "Tap the plates that are yours"
                  : paysNow
                    ? `Pay ${money(amount)} with ${METHOD_NAMES[method]}`
                    : visit.bill
                      ? "Change what you asked for"
                      : `Ask to pay ${money(amount)}`}
            </span>
          </button>
          {asked && <p className="small">{HOW[method]}</p>}
        </div>
      </div>
    </main>
  );
}

/** The amount isn't compared: it follows the bill, on the café's side as well. */
function same(a: Bill, b: Bill) {
  const items = (bill: Bill) => JSON.stringify(Object.entries(bill.items).sort());
  return (
    a.split === b.split &&
    a.method === b.method &&
    a.name === b.name &&
    (a.split !== "EVEN" || a.people === b.people) &&
    items(a) === items(b)
  );
}
