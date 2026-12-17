import Image from "next/image";
import { chapters, hourlySales, money, receipt, type Order } from "./demo";

type Props = {
  order: Order;
  update: (patch: Partial<Order>) => void;
  go: (chapter: number) => void;
  open: (name: string) => void;
  stage: { status: number; paid: boolean };
};
export default function Scenes({ order, update, go, open, stage }: Props) {
  const { oat, pastry, split } = order;
  const { milk, amount, total, sales } = receipt(order);
  const status = Math.max(order.progress, stage.status);
  const ticket = ["Preparing", "Ready", "Served"][status];
  const paid = order.cash ?? [stage.paid, stage.paid];
  const left = (paid[0] ? 0 : amount) + (!pastry || paid[1] ? 0 : 310);
  function changeOrder(patch: Partial<Order>) {
    update({ ...patch, cash: null, progress: 0 });
  }
  return (
    <>
      <div className="dusk" aria-hidden="true">
        <canvas className="rain" />
      </div>
      <div className="stage-bg" aria-hidden="true"></div>
      <div className="world" aria-hidden="true"></div>
      <div className="stage">
        <svg className="route" aria-hidden="true" preserveAspectRatio="none">
          <path id="send" pathLength="1" />
          <path id="branch" pathLength="1" />
          <path id="branch2" pathLength="1" />
        </svg>
        <section className="scene scan">
          <div className="headline">
            <div className="label">01　 /　 QR ordering</div>
            <h2>
              Guests order
              <br /> <em>from the table.</em>
            </h2>
            <p>
              Scan the table code, choose a drink and send it straight to the
              bar. Guests can order without an account.
            </p>
          </div>
          <div className="qr">
            <Image
              unoptimized
              alt="Sample table identification code"
              src="/landing/qr.svg"
              width={117}
              height={117}
            />
            Table 04
          </div>
          <div className="device">
            <div className="notch"></div>
            <div className="splitline">
              <b>Kiln Coffee House</b>
              <small>Table 04</small>
            </div>
            <div className="dish">
              <Image
                unoptimized
                src="/landing/cappuccino.webp"
                width={414}
                height={416}
                alt="Cappuccino with a heart in the foam"
              />
              <div>
                Cappuccino <small>Double espresso · 180 ml</small>
              </div>
            </div>
            <div className="splitline">
              <b>Choose your milk</b>
              <small>Required</small>
            </div>
            <div className="switch milks">
              <button
                aria-pressed={!oat}
                onClick={() => changeOrder({ oat: false })}
              >
                Whole milk
              </button>
              <button
                aria-pressed={oat}
                onClick={() => changeOrder({ oat: true })}
              >
                Oat + Rs 60
              </button>
            </div>
            <div className="pastry">
              <Image
                unoptimized
                src="/landing/croissant.webp"
                width={414}
                height={416}
                alt=""
              />
              <div>
                Almond croissant
                <small>
                  {order.soldOut ? "Sold out for new orders" : "Rs 310"}
                </small>
              </div>
              <button
                aria-pressed={pastry}
                aria-label="Include almond croissant"
                disabled={order.soldOut && !pastry}
                onClick={() => changeOrder({ pastry: !pastry, split: !pastry })}
              >
                {pastry ? "✓" : order.soldOut ? "–" : "+"}
              </button>
            </div>
            <button
              id="place"
              onClick={() => {
                changeOrder({});
                go(2);
              }}
              className="solid"
            >
              Place order <span>{money(total)}</span>
            </button>
          </div>
        </section>
        <section className="scene kitchen">
          <div className="headline">
            <div className="label">02　 /　 Kitchen display</div>
            <h2>
              Every ticket,{" "}
              <em>
                the moment
                <br /> it’s placed.
              </em>
            </h2>
            <p>
              The bar sees the milk choice. The kitchen sees the pastry. Both
              know which table to serve.
            </p>
          </div>
          <div className="board surface">
            <div className="splitline">
              <strong>Kitchen display</strong>
              <small>All stations　 /　 07:44</small>
            </div>
            <div className="tickets">
              <div>
                <small>New</small>
                <article>
                  <b>Table 07</b>
                  <small>00:12</small>1 × Avocado toast
                </article>
              </div>
              <div className={status ? "active complete" : "active"}>
                <small>{ticket}</small>
                <article>
                  <b>Table 04</b>
                  <small id="timer">01:20</small>1 × Cappuccino
                  <mark>{milk}</mark>
                  {pastry && <span>1 × Croissant</span>}
                </article>
              </div>
              <div>
                <small>Ready</small>
                <article>
                  <b>Table 02</b>
                  <small>03:04</small>2 × Iced latte
                </article>
              </div>
            </div>
            <div className="splitline">
              <small id="ticketStatus">Table 04 · {ticket}</small>
              <button
                className="solid"
                onClick={() =>
                  status === 2 ? go(3) : update({ progress: status + 1 })
                }
              >
                {["Mark ready", "Mark served", "View bill"][status]} →
              </button>
            </div>
          </div>
        </section>
        <section className="scene pay">
          <div className="headline">
            <div className="label">03　 /　 Point of sale</div>
            <h2>
              Split by item. <br />
              <em>Settled as one.</em>
            </h2>
            <p>
              One table, two guests. Record each payment against the same bill.
            </p>
          </div>
          <div className="paper">
            <div className="splitline">
              <strong>Kiln Coffee House</strong>
              <small>№ 004</small>
            </div>
            <div className="splitline">
              <small>Table 04 · {status === 2 ? "Served" : "Open"}</small>
              <small>Jhamsikhel</small>
            </div>
            <div className="switch modes">
              <button
                aria-pressed={!split}
                onClick={() => update({ split: false, cash: paid })}
              >
                Whole bill
              </button>
              <button
                aria-pressed={split}
                disabled={!pastry}
                onClick={() => update({ split: true, cash: paid })}
              >
                By item
              </button>
            </div>
            <div className={split ? "guests" : "guests unsplit"}>
              {["Cappuccino", "Croissant"]
                .slice(0, pastry ? 2 : 1)
                .map((name, index) => (
                  <button
                    key={name}
                    className="guest"
                    disabled={!split}
                    aria-pressed={paid[index]}
                    onClick={() =>
                      update({
                        cash: paid.map((value, i) =>
                          i === index ? !value : value,
                        ),
                      })
                    }
                  >
                    <small>Guest 0{index + 1}</small>
                    <b>{name}</b>
                    <span>{index ? "Almond" : milk}</span>
                    <strong>{money(index ? 310 : amount)}</strong>
                    <i>{paid[index] ? "✓ Paid" : "Record cash"}</i>
                  </button>
                ))}
            </div>
            <div className="splitline total">
              <b>Total</b>
              <strong>{money(total)}</strong>
            </div>
            <button
              className="solid"
              id="settle"
              onClick={() => update({ cash: [!!left, !!left] })}
            >
              {left
                ? "Record cash · " + money(left)
                : "✓ Paid in full　·　Undo"}
            </button>
            <small className="caption">
              Sample bill · Split payments preview
            </small>
          </div>
        </section>
        <section className="scene stock">
          <div className="headline">
            <div className="label">04　 /　 Inventory</div>
            <h2>
              Inside <em>every cup.</em>
            </h2>
            <p>
              A recipe connects each drink to the stockroom. See what’s left
              before the morning rush.
            </p>
          </div>
          <div className="leaders" aria-hidden="true">
            <span>18 g beans</span>
            <span>Microfoam</span>
            <span>{milk}</span>
            <span>Espresso</span>
          </div>
          <div className="surface shelf">
            <div className="splitline">
              <strong>Stock levels</strong>
              <small>After Table 04 · 08:12</small>
            </div>
            <div className="ingredient">
              <div className="splitline">
                <b>Gulmi house blend</b>
                <span>−18 g</span>
              </div>
              <div className="meter">
                <i></i>
              </div>
              <small>4.2 kg left · about 230 shots</small>
            </div>
            <div className="ingredient">
              <div className="splitline">
                <b>{milk}</b>
                <span>−160 ml</span>
              </div>
              <div className="meter low">
                <i></i>
              </div>
              <div className="splitline">
                <small>2.1 L left · about 13 drinks</small>
                <small className="amber">Reorder suggested</small>
              </div>
            </div>
            <button className="ghost" onClick={() => open("Supplier draft")}>
              {order.drafts[milk]
                ? `Draft saved · ${order.drafts[milk]} L · Edit`
                : "Draft supplier order →"}
            </button>
          </div>
        </section>
        <section className="scene report">
          <div className="dial" aria-hidden="true">
            <svg viewBox="-205 -205 410 410">
              {hourlySales.map((_, i) => (
                <line
                  key={i}
                  transform={`rotate(${i * 15})`}
                  y1="-135"
                  y2="-141"
                  style={
                    i === 8
                      ? {
                          stroke: "#fff0ce",
                          filter: "drop-shadow(0 0 5px #ffaf58)",
                        }
                      : undefined
                  }
                />
              ))}
            </svg>
            <span>00</span>
            <span>06</span>
            <span>12</span>
            <span>18</span>
          </div>
          <div className="headline">
            <div className="label">05　 /　 Analytics</div>
            <h2>
              The morning rush, <br />
              <em>in focus.</em>
            </h2>
            <p>
              See which hours need another pair of hands and how the day added
              up.
            </p>
          </div>
          <div className="surface summary">
            <div className="splitline">
              <strong>Daily overview</strong>
              <small>Kiln · sample day</small>
            </div>
            <div className="stats">
              <div>
                <small>Sales</small>
                <b id="sales" data-total={sales}>
                  {money(sales)}
                </b>
              </div>
              <div>
                <small>Drinks served</small>
                <b id="drinks">214</b>
              </div>
              <div>
                <small>Peak time</small>
                <b>
                  8:40 <i>AM</i>
                </b>
              </div>
            </div>
            <div className="bars">
              {hourlySales.slice(6, 22).map((_, i) => (
                <i key={i} />
              ))}
            </div>
            <div className="splitline">
              <small>6 am</small>
              <small>12 pm</small>
              <small>6 pm</small>
              <small>10 pm</small>
            </div>
            <button className="ghost" onClick={() => open("Manager")}>
              Open manager view →
            </button>
          </div>
        </section>
      </div>
      <div className="end">
        <svg className="signature" viewBox="0 0 32 28" aria-hidden="true">
          <path
            pathLength="1"
            d="M2 16q5 4 8-6t9-3q3 6 8 2M5 21q6 4 9-3t6 0q3 8 7-1l3-5"
          />
        </svg>
        <h2>
          Closing time
          <br />
          <em>at Kiln.</em>
        </h2>
        <p>
          214 drinks served <span>·</span> <b>{money(sales)}</b> in sales
        </p>
        <div className="actions">
          <a
            className="pill"
            href="#kiln"
            onClick={(event) => {
              event.preventDefault();
              const cafe = document.getElementById("kiln")!;
              cafe.focus({ preventScroll: true });
              cafe.scrollIntoView({
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              });
            }}
          >
            Meet the café{" "}
            <svg aria-hidden="true">
              <use href="#arrow" />
            </svg>
          </a>
        </div>
      </div>
      <div className="controls">
        <div className="clock">
          <time>07:42</time>
          <span>Table 04</span>
        </div>
        <div className="chapters">
          {chapters.map((name, i) => (
            <button
              key={name}
              title={name}
              aria-label={name}
              onClick={() => go(i)}
            />
          ))}
        </div>
      </div>
      <progress max="1" value="0" aria-label="Scroll progress"></progress>
    </>
  );
}
