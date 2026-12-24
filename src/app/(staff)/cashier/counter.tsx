"use client";

import {placeName} from "@/lib/receipt";
import Link from "next/link";
import { useState } from "react";
import { METHOD_NAMES } from "@/lib/bill";
import { money } from "@/lib/menu";
import { canCancel, isMoving, type Status } from "@/lib/progress";
import type { Asked, OpenTable, Till } from "@/lib/till";
import { closeVisit, moveOrder, undoPayment } from "../actions";
import { goOut, Offline, Reason, Sure, UNREACHED, useLive, useNow } from "../parts";
import { TakePayment } from "./payment";

const NOW: Record<Status, string> = {
  PLACED: "New",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY: "Ready to serve",
  SERVED: "Served",
  CANCELLED: "Cancelled",
};
const splitOf = ({ split, people, items }: Asked) =>
  split === "WHOLE"
    ? "What’s left of the bill"
    : split === "EVEN"
      ? `One of ${people} even shares`
      : items;

export function Counter({
  first,
  timezone,
  canCorrect,
  demo = false,
}: {
  first: Till;
  timezone: string;
  canCorrect: boolean;
  demo?: boolean;
}) {
  const { view, online, refresh } = useLive("/cashier/live", first);
  const now = useNow(view.now);
  const [chosen, choose] = useState<string | null>(null);
  const table = view.tables.find(({ visitId }) => visitId === chosen);
  // Whoever is waiting to pay comes first, then by number.
  const tables = view.tables.toSorted(
    (a, b) => Number(!!b.asked.length) - Number(!!a.asked.length) || a.table - b.table,
  );
  const { digits, until } = view.code;
  return (
    <main className="cashier" data-chosen={!!table}>
      <section className="tables" aria-label="Open tables">
        <h1 className="hidden">Cashier</h1>
        <Offline online={online} />
        <Link className="do" href="/pos">New order</Link>
        <p className="code">
          <span>
            Counter code
            <small>
              For guests whose phone can’t share where it is. New one in{" "}
              {Math.max(1, Math.ceil((until - now) / 60000))} min.
            </small>
          </span>
          <strong>
            {digits.slice(0, 3)} {digits.slice(3)}
          </strong>
        </p>
        {!tables.length && (
          <div className="none">
            <h2>No open tables</h2>
            <p>A table opens with its first order, and stays here until you close it.</p>
          </div>
        )}
        <ul>
          {tables.map((open) => (
            <li key={open.visitId}>
              <button
                className="table"
                aria-current={open.visitId === chosen}
                data-asking={!!open.asked.length}
                onClick={() => choose(open.visitId)}
              >
                <span className="table-name">{placeName(open.table)}</span>
                <span className="table-owed">
                  {open.owed.remaining ? money(open.owed.remaining) : "Paid"}
                </span>
                <span className="table-say">{stateOf(open, now)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {table ? (
        <OneTable
          key={table.visitId}
          table={table}
          timezone={timezone}
          canCorrect={canCorrect}
          demo={demo}
          refresh={refresh}
          onBack={() => choose(null)}
        />
      ) : (
        !!tables.length && <p className="pick">Choose a table to see its bill.</p>
      )}
    </main>
  );
}

function stateOf({ asked, orders, openedAt }: OpenTable, now: number) {
  if (asked.length)
    return asked.length === 1
      ? `${asked[0].who} asks to pay by ${METHOD_NAMES[asked[0].method]}`
      : `${asked.length} people ask to pay`;
  const making = orders.filter(({ status }) => isMoving(status)).length;
  if (making) return making === 1 ? "One order on its way" : `${making} orders on their way`;
  const minutes = Math.max(1, Math.round((now - openedAt) / 60000));
  return minutes < 90 ? `Here for ${minutes} min` : `Here for ${Math.round(minutes / 60)} hours`;
}

function OneTable({
  table,
  timezone,
  canCorrect,
  demo,
  refresh,
  onBack,
}: {
  table: OpenTable;
  timezone: string;
  canCorrect: boolean;
  demo: boolean;
  refresh: () => Promise<void>;
  onBack: () => void;
}) {
  const [paying, setPaying] = useState<Asked | "other" | null>(null);
  const [undoing, setUndoing] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { owed, orders, asked, paid } = table;
  const making = orders.filter(({ status }) => isMoving(status)).length;
  const clock = (at: number) =>
    new Date(at).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timezone,
    });

  async function run(act: () => Promise<string | null>, problems: Record<string, string>) {
    setBusy(true);
    setProblem(null);
    try {
      const wrong = await act();
      if (wrong === "out") return goOut();
      if (wrong) setProblem(problems[wrong] ?? "That didn’t work. Try again.");
      await refresh();
    } catch {
      setProblem(UNREACHED);
    }
    setBusy(false);
  }
  const move = (id: string, from: Status, to: Status) =>
    run(() => moveOrder({ id, from, to }), {
      moved: "Someone else has just moved that order.",
      paid: "That order has been paid for. A manager has to undo the payment before it can be cancelled.",
    });

  return (
    <article className="bill" aria-labelledby="bill-title">
      <button className="plain only-phone" onClick={onBack}>
        All tables
      </button>
      <header>
        <h2 id="bill-title">{placeName(table.table)}</h2>
        <Link className="plain" prefetch={false} href={"/history?visit="+table.visitId}>Receipt</Link>
        <p>Since {clock(table.openedAt)}</p>
      </header>

      {asked.length > 0 && (
        <section className="asked" aria-label="Asking to pay">
          {asked.map((request) => (
            <div key={request.id}>
              <p>
                <b>{request.who}</b>
                <span>{splitOf(request)}</span>
              </p>
              <button className="do" onClick={() => setPaying(request)}>
                {METHOD_NAMES[request.method]}, {money(request.amount)}
              </button>
            </div>
          ))}
        </section>
      )}

      {orders.map((order) => (
        <section key={order.id} className="part" data-off={order.status === "CANCELLED"}>
          <h3>
            {clock(order.placedAt)} <span>{NOW[order.status]}</span>
          </h3>
          <ul>
            {order.lines.map((line) => (
              <li key={line.id}>
                <span>
                  {line.quantity > 1 && `${line.quantity} × `}
                  {line.name}
                  {line.detail && <small>{line.detail}</small>}
                </span>
                <span>{money(line.sum)}</span>
              </li>
            ))}
          </ul>
          {(order.status === "READY" || canCancel(order.status)) && (
            <p className="part-more">
              {order.status === "READY" ? (
                <button
                  className="plain"
                  disabled={busy}
                  onClick={() => move(order.id, "READY", "SERVED")}
                >
                  Served
                </button>
              ) : (
                <Sure
                  ask="Tap again to cancel the order"
                  disabled={busy}
                  onSure={() => move(order.id, order.status, "CANCELLED")}
                >
                  Cancel order
                </Sure>
              )}
            </p>
          )}
        </section>
      ))}

      {paid.length > 0 && (
        <section className="part">
          <h3>Payments</h3>
          <ul>
            {paid.map((payment) => (
              <li key={payment.id} data-off={payment.undone}>
                <span>
                  {METHOD_NAMES[payment.method]}
                  {payment.who && `, ${payment.who}`}
                  <small>
                    {[clock(payment.at), payment.by, payment.reference].filter(Boolean).join(", ")}
                    {payment.undone && ". Undone"}
                  </small>
                </span>
                <span>{money(payment.amount)}</span>
                {canCorrect && !payment.undone && (
                  <button className="plain" onClick={() => setUndoing(payment.id)}>
                    Undo
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer>
        <dl>
          <div>
            <dt>Total</dt>
            <dd>{money(owed.total)}</dd>
          </div>
          {owed.paid > 0 && (
            <div>
              <dt>Paid</dt>
              <dd>{money(owed.paid)}</dd>
            </div>
          )}
          <div className="left">
            <dt>Still to pay</dt>
            <dd>{money(owed.remaining)}</dd>
          </div>
        </dl>
        <p className="problem" role="alert">
          {problem}
        </p>
        {owed.remaining > 0 ? (
          <div className="pair">
            {canCorrect && (
              <button className="do do-line" onClick={() => setLeaving(true)}>
                Close unpaid
              </button>
            )}
            <button className="do" onClick={() => setPaying("other")}>
              Payment done
            </button>
          </div>
        ) : (
          <>
            {making > 0 && (
              <p className="small">
                {making === 1 ? "One order is" : `${making} orders are`} still on the way. Closing
                the table doesn’t stop {making === 1 ? "it" : "them"}.
              </p>
            )}
            <button
              className="do"
              disabled={busy}
              onClick={() =>
                run(() => closeVisit(table.visitId, null), {
                  owed: "Something was ordered just now.",
                })
              }
            >
              Close {placeName(table.table).toLowerCase()}
            </button>
          </>
        )}
      </footer>

      {paying && (
        <TakePayment
          table={table}
          request={paying === "other" ? null : paying}
          demo={demo}
          onDone={refresh}
          onClose={() => setPaying(null)}
        />
      )}
      {undoing && (
        <Reason
          title="Undo this payment"
          say="The ledger keeps both the payment and this correction. If money has to go back to the guest, give it back yourself."
          action="Undo payment"
          onClose={() => setUndoing(null)}
          onSend={async (reason) => {
            const wrong = await undoPayment(undoing, reason);
            if (wrong === "out") goOut();
            await refresh();
            return wrong && wrong !== "undone"
              ? "That didn’t work. Write a short reason and try again."
              : null;
          }}
        />
      )}
      {leaving && (
        <Reason
          title={`Close ${placeName(table.table).toLowerCase()} unpaid`}
          say={`${money(owed.remaining)} is still owed. The ledger will show it, with your name and the reason.`}
          action="Close unpaid"
          onClose={() => setLeaving(false)}
          onSend={async (reason) => {
            const wrong = await closeVisit(table.visitId, reason);
            if (wrong === "out") goOut();
            await refresh();
            return wrong ? "That didn’t work. Write a short reason and try again." : null;
          }}
        />
      )}
    </article>
  );
}
