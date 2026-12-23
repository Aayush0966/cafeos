"use client";

import Link from "next/link";
import { MAX_QUANTITY, money } from "@/lib/menu";
import { Here } from "../here";
import { BackTo, Icon, Stepper } from "../parts";
import { useTable } from "../provider";

export function Order() {
  const { base, cafe, cart, changeLine, lift, place, placing, problem, proving, setProving } =
    useTable();
  if (!cart.count)
    return (
      <main className="panel">
        <BackTo href={`${base}/menu`}>Back to the menu</BackTo>
        <div className="notice">
          <h1>Your table is empty</h1>
          <p className="lead">Add something from the menu and it lands here.</p>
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
            place();
          }}
        />
      </main>
    );
  return (
    <main className="panel">
      <BackTo href={`${base}/menu`}>Back to the menu</BackTo>
      <h1 className="title">Your order</h1>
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
            {line.sum === null ? (
              <button className="pill" onClick={() => changeLine(line.index, 0)}>
                Take it off
              </button>
            ) : (
              <Stepper
                value={line.quantity}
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
      <p className="small">
        {cafe.priceNote} You pay at the end, when you ask for the bill.
      </p>
      <div className="foot">
        <p className="total">
          <span>Total</span>
          <strong>{money(cart.total)}</strong>
        </p>
        <p className="problem" role="alert">
          {problem ?? (cart.blocked ? "Take off what’s sold out, then place your order." : null)}
        </p>
        <button className="do" onClick={place} disabled={placing || cart.blocked}>
          {placing ? "Sending to the kitchen" : "Place order"}
        </button>
      </div>
    </main>
  );
}
