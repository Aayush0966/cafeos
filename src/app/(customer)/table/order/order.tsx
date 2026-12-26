"use client";

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { MAX_QUANTITY, money } from "@/lib/menu";
import { Here } from "../here";
import { BackTo, Icon, Loading, Offline, Stepper } from "../parts";
import { useTable } from "../provider";

export function Order() {
  const { base, cafe, table, cart, changeLine, lift, place, placing, problem, proving, setProving } =
    useTable();
  // The shared layout can outlive the cart while the tracking route loads.
  const [sent, setSent] = useState<string>();
  // Next keeps this screen mounted. A repeat order needs a fresh review.
  useLayoutEffect(() => () => setSent(undefined), []);
  const submit = () => place(setSent);
  if (sent)
    return (
      <main className="panel">
        <div className="notice">
          <div role="status">
            <h1>Order sent</h1>
            <p className="lead">The kitchen has your order for table {table?.number}.</p>
          </div>
          <Link replace className="do" href={`${base}/orders/${sent}`}>
            Track order
          </Link>
        </div>
      </main>
    );
  if (!cart.count && placing) return <Loading label="Sending your order" />;
  if (!cart.count)
    return (
      <main className="panel">
        <BackTo href={`${base}/menu`}>Back to the menu</BackTo>
        <div className="notice">
          <h1>Nothing here yet</h1>
          <p className="lead">Pick something from the menu, and it waits here until you send it.</p>
          <Link className="do" href={`${base}/menu`}>
            See the menu
          </Link>
        </div>
      </main>
    );
  if (proving)
    return (
      <main className="panel">
        <button className="back" onClick={() => setProving(false)}>
          <Icon name="back" />
          Back to your order
        </button>
        <Here
          why="Orders only go through from inside the café."
          done={() => {
            setProving(false);
            submit();
          }}
        />
      </main>
    );
  return (
    <main className="panel checkout">
      <div className="review" inert={placing}>
        <BackTo href={`${base}/menu`}>Back to the menu</BackTo>
        <h1 className="title">Your order</h1>
        <p className="lead">For table {table?.number}</p>
        <Offline />
        <ul className="lines">
          {cart.lines.map((line) => (
            <li
              key={`${line.itemId}-${line.index}`}
              className="line"
              onPointerEnter={() => lift(line.index)}
              onPointerLeave={() => lift(null)}
            >
              <p className="line-name">{line.name}</p>
              {line.detail && <p className="line-detail">{line.detail}</p>}
              <button
                className="quiet line-off"
                aria-label={`Remove ${line.name}`}
                onClick={() => changeLine(line.index, 0)}
              >
                Remove
              </button>
              {line.sum !== null && (
                <Stepper
                  value={line.quantity}
                  min={1}
                  max={MAX_QUANTITY}
                  less={`One fewer: ${line.name}`}
                  more={`One more: ${line.name}`}
                  onChange={(quantity) => changeLine(line.index, quantity)}
                />
              )}
              <span className="line-sum">{line.sum === null ? "Sold out" : money(line.sum)}</span>
            </li>
          ))}
        </ul>
        <p className="small">{cafe.priceNote} You pay at the end, when you ask for the bill.</p>
      </div>
      <div className="foot">
        <p className="total">
          <span>Subtotal</span>
          <strong>{money(cart.total)}</strong>
        </p>
        <p className="problem" role="alert">
          {problem ?? (cart.blocked ? "Remove what’s sold out, then place your order." : null)}
        </p>
        <button className="do" onClick={submit} disabled={placing || cart.blocked}>
          {placing ? "Sending to the kitchen" : problem ? "Try again" : "Place order"}
        </button>
      </div>
    </main>
  );
}
