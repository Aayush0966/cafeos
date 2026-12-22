"use client";

import Link from "next/link";
import { MAX_QUANTITY, money } from "@/lib/menu";
import { Icon, Stepper, Total } from "./parts";
import { useTable } from "./provider";

/** The unsent order, on paper. Beside the menu on a laptop, its own page on a phone. */
export function Docket({ heading: Heading = "h1" }: { heading?: "h1" | "h2" }) {
  const { cafe, cart, changeLine } = useTable();
  return (
    <section className="paper" aria-labelledby="docket">
      <Heading id="docket">Your order</Heading>
      <p className="paper-sub">
        Table {cafe.table}, {cafe.name}
      </p>
      {cart.lines.map((line) => (
        <div className="line" key={`${line.itemId}-${line.index}`}>
          <div className="line-top">
            <span>{line.name}</span>
            <span>{line.sum === null ? "Sold out" : money(line.sum)}</span>
          </div>
          <div className="line-more">
            <span>{line.detail}</span>
            {line.sum === null ? (
              <button className="take-off" onClick={() => changeLine(line.index, 0)}>
                Take it off
              </button>
            ) : (
              <Stepper
                value={line.quantity}
                min={0}
                max={MAX_QUANTITY}
                what={line.name}
                onChange={(quantity) => changeLine(line.index, quantity)}
              />
            )}
          </div>
        </div>
      ))}
      {!cart.count && <p className="line">Nothing here yet. Add something from the menu.</p>}
      <Total label="Total" amount={cart.total} />
      {cafe.priceNote && <p className="paper-note">{cafe.priceNote}</p>}
    </section>
  );
}

export function PlaceOrder() {
  const { cart, place, placing, problem } = useTable();
  const message =
    problem ?? (cart.blocked ? "Take off what’s sold out, then place your order." : null);
  return (
    <>
      <p className="problem" role="alert">
        {message}
      </p>
      <button
        className="action"
        onClick={place}
        disabled={placing || !cart.count || cart.blocked}
      >
        {placing ? "Sending to the kitchen" : "Place order"}
      </button>
    </>
  );
}

export function BackTo({ href, children }: { href: string; children: string }) {
  return (
    <Link className="back" href={href} scroll={false}>
      <Icon name="back" />
      {children}
    </Link>
  );
}
