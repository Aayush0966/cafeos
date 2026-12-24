"use client";

import {placeName} from "@/lib/receipt";
import { useState } from "react";
import { hasReference, METHOD_NAMES, METHODS, type Method } from "@/lib/bill";
import { money } from "@/lib/menu";
import type { Asked, OpenTable, PayProblem } from "@/lib/till";
import { takePayment } from "../actions";
import { Dialog, goOut, UNREACHED } from "../parts";

const PROBLEMS: Record<PayProblem, string> = {
  invalid: "That isn’t an amount we can record. Check it and try again.",
  reference:
    "Copy the transaction code from eSewa or Khalti. It has at least 4 letters or numbers.",
  used: "That transaction code is already in the ledger. Ask the guest to show the transfer again.",
  short: "The cash given is less than the amount.",
  changed: "The bill has just changed. Close this and look at it again.",
  closed: "This table has already been closed.",
};

/** "455.50" as paisa, or null if it isn't an amount. */
const paisa = (text: string) => {
  const amount = Math.round(Number(text.replaceAll(",", "")) * 100);
  return text.trim() && Number.isSafeInteger(amount) && amount > 0 ? amount : null;
};
const rupees = (amount: number) => String(amount / 100);
/** What people hand over: the next hundred, five hundred and thousand. */
const notes = (amount: number) => [
  ...new Set([10000, 50000, 100000].map((note) => Math.ceil(amount / note) * note)),
];

export function TakePayment({
  table,
  request,
  demo = false,
  onDone,
  onClose,
}: {
  table: OpenTable;
  request: Asked | null;
  demo?: boolean;
  onDone: () => Promise<void>;
  onClose: () => void;
}) {
  // One key for as long as the dialog is open, so sending it twice records it once.
  const [key] = useState(() =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
  );
  const [method, setMethod] = useState<Method>(
    request && METHODS.includes(request.method) ? request.method : "CASH",
  );
  const [typed, setTyped] = useState(rupees(table.owed.remaining));
  const [given, setGiven] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const amount = request ? request.amount : paisa(typed);
  const tendered = method === "CASH" ? paisa(given) : null;
  const tooMuch = amount !== null && amount > table.owed.remaining;

  return (
    <Dialog
      title={request ? `${request.who}, ${placeName(table.table).toLowerCase()}` : placeName(table.table)}
      onClose={onClose}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setProblem(null);
          try {
            const wrong = await takePayment({
              visitId: table.visitId,
              requestId: request?.id ?? null,
              amount,
              method,
              reference: hasReference(method) ? reference : null,
              tendered,
              key,
            });
            if (wrong === "out") return goOut();
            await onDone();
            if (!wrong) return onClose();
            setProblem(PROBLEMS[wrong]);
          } catch {
            setProblem(`${UNREACHED} It won’t be recorded twice.`);
          }
          setBusy(false);
        }}
      >
        {request ? (
          <p className="sum">{money(request.amount)}</p>
        ) : (
          <label>
            Amount in rupees
            <input
              inputMode="decimal"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              aria-describedby="amount-left"
            />
            <small id="amount-left">{money(table.owed.remaining)} still to pay</small>
          </label>
        )}
        <fieldset className="methods">
          <legend>Paid by</legend>
          {METHODS.map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="method"
                checked={method === value}
                onChange={() => setMethod(value)}
              />
              {METHOD_NAMES[value]}
            </label>
          ))}
        </fieldset>
        {hasReference(method) ? (
          <label>
            Transaction code
            <input
              required={!demo}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              aria-describedby="code-help"
            />
            <small id="code-help">
              {demo
                ? "Optional in the demo. Leave it blank and CafeOS will record a demo code."
                : `See that the money has arrived in the café’s own ${METHOD_NAMES[method]} first, and copy the code from there.`}
            </small>
          </label>
        ) : (
          <div className="cash">
            <label>
              Cash given, if you need change
              <input
                inputMode="decimal"
                value={given}
                onChange={(event) => setGiven(event.target.value)}
              />
            </label>
            {amount !== null && (
              <div className="notes">
                {notes(amount).map((note) => (
                  <button
                    key={note}
                    type="button"
                    className="plain"
                    onClick={() => setGiven(rupees(note))}
                  >
                    {money(note)}
                  </button>
                ))}
              </div>
            )}
            <p className="change" aria-live="polite">
              {tendered !== null && amount !== null && tendered >= amount && (
                <>
                  Change <b>{money(tendered - amount)}</b>
                </>
              )}
            </p>
          </div>
        )}
        <p className="problem" role="alert">
          {tooMuch ? "That’s more than the table still owes." : problem}
        </p>
        <button className="do" disabled={busy || amount === null || tooMuch}>
          {busy ? "Recording" : "Payment done"}
        </button>
      </form>
    </Dialog>
  );
}
