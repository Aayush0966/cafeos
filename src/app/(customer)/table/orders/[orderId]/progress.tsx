"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { money } from "@/lib/menu";
import { HEADLINE, STAGE, type OrderView } from "@/lib/visit";
import { Here } from "../../here";
import { Loading, Offline } from "../../parts";
import { useTable } from "../../provider";

const STEPS = ["Placed", "Accepted", "Preparing", "Ready"];
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

function subline(order: OrderView, table: number | undefined) {
  switch (order.status) {
    case "PLACED":
    case "ACCEPTED": {
      const { ahead } = order;
      if (ahead)
        return ahead === 1
          ? "One order is ahead of yours."
          : `${COUNT[ahead] ?? ahead} orders are ahead of yours.`;
      return order.status === "PLACED"
        ? "The kitchen will see it in a moment."
        : "The kitchen has seen it. You’re first in line.";
    }
    case "PREPARING":
      return "Each plate takes its glaze as the kitchen works.";
    case "READY":
      return `We’re bringing it to table ${table}.`;
    case "SERVED":
      return "Order more whenever you like.";
    case "CANCELLED":
      return "You won’t be charged for it. Ask someone at the counter if that’s a surprise.";
  }
}

/** When to expect it. A time that has passed isn't repeated. */
function Due({ due }: { due: OrderView["due"] }) {
  if (!due) return null;
  if (due.minutes < 1)
    return (
      <p className="due">
        <strong>Any minute now</strong>
        <span>It’s taking a little longer than we said.</span>
      </p>
    );
  return (
    <p className="due">
      <strong>{due.minutes === 1 ? "About a minute" : `About ${due.minutes} minutes`}</strong>
      <span>Ready around {due.at}</span>
    </p>
  );
}

const summary = (order: OrderView) =>
  order.lines
    .map(({ name, quantity }) => (quantity > 1 ? `${quantity} × ${name}` : name))
    .join(", ");

export function Progress() {
  const { orderId } = useParams<{ orderId: string }>();
  const { base, table, visit, online, seat, open, orderAgain } = useTable();
  const router = useRouter();
  const [nothingLeft, setNothingLeft] = useState(false);
  const order = visit?.orders.find(({ id }) => id === orderId);
  if (visit === undefined && online)
    return (
      <main className="panel">
        <Loading label="Finding your order" />
      </main>
    );
  if (seat === "new" && open)
    return (
      <main className="panel">
        <Here why="Only guests in the café can see a table’s orders." />
      </main>
    );
  if (!order)
    return (
      <main className="panel">
        <Offline />
        <div className="notice">
          <h1>{online ? "This order has been cleared" : "We can’t reach the café"}</h1>
          <p className="lead">
            {online
              ? "It belonged to an earlier visit to this table."
              : "Check your connection. Your order is safe, and this will update by itself."}
          </p>
          <Link className="do" href={`${base}/menu`}>
            See the menu
          </Link>
        </div>
      </main>
    );

  const stage = STAGE[order.status];
  const others = visit!.orders.filter((other) => other !== order);
  const total = order.lines.reduce((sum, { unit, quantity }) => sum + unit * quantity, 0);

  function again() {
    const missing = orderAgain(order!);
    if (missing.length === order!.lines.length) setNothingLeft(true);
    else router.push(`${base}/order`);
  }

  return (
    <main className="panel">
      <div className="progress">
        <p className="for">Table {table?.number}</p>
        <div aria-live="polite">
          <h1>{HEADLINE[order.status]}</h1>
          <p className="lead">{subline(order, table?.number)}</p>
        </div>
        <Due due={order.due} />
        <Offline />
        {order.status !== "CANCELLED" && (
          <ol className="steps">
            {STEPS.map((name, i) => (
              <li
                key={name}
                data-done={i <= stage}
                aria-current={i === Math.min(stage, 3) ? "step" : undefined}
              >
                <span>{name}</span>
                <span>{order.times[i]}</span>
              </li>
            ))}
          </ol>
        )}
        <section className="what">
          <h2>What you ordered</h2>
          <ul>
            {order.lines.map((line) => (
              <li key={line.id}>
                <span>
                  {line.quantity > 1 ? `${line.quantity} × ${line.name}` : line.name}
                  {line.detail && <small>{line.detail}</small>}
                </span>
                <span>{money(line.unit * line.quantity)}</span>
              </li>
            ))}
          </ul>
          {seat !== "over" && (
            <button className="pill" onClick={again}>
              Order this again, {money(total)}
            </button>
          )}
          <p className="problem" role="alert">
            {nothingLeft && "None of this is on the menu right now."}
          </p>
        </section>
        {others.length > 0 && (
          <section className="others">
            <h2>Also at your table</h2>
            <ul>
              {others.map((other) => (
                <li key={other.id}>
                  <Link href={`${base}/orders/${other.id}`} replace>
                    <span>{summary(other)}</span>
                    <span>{HEADLINE[other.status]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="foot pair">
        <Link className="do do-line" href={`${base}/menu`}>
          {seat === "over" ? "See the menu" : "Order more"}
        </Link>
        <Link className="do" href={`${base}/bill`}>
          See the bill
        </Link>
      </div>
    </main>
  );
}
