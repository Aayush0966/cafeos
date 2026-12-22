"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { HEADLINE, STAGE, type OrderView } from "@/lib/visit";
import { Offline } from "../../parts";
import { useTable } from "../../provider";
import { Cup } from "./cup";

const STEPS = ["Order placed", "Seen by the kitchen", "Being made", "Ready"];
const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

function subline(order: OrderView, table: number) {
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
      return "The kitchen is on it.";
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
  const { base, cafe, visit, online } = useTable();
  const order = visit?.orders.find(({ id }) => id === orderId);
  if (visit === undefined && online)
    return <div className="loading" role="status" aria-label="Finding your order" />;
  if (!order)
    return (
      <main className="notice">
        <h1>{online ? "This order has been cleared" : "We can’t reach the café"}</h1>
        <p>
          {online
            ? "It belonged to an earlier visit to this table."
            : "Check your connection. Your order is safe, and this will update by itself."}
        </p>
        <Link className="action" href={`${base}/menu`}>
          Open the menu
        </Link>
      </main>
    );

  const stage = STAGE[order.status];
  const cancelled = order.status === "CANCELLED";
  const others = visit!.orders.filter((other) => other !== order);
  return (
    <main className="progress">
      <Cup stage={cancelled ? 0 : stage} />
      <div className="progress-text">
        <div aria-live="polite">
          <h1>{HEADLINE[order.status]}</h1>
          <p className="lead">{subline(order, cafe.table)}</p>
        </div>
        <Offline />
        {!cancelled && (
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
        <p className="ordered">{summary(order)}</p>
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
        <div className="dock pair-dock">
          <Link className="action action-line" href={`${base}/menu`} scroll={false}>
            Order more
          </Link>
          <Link className="action" href={`${base}/bill`}>
            See the bill
          </Link>
        </div>
      </div>
    </main>
  );
}
