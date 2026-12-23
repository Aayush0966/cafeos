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
import {
  defaultOptions,
  MAX_NOTE,
  money,
  priceItem,
  type Option,
  type OptionGroup,
} from "@/lib/menu";
import { ORDER_LINK } from "@/lib/visit";
import { Face, Icon } from "../parts";
import { useTable, type Dish } from "../provider";
import { cornerTop, isCalm, isCompact } from "../table";

export function Menu() {
  const { cafe, base, dishes, chosen, choose, cart, seat } = useTable();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const open = dishes[chosen];
  const words = useDeferredValue(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? dishes.filter((dish) => matches(dish, words)) : dishes;

  function pick(dish: Dish) {
    choose(dish.id);
    setSearching(false);
    setQuery("");
  }

  // Beside the table, the list follows the dish in front of you. On a phone the
  // open dish is right under the table, so the page goes back up to it.
  const follow = useEffectEvent((first: boolean) => {
    const row = list.current?.querySelector<HTMLElement>("[data-open=true]");
    if (!row || !list.current) return;
    const behavior = first || isCalm() ? "auto" : "smooth";
    if (!isCompact()) list.current.scrollTo({ top: row.offsetTop, behavior });
    else if (!first) window.scrollTo({ top: 0, behavior });
  });
  const started = useRef(false);
  useEffect(() => {
    follow(!started.current);
    started.current = true;
  }, [open?.id]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    const typing = event.target instanceof HTMLInputElement;
    if (!step || !dishes.length || typing || isCompact()) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    pick(dishes[(chosen + step + dishes.length) % dishes.length]);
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
          <nav className="tabs" aria-label="Menu sections">
            {cafe.categories.map(({ id, name, items }) => (
              <button
                key={id}
                aria-current={open?.section === name}
                onClick={(event) => {
                  pick({ ...items[0], section: name });
                  event.currentTarget.scrollIntoView({ inline: "center", block: "nearest" });
                }}
              >
                {name}
              </button>
            ))}
          </nav>
          <button
            className="find"
            aria-label={searching ? "Close search" : "Search the menu"}
            aria-expanded={searching}
            onClick={() => {
              setSearching(!searching);
              setQuery("");
            }}
          >
            <Icon name={searching ? "close" : "search"} />
          </button>
        </div>
        {searching && (
          <input
            className="field"
            type="search"
            aria-label="Search the menu"
            placeholder="Try oat, chiya or eggs"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        )}
        <div className="list" ref={list}>
          {cafe.categories.map(({ id, name, items }) => {
            const shown = items.filter((item) => found.some((dish) => dish.id === item.id));
            if (!shown.length) return null;
            return (
              <section key={id} aria-labelledby={`section-${id}`}>
                <h2 id={`section-${id}`}>{name}</h2>
                <ul>
                  {shown.map((item) => (
                    <Row
                      key={item.id}
                      dish={{ ...item, section: name }}
                      open={!words.length && item.id === open?.id}
                      onPick={pick}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
          <p className="nothing" role="status">
            {!dishes.length
              ? "There’s nothing on the menu yet. Ask at the counter."
              : !found.length && "Nothing on the menu matches that. Try one word, like “milk”."}
          </p>
        </div>
        {(seat === "reading" || seat === "over") && (
          <p className="foot scan-to-order">
            {seat === "over"
              ? "Your bill is settled. To order again, scan the code on your table."
              : "Sitting in the café? Scan the code on your table to order."}
          </p>
        )}
        {cart.count > 0 && seat !== "over" && (
          <div className="foot review">
            <Link className="do do-plain" href={`${base}/order`}>
              <span>Review order</span>
              <span aria-live="polite">{money(cart.total)}</span>
            </Link>
          </div>
        )}
      </main>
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

function Row({
  dish,
  open,
  onPick,
}: {
  dish: Dish;
  open: boolean;
  onPick: (dish: Dish) => void;
}) {
  const [picked, setOptionIds] = useState(() => defaultOptions(dish));
  // The menu can change while it is open; forget options it no longer has.
  const offered = dish.groups.flatMap((group) => group.options.map(({ id }) => id));
  const optionIds = picked.filter((id) => offered.includes(id));
  const priced = priceItem(dish, optionIds);
  return (
    <li data-open={open} data-out={!dish.isAvailable}>
      <h3>
        <button className="row" aria-expanded={open} onClick={() => onPick(dish)}>
          {!open && (
            <span className="thumb">
              <Face name="" image={dish.image} sizes="64px" />
            </span>
          )}
          <span className="row-name">{dish.name}</span>
          <span className="row-price">
            {dish.isAvailable ? money((open && priced?.unit) || dish.price) : "Sold out"}
          </span>
        </button>
      </h3>
      {open && <Choose dish={dish} optionIds={optionIds} setOptionIds={setOptionIds} />}
    </li>
  );
}

function Choose({
  dish,
  optionIds,
  setOptionIds,
}: {
  dish: Dish;
  optionIds: string[];
  setOptionIds: (ids: string[]) => void;
}) {
  const { addToCart, seat } = useTable();
  const canOrder = seat === "new" || seat === "here";
  const [note, setNote] = useState<string | null>(null);
  const [added, setAdded] = useState(0);
  const priced = priceItem(dish, optionIds);
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(0), 1500);
    return () => clearTimeout(timer);
  }, [added]);

  return (
    <form
      className="choose"
      onSubmit={(event) => {
        event.preventDefault();
        if (!priced) return;
        addToCart({
          itemId: dish.id,
          // Menu order, so the same choices always make the same line.
          optionIds: priced.options.map(({ id }) => id),
          note: note?.trim() ?? "",
          quantity: 1,
        });
        setAdded(added + 1);
        setNote(null);
      }}
    >
      {dish.description && <p className="lead">{dish.description}</p>}
      <div className="choices">
        {dish.groups.map((group) => (
          <Group
            key={group.id}
            group={group}
            chosen={optionIds}
            onToggle={(option) => setOptionIds(toggle(optionIds, group, option))}
          />
        ))}
        {canOrder && dish.isAvailable && note === null && (
          <button type="button" className="quiet" onClick={() => setNote("")}>
            Add a note
          </button>
        )}
      </div>
      {note !== null && (
        <input
          className="field"
          aria-label={`A note about the ${dish.name}`}
          placeholder="No sugar, extra hot, allergies"
          autoFocus
          value={note}
          maxLength={MAX_NOTE}
          onChange={(event) => setNote(event.target.value)}
        />
      )}
      {canOrder && (
        <div className="add">
          <button className="do" disabled={!priced}>
            <span aria-live="polite">
              {!dish.isAvailable
                ? "Sold out"
                : !priced
                  ? "Choose your options"
                  : added
                    ? "On your table"
                    : "Add to table"}
            </span>
          </button>
        </div>
      )}
    </form>
  );
}

function toggle(chosen: string[], group: OptionGroup, option: Option) {
  const ids = group.options.map(({ id }) => id);
  if (group.max === 1 && group.min === 1)
    return [...chosen.filter((id) => !ids.includes(id)), option.id];
  if (chosen.includes(option.id)) return chosen.filter((id) => id !== option.id);
  const kept = chosen.filter((id) => ids.includes(id));
  // At the limit, the newest choice replaces the oldest.
  const dropped = kept.length >= group.max ? kept[0] : null;
  return [...chosen.filter((id) => id !== dropped), option.id];
}

/** "Whole milk, Oat, Almond": once the first option has said it, the rest needn't. */
const withoutGroup = (option: string, group: string) =>
  option.toLowerCase().endsWith(` ${group.toLowerCase()}`)
    ? option.slice(0, -group.length - 1)
    : option;

function Group({
  group,
  chosen,
  onToggle,
}: {
  group: OptionGroup;
  chosen: string[];
  onToggle: (option: Option) => void;
}) {
  const one = group.min === 1 && group.max === 1;
  const several = !one && group.options.length > 1;
  return (
    <fieldset data-several={several}>
      {/* The choices say what they are; a limit has to be spelled out. */}
      <legend className={several ? undefined : "hidden"}>
        {group.name}
        {group.max > 1 && group.max < group.options.length && `, up to ${group.max}`}
      </legend>
      <div className="pills">
        {group.options.map((option, i) => (
          <label key={option.id} className="pill">
            <input
              type={one ? "radio" : "checkbox"}
              name={group.id}
              checked={chosen.includes(option.id)}
              disabled={!option.isAvailable}
              onChange={() => onToggle(option)}
            />
            {i ? withoutGroup(option.name, group.name) : option.name}
            {(!option.isAvailable || option.price > 0 || option.hint) && (
              <span>
                {!option.isAvailable
                  ? "Sold out"
                  : option.price
                    ? `+${(option.price / 100).toLocaleString("en-IN")}`
                    : option.hint}
              </span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
