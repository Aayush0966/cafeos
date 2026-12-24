import Link from "next/link";
import { useState } from "react";
import {
  MENU_PATH,
  ORDER,
  SALES,
  WAYS,
  clock,
  money,
  salesAt,
  type Way,
} from "./sample";
import { Dish } from "./sets";

type Props = {
  go: (chapter: number) => void;
  play: () => void;
  way: Way;
  setWay: (way: Way) => void;
  mine: string[];
  hour: number | null;
};

/** The words of each chapter, one laid over the other. tour.ts shows one at a time. */
export default function Chapters({ go, play, way, setWay, mine, hour }: Props) {
  return (
    <>
      <section className="scene" data-scene="0">
        <div className="words start above hello">
          <h1>Your café on the table. CafeOS behind it.</h1>
          <p className="intro">
            Guests order from a menu that feels like your place. The kitchen,
            the bills, the stock and the day’s sales all follow along.
          </p>
          <div className="acts">
            <Link className="go" href="/demo">
              Try demo
            </Link>
            <Link className="how" href="/book">
              Book setup
            </Link>
            <button className="how" onClick={play}>
              See how it works
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 4v15m-6-6 6 6 6-6" />
              </svg>
            </button>
          </div>
          <p className="scan wide-only">
            Scan the card to see the guest menu on your phone.
          </p>
        </div>
      </section>

      <section className="scene" data-scene="1">
        <div className="words start above">
          <h2>They order from the table.</h2>
          <p className="intro">
            Your name, your dishes, your prices. Nothing about it says software.
          </p>
          <p className="wide-only extra">
            Scan the code, turn the table to the dish you want, choose the milk
            and send it. No app to install and no account.
          </p>
          <Link className="under" href={MENU_PATH}>
            Look through the menu
          </Link>
        </div>
      </section>

      <section className="scene" data-scene="2">
        <div className="words end below">
          <h2>They watch it being made.</h2>
          <p className="intro">
            The plate on their screen starts as bare clay and takes on its glaze
            while the kitchen works, so nobody has to ask where their coffee is.
          </p>
          <ol className="stops">
            {[
              ["Placed", "07:42"],
              ["Seen", "07:43"],
              ["Being made", "07:44"],
              ["Ready", "07:49"],
            ].map(([name, time]) => (
              <li key={name}>
                <i />
                <b>{name}</b>
                <time>{time}</time>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="scene dark" data-scene="3">
        <div className="words start above board">
          <h2>Every ticket, the moment it’s placed.</h2>
          <p className="soft wide-only extra">
            Behind the counter it’s the same order, on one system. The bar sees
            the oat milk, the kitchen sees the momo, and both know it’s for
            Table 4.
          </p>
          <Kitchen />
        </div>
      </section>

      <section className="scene" data-scene="4">
        <div className="words end below pay">
          <h2>They pay for their own plates.</h2>
          <p className="wide-only extra">
            Tap the plates that are yours. Every payment lands on the same bill,
            in cash, by card or by QR.
          </p>
          <p className="tall-only">
            Tap the plates that are yours, then pay in cash, by card or by QR.
          </p>
          <div className="ways" role="group" aria-label="Split the bill">
            {WAYS.map((name) => (
              <button
                key={name}
                className="way"
                aria-pressed={way === name}
                onClick={() => setWay(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <Bill way={way} mine={mine} />
        </div>
      </section>

      <section className="scene stock" data-scene="5">
        <div className="parts">
          <p className="beans">
            <span>
              <b>18 g</b> beans
            </span>
          </p>
          <p className="foam before">Foam</p>
          <p className="milk">
            <span>
              <b>160 ml</b> oat milk
            </span>
          </p>
          <p className="espresso before">Espresso</p>
        </div>
        <div className="words end below">
          <h2>Inside every cup.</h2>
          <p className="intro">
            Each drink takes its ingredients off the shelf, so you see what’s
            left before the morning rush and can draft the supplier order.
          </p>
          <dl className="rows">
            <div>
              <dt>Gulmi house blend</dt>
              <dd>4.2 kg left, about 230 shots</dd>
            </div>
            <div>
              <dt>Oat milk</dt>
              <dd>2.1 L left, about 13 drinks</dd>
              <dd className="low">Time to reorder</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="scene dark" data-scene="6">
        <div className="words end below">
          <h2>The morning rush, in focus.</h2>
          <p className="soft wide-only extra">
            See which hours need another pair of hands, and how the day added
            up.
          </p>
          <div>
            {/* tour.ts counts this up as the day arrives, unless an hour is picked. */}
            <div className="sum takings" data-hour={hour ?? undefined}>
              {money(hour === null ? SALES : salesAt(hour))}
            </div>
            <p className="soft">
              {hour === null
                ? "sales today"
                : `${clock(hour)} to ${clock(hour + 1)}`}
            </p>
          </div>
          <dl className="rows">
            <div>
              <dt>Busiest hour</dt>
              <dd>8 to 9 am</dd>
            </div>
            <div>
              <dt>Drinks served</dt>
              <dd>214 today</dd>
            </div>
          </dl>
          <p className="soft wide-only extra">Figures are from a sample day.</p>
        </div>
      </section>

      <section className="scene" data-scene="7">
        <div className="words start below meet">
          <h2>Meet Kiln Coffee House</h2>
          <p className="intro">
            Our made-up café in Jhamsikhel.{" "}
            <span className="wide-only extra">
              Two friends by the window share an almond croissant while someone
              steams oat milk.{" "}
            </span>
            See one order the way three people do.
          </p>
          <div className="who">
            <Link href={MENU_PATH}>
              <span>Guest</span>Look through the menu
              <Chevron />
            </Link>
            <button onClick={() => go(3)}>
              <span>Barista</span>Check the kitchen ticket
              <Chevron />
            </button>
            <button onClick={() => go(6)}>
              <span>Owner</span>Review the day’s sales
              <Chevron />
            </button>
          </div>
        </div>
      </section>

      <section className="scene" data-scene="8">
        <div className="sit">
          <h2>Take a seat</h2>
          <p className="intro">
            Bring your menu, set out the table cards and take your first order.
          </p>
          <Link className="go" href="/book">
            Book setup
          </Link>
        </div>
      </section>
    </>
  );
}

const Chevron = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m9 5 7 7-7 7" />
  </svg>
);

const TICKET = [
  { id: "cappuccino", name: "Cappuccino", note: "Oat milk" },
  { id: "chicken-momo", name: "Chicken momo" },
  { id: "masala-chiya", name: "Masala chiya", note: "No sugar" },
  { id: "almond-croissant", name: "Almond croissant" },
];
const STAGES = [
  { stage: "Being made", next: "Mark ready" },
  { stage: "Ready to serve", next: "Mark served" },
  { stage: "Served", next: "Start again" },
];

function Kitchen() {
  const [at, setAt] = useState(0);
  return (
    <div className="screen">
      <div className="wide-only other">
        <h3>New</h3>
        <Ticket
          table={7}
          waited="00:12"
          items={[{ id: "avocado-toast", name: "Avocado toast" }]}
        />
      </div>
      <div>
        <h3 aria-live="polite">{STAGES[at].stage}</h3>
        <Ticket table={4} waited="01:20" items={TICKET} />
        <button
          className="next"
          onClick={() => setAt((at + 1) % STAGES.length)}
        >
          {STAGES[at].next}
        </button>
      </div>
      <div className="wide-only other">
        <h3>Ready</h3>
        <Ticket
          table={2}
          waited="03:04"
          items={[{ id: "iced-latte", name: "2 iced lattes" }]}
        />
      </div>
    </div>
  );
}

function Ticket({
  table,
  waited,
  items,
}: {
  table: number;
  waited: string;
  items: { id: string; name: string; note?: string }[];
}) {
  return (
    <>
      <div className="ticket">
        <b>Table {table}</b>
        <time className="soft">{waited}</time>
      </div>
      <ul className="items">
        {items.map(({ id, name, note }) => (
          <li key={id}>
            <Dish name={id} sizes="64px" />
            <span>
              {name}
              {note && <small>{note}</small>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Bill({ way, mine }: { way: Way; mine: string[] }) {
  const sum = (plates: typeof ORDER) => plates.reduce((n, p) => n + p.cost, 0);
  const all = sum(ORDER),
    yours = ORDER.filter((plate) => mine.includes(plate.id)),
    own = sum(yours);
  const names = new Intl.ListFormat("en-GB").format(yours.map((p) => p.name));
  const [amount, note] =
    way === "One bill"
      ? [all, "For everything on the table."]
      : way === "Evenly"
        ? [all / 2, "Each, for two people."]
        : !own
          ? [0, "Tap a plate to add it."]
          : [
              own,
              `For the ${names}. ${
                own < all
                  ? `${money(all - own)} is left for the rest of the table.`
                  : "That’s everything on the table."
              }`,
            ];
  return (
    <div className="bill" aria-live="polite">
      <div className="sum">{money(amount)}</div>
      <p>{note}</p>
    </div>
  );
}
