"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { HEADLINE, STAGE, type OrderView } from "@/lib/visit";
import { Here } from "../../here";
import { Loading, Offline } from "../../parts";
import { useTable } from "../../provider";

const STEPS = ["Order placed", "Seen by the kitchen", "Being made", "Ready"];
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
        ? "It’s on its way to the kitchen."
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
const summary = (order: OrderView) =>
  order.lines
    .map(({ name, quantity }) => (quantity > 1 ? `${quantity} × ${name}` : name))
    .join(", ");

export function Progress() {
  const { orderId } = useParams<{ orderId: string }>();
  const { base, table, visit, online, seat, open } = useTable();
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
  return (
    <main className="panel">
      <div className="progress">
        <div aria-live="polite">
          <h1>{HEADLINE[order.status]}</h1>
          <p className="lead">{subline(order, table?.number)}</p>
        </div>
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
        <p className="small">{summary(order)}</p>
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
