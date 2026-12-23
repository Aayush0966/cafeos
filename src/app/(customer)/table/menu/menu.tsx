"use client";

import Link from "next/link";
import {
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { money } from "@/lib/menu";
import { isMoving } from "@/lib/progress";
import { ORDER_LINK } from "@/lib/visit";
import { Face, Icon, Marks, Offline } from "../parts";
import { useTable, type Dish } from "../provider";
import { cornerTop, isCalm, isCompact } from "../table";
import { Sheet } from "./sheet";

const NO_FILTER = { veg: false, spicy: false };

export function Menu() {
  const { cafe, dishes, chosen, choose, seat, sheet, openDish } = useTable();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(NO_FILTER);
  const list = useRef<HTMLDivElement>(null);
  const [section, jump] = useSection(list);
  const words = useDeferredValue(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = dishes.filter(
    (dish) =>
      (!filter.veg || dish.isVeg) && (!filter.spicy || dish.isSpicy) && matches(dish, words),
  );
  const isNarrowed = !!query || filter.veg || filter.spicy;
  const sections = cafe.categories
    .map(({ id, name, items }) => ({
      id,
      name,
      items: found.filter((dish) => items.some((item) => item.id === dish.id)),
    }))
    .filter(({ items }) => items.length);

  // Beside the table, the arrow keys go round it.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    const typing = event.target instanceof HTMLInputElement;
    if (!step || !dishes.length || typing || sheet || isCompact()) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const next = dishes[(chosen + step + dishes.length) % dishes.length];
    choose(next.id);
    list.current?.querySelector<HTMLElement>(`[data-dish="${next.id}"]`)?.focus();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  return (
    <>
      <Sign />
      <main className="panel menu">
        <h1 className="hidden">Menu</h1>
        <div className="menu-top">
          <search className="search">
            <div className="find">
              <Icon name="search" />
              <input
                className="field"
                type="search"
                aria-label="Search the menu"
                placeholder="Search"
                enterKeyHint="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>
                  <Icon name="close" />
                </button>
              )}
            </div>
            <button
              className="pill"
              aria-pressed={filter.veg}
              onClick={() => setFilter({ ...filter, veg: !filter.veg })}
            >
              <Icon name="leaf" />
              Veg
            </button>
            <button
              className="pill"
              aria-pressed={filter.spicy}
              onClick={() => setFilter({ ...filter, spicy: !filter.spicy })}
            >
              <Icon name="chilli" />
              Spicy
            </button>
          </search>
          <nav className="tabs" aria-label="Menu sections">
            {sections.map(({ id, name, items }, i) => (
              <button
                key={id}
                aria-current={
                  section === id || (!i && !sections.some((other) => other.id === section))
                }
                onClick={() => {
                  choose(items[0].id);
                  jump(id);
                }}
              >
                {name}
              </button>
            ))}
          </nav>
          <Offline />
        </div>
        <div className="list" ref={list}>
          {sections.map(({ id, name, items }) => (
            <section key={id} data-section={id} aria-labelledby={`section-${id}`}>
              <h2 id={`section-${id}`}>{name}</h2>
              <ul>
                {items.map((dish) => (
                  <Row
                    key={dish.id}
                    dish={dish}
                    isFront={dish.id === dishes[chosen]?.id}
                    onPick={() => openDish(dish.id)}
                  />
                ))}
              </ul>
            </section>
          ))}
          <div className="nothing" role="status">
            {!dishes.length ? (
              <p>There’s nothing on the menu yet. Ask at the counter.</p>
            ) : (
              !found.length && (
                <>
                  <p>{nothing(query, filter)}</p>
                  <button
                    className="pill"
                    onClick={() => {
                      setQuery("");
                      setFilter(NO_FILTER);
                    }}
                  >
                    Show the whole menu
                  </button>
                </>
              )
            )}
          </div>
          {isNarrowed && found.length > 0 && (
            <p className="hidden" role="status">
              {found.length === 1 ? "1 dish" : `${found.length} dishes`}
            </p>
          )}
          <p className="fine">
            Veg means no meat, fish or egg. If you have an allergy, tell us before you order.{" "}
            <Link href="/privacy">What we keep about you</Link>
          </p>
        </div>
        {(seat === "reading" || seat === "over") && (
          <p className="foot scan-to-order">
            {seat === "over"
              ? "Your bill is settled. To order again, scan the code on your table."
              : "Sitting in the café? Scan the code on your table to order."}
          </p>
        )}
        <Tray />
      </main>
      {sheet && <Sheet key={sheet.id} dish={sheet} />}
    </>
  );
}

