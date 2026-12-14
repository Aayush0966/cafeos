import { useEffect, useRef } from "react";
import { features, chapters, receipt, money, type Order } from "./demo";

type Props = {
  name: string;
  open: (name: string) => void;
  go: (chapter: number) => void;
  order: Order;
  update: (patch: Partial<Order>) => void;
  reset: () => void;
};

const roles = [
  "Guests",
  "Kitchen staff",
  "Cashiers",
  "Stock managers",
  "Owners",
];

export default function Panel({ name, open, go, order, update, reset }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const { milk, sales } = receipt(order);
  const close = () => open("");
  const manager = () => open("Manager");
  const title =
    name === "Customers" || name === "Manager"
      ? "Kiln Coffee House"
      : name === "Resources"
        ? "How to explore"
        : name === "Get Started"
          ? "Try CafeOS"
          : name;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="panel-title"
      onCancel={close}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } =
          event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < left ||
          event.clientX > right ||
          event.clientY < top ||
          event.clientY > bottom
        )
          close();
      }}
    >
      <button className="exit" aria-label="Close" onClick={close}>
        ×
      </button>
      <div className="label">CafeOS</div>
      <h2 id="panel-title">{title}</h2>
      {(name === "Product" || name === "Solutions") && (
        <>
          <p>
            {name === "Product"
              ? "Explore one order from the table to closing time."
              : "Choose a view for your team."}
          </p>
          {features.map((feature, i) => (
            <button className="choice" key={feature} onClick={() => go(i + 1)}>
              {name === "Product"
                ? feature
                : roles[i] + " · " + chapters[i + 1]}{" "}
              →
            </button>
          ))}
        </>
      )}
      {name === "Pricing" && (
        <>
          <p>
            CafeOS is in the concept stage. Plans and pricing have not been
            announced. You can try the sample café without a subscription.
          </p>
          <button className="pill" onClick={() => go(1)}>
            Explore Table 04 →
          </button>
        </>
      )}
      {name === "Customers" && (
        <>
          <p>
            A fictional café in Jhamsikhel, Nepal. Follow a cappuccino through
            one morning, then review the day from the owner’s desk.
          </p>
          <button className="choice" onClick={() => go(1)}>
            Follow the order →
          </button>
        </>
      )}
      {name === "Resources" && (
        <p>
          Scroll either way or jump to a section. Change the milk and pastry on
          Table 04 to see the ticket, bill and report update. All prices are in
          Nepalese rupees.
        </p>
      )}
      {name === "Get Started" && (
        <>
          <p>
            Explore the sample café as a guest or manager. This product preview
            uses sample data and does not create an account or process payments.
          </p>
          <button className="pill" onClick={() => go(1)}>
            Order at Table 04 →
          </button>
        </>
      )}
      {["Customers", "Resources", "Get Started"].includes(name) && (
        <button className="choice" onClick={manager}>
          Open manager view →
        </button>
      )}
      {name === "Resources" && (
        <button className="choice" onClick={reset}>
          Reset sample order →
        </button>
      )}
      {name === "Manager" && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            update({
              soldOut: form.get("pastry") === "sold",
              service: String(form.get("service")),
            });
            close();
          }}
        >
          <p>Manager view · Jhamsikhel</p>
          <div className="splitline">
            <b>Today’s sales</b>
            <strong>{money(sales)}</strong>
          </div>
          <label>
            Menu availability
            <select
              name="pastry"
              defaultValue={order.soldOut ? "sold" : "available"}
            >
              <option value="available">Almond croissant · Available</option>
              <option value="sold">Almond croissant · Sold out</option>
            </select>
          </label>
          <label>
            Table 04 · Current service
            <select name="service" defaultValue={order.service}>
              <option>Open</option>
              <option>Reserved</option>
              <option>Cleaning</option>
            </select>
          </label>
          <small>
            Sample changes apply to this visit only. Existing tickets stay open.
          </small>
          <button className="pill">Save changes →</button>
        </form>
      )}
      {name === "Supplier draft" && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const quantity = Number(
              new FormData(event.currentTarget).get("quantity"),
            );
            update({ drafts: { ...order.drafts, [milk]: quantity } });
            close();
          }}
        >
          <p>Kiln Coffee House · {milk} · 2.1 L remaining</p>
          <label>
            Quantity in litres
            <input
              type="number"
              name="quantity"
              defaultValue={order.drafts[milk] ?? 12}
              required
              min="1"
              max="150"
            />
          </label>
          <button className="pill">Save draft →</button>
        </form>
      )}
    </dialog>
  );
}
