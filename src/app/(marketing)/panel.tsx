import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { DEMO } from "./chapters";

export const LINKS = [
  "Product",
  "Solutions",
  "Pricing",
  "Customers",
  "Resources",
];

type Row = { name: string; more?: string } & (
  | { chapter: number }
  | { panel: string }
);
const VIEWS: [feature: string, team: string, chapter: number][] = [
  ["Order from the table", "Guests", 1],
  ["Kitchen display", "Kitchen", 3],
  ["Bills and payments", "Cashiers", 4],
  ["Inventory", "Stock", 5],
  ["Analytics", "Owners", 6],
];
const PANELS: Record<string, { text?: string; rows?: Row[]; demo?: boolean }> =
  {
    Product: {
      text: "Follow one order from the table to closing time.",
      rows: VIEWS.map(([name, , chapter]) => ({ name, chapter })),
    },
    Solutions: {
      text: "Pick the view for your part of the café.",
      rows: VIEWS.map(([more, name, chapter]) => ({ name, more, chapter })),
    },
    Pricing: {
      text: "CafeOS is still taking shape, so there are no plans or prices yet. You can try the demo café without signing up.",
      demo: true,
    },
    Customers: {
      text: "Kiln Coffee House is a made-up café in Jhamsikhel, Nepal. Follow a cappuccino through one morning there.",
      rows: [
        { name: "Meet the café", chapter: 7 },
        { name: "Review the day’s sales", chapter: 6 },
      ],
      demo: true,
    },
    Resources: {
      text: "Tap the plates to split the bill, move a ticket along in the kitchen, or sit at Table 4 and order. All prices are in Nepalese rupees.",
      rows: [
        { name: "Split a bill", chapter: 4 },
        { name: "Move a ticket", chapter: 3 },
      ],
      demo: true,
    },
    "Get started": {
      text: "Try the demo café as a guest. It uses sample data, so there’s no account to make and nothing to pay.",
      demo: true,
    },
    Menu: { rows: LINKS.map((name) => ({ name, panel: name })), demo: true },
  };

type Props = {
  name: string;
  open: (name: string) => void;
  go: (chapter: number) => void;
};

/** The round panel behind the links at the top of the page. */
export default function Panel({ name, open, go }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Before the panel leaves the page, so that closing it hands focus back.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // The story behind stays where it is while the panel is open.
    const hold = (event: WheelEvent | TouchEvent) => {
      const zooming =
        event.ctrlKey || ("touches" in event && event.touches.length > 1);
      if (!zooming) event.preventDefault();
    };
    element.addEventListener("wheel", hold, { passive: false });
    element.addEventListener("touchmove", hold, { passive: false });
    return () => {
      element.removeEventListener("wheel", hold);
      element.removeEventListener("touchmove", hold);
      element.close();
    };
  }, []);
  const { text, rows, demo } = PANELS[name];
  const close = () => open("");
  return (
    <dialog
      ref={dialog}
      aria-labelledby="panel-title"
      onCancel={close}
      onClick={(event) => {
        // Anywhere outside the round closes it.
        if (!(event.target as Element).closest(".disc, .say")) close();
      }}
    >
      <div className="fit">
        <div className="landing-stage">
          <div className="disc" />
          <div className="say">
            <button className="shut" aria-label="Close" onClick={close}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 5l14 14M19 5 5 19" />
              </svg>
            </button>
            <h2 id="panel-title">{name}</h2>
            {text && <p className="intro soft">{text}</p>}
            {rows && (
              <div className="links">
                {rows.map((row) => (
                  <button
                    key={row.name}
                    onClick={() =>
                      "panel" in row ? open(row.panel) : go(row.chapter)
                    }
                  >
                    {row.name}
                    {row.more && <small>{row.more}</small>}
                  </button>
                ))}
              </div>
            )}
            {demo && (
              <Link className="next" href={DEMO}>
                Explore demo
              </Link>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