function matches(dish: Dish, words: string[]) {
  const text = [
    dish.section,
    dish.name,
    dish.description,
    ...dish.groups.flatMap((group) => group.options.map((option) => option.name)),
  ]
    .join(" ")
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

function nothing(query: string, { veg, spicy }: typeof NO_FILTER) {
  const kind = [spicy && "spicy", veg && "vegetarian"].filter(Boolean).join(" ");
  const what = kind ? `Nothing ${kind}` : "Nothing";
  return query.trim()
    ? `${what} on the menu matches “${query.trim()}”.`
    : `${what} on the menu right now.`;
}

/**
 * The section being read, and a way to go to another. Beside the table the list
 * scrolls by itself; on a phone the whole page does, under the search and tabs.
 */
function useSection(list: React.RefObject<HTMLDivElement | null>) {
  const [section, setSection] = useState<string | null>(null);
  const sections = () => [...(list.current?.querySelectorAll<HTMLElement>("[data-section]") ?? [])];
  /** How far down a section starts, below whatever covers the top of the list. */
  const topOf = (element: HTMLElement) => {
    const bar = list.current?.parentElement?.querySelector(".menu-top");
    const edge = isCompact()
      ? (bar?.getBoundingClientRect().height ?? 0)
      : (list.current?.getBoundingClientRect().top ?? 0);
    return element.getBoundingClientRect().top - edge;
  };
  const read = useEffectEvent(() => {
    // The last sections may be too short to ever reach the top.
    const scroller = isCompact() ? document.documentElement : list.current!;
    const left = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
    const isEnd = scroller.scrollTop > 0 && left < 2;
    const now = isEnd ? sections().at(-1) : sections().findLast((element) => topOf(element) < 48);
    const id = now?.dataset.section ?? null;
    if (id === section) return;
    setSection(id);
    // Bring its tab into view, without moving the page.
    const tabs = list.current?.parentElement?.querySelector<HTMLElement>(".tabs");
    const tab = tabs?.children[now ? sections().indexOf(now) : 0] as HTMLElement | undefined;
    if (tabs && tab)
      tabs.scrollTo({ left: tab.offsetLeft - (tabs.clientWidth - tab.clientWidth) / 2 });
  });
  useEffect(() => {
    const element = list.current;
    const listen = () => read();
    listen();
    window.addEventListener("scroll", listen, { passive: true });
    element?.addEventListener("scroll", listen, { passive: true });
    return () => {
      window.removeEventListener("scroll", listen);
      element?.removeEventListener("scroll", listen);
    };
  }, [list]);

  function jump(id: string) {
    const to = sections().find((element) => element.dataset.section === id);
    if (!to) return;
    (isCompact() ? window : list.current!).scrollBy({
      top: topOf(to),
      behavior: isCalm() ? "auto" : "smooth",
    });
  }
  return [section, jump] as const;
}

/** Whose table this is, written on the stone, and the way back to a live order. */
function Sign() {
  const { cafe, table, base, cart, visit } = useTable();
  const latest = visit?.orders[0];
  return (
    <header className="sign" style={{ "--top": cornerTop(cart.count) } as CSSProperties}>
      {table ? (
        <>
          <p className="sign-cafe">{cafe.name}</p>
          <p className="sign-table">Table {table.number}</p>
        </>
      ) : (
        <p className="sign-table sign-name">{cafe.name}</p>
      )}
      {latest ? (
        <Link href={`${base}/orders/${latest.id}`}>
          {ORDER_LINK[visit.settled ? "SERVED" : latest.status]}
        </Link>
      ) : table ? (
        !cart.count && <p className="sign-hint">What you add lands here.</p>
      ) : (
        <Link href="/">About CafeOS</Link>
      )}
    </header>
  );
}

/** What always stays under the thumb: the order being put together, or the last one sent. */
function Tray() {
  const { base, cart, seat, visit } = useTable();
  const latest = visit?.orders[0];
  if (seat === "over" || seat === "reading") return null;
  if (cart.count)
    return (
      <div className="foot tray">
        <Link className="do do-plain" href={`${base}/order`}>
          <span className="tray-count" aria-hidden="true" key={cart.count}>
            {cart.count}
          </span>
          <span className="tray-name">Your order</span>
          <span>{money(cart.total)}</span>
          <span className="hidden">
            {cart.count === 1 ? "1 thing in it" : `${cart.count} things in it`}
          </span>
        </Link>
      </div>
    );
  if (!latest || !isMoving(latest.status)) return null;
  return (
    <div className="foot tray">
      <Link className="do do-line tray-live" href={`${base}/orders/${latest.id}`}>
        <span>{ORDER_LINK[latest.status]}</span>
        {latest.due && latest.due.minutes > 0 && <span>{latest.due.minutes} min</span>}
      </Link>
    </div>
  );
}

/** One dish in the list. Its picture, words and price are always in the same place. */
function Row({ dish, isFront, onPick }: { dish: Dish; isFront: boolean; onPick: () => void }) {
  return (
    <li>
      <button
        className="row"
        data-dish={dish.id}
        data-front={isFront}
        data-out={!dish.isAvailable}
        aria-haspopup="dialog"
        onClick={onPick}
      >
        <span className="thumb">
          <Face name="" image={dish.image} sizes="72px" />
        </span>
        <span className="row-words">
          <span className="row-name">
            {dish.name} <Marks isVeg={dish.isVeg} isSpicy={dish.isSpicy} short />
          </span>
          {dish.description && <span className="row-more">{dish.description}</span>}
        </span>
        <span className="row-price">{dish.isAvailable ? money(dish.price) : "Sold out"}</span>
      </button>
    </li>
  );
}
