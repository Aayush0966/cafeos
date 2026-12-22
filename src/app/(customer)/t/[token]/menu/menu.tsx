"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useLayoutEffect, useState, ViewTransition } from "react";
import { defaultOptions, money, priceItem, type Item } from "@/lib/menu";
import { Docket, PlaceOrder } from "../docket";
import { Icon, items as countItems, Photo } from "../parts";
import { useTable } from "../provider";

export function Menu() {
  const { cafe, base, cart, visit, category, setCategory, menuScroll } = useTable();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const words = useDeferredValue(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const current = cafe.categories[category] ?? cafe.categories[0];
  const latest = visit?.orders[0];

  // Coming back from an item returns to the same place in the menu.
  useLayoutEffect(() => {
    window.scrollTo(0, menuScroll.current);
  }, [menuScroll]);
  useEffect(() => {
    const remember = () => {
      menuScroll.current = window.scrollY;
    };
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [menuScroll]);

  const found = words.length
    ? cafe.categories
        .flatMap(({ name, items }) => items.map((item) => ({ item, name })))
        .filter(({ item, name }) => {
          const text = [
            name,
            item.name,
            item.description,
            ...item.groups.flatMap((group) => group.options.map((option) => option.name)),
          ]
            .join(" ")
            .toLowerCase();
          return words.every((word) => text.includes(word));
        })
        .map(({ item }) => item)
    : cafe.categories.flatMap(({ items }) => items);

  return (
    <div className="menu">
      <header className="menu-top">
        <div>
          <p className="cafe-name">{cafe.name}</p>
          <p>Table {cafe.table}</p>
        </div>
        {latest && (
          <Link className="to-order" href={`${base}/orders/${latest.id}`}>
            {visit.settled ? "Your last order" : "Your orders"}
          </Link>
        )}
        <button
          className="round"
          aria-label={searching ? "Close search" : "Search the menu"}
          aria-expanded={searching}
          onClick={() => {
            setSearching(!searching);
            setQuery("");
          }}
        >
          <Icon name={searching ? "close" : "search"} />
        </button>
      </header>

      {!searching && (
        <nav className="cats" aria-label="Menu sections">
          {cafe.categories.map(({ id, name }, index) => (
            <button
              key={id}
              aria-pressed={id === current?.id}
              onClick={(event) => {
                setCategory(index);
                window.scrollTo(0, 0);
                event.currentTarget.scrollIntoView({ inline: "center", block: "nearest" });
              }}
            >
              {name}
            </button>
          ))}
        </nav>
      )}

      <main className="dishes">
        {searching ? (
          <>
            <h1 className="hidden">Search the menu</h1>
            <input
              className="field"
              type="search"
              aria-label="Search the menu"
              placeholder="Try oat, chiya or eggs"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Rows items={found} />
            <p className="nothing" role="status">
              {!found.length &&
                "Nothing matches that. Try a drink or an ingredient, or close search to browse."}
            </p>
          </>
        ) : current ? (
          <section key={current.id} aria-labelledby="section">
            <h1 className="hidden" id="section">
              {current.name}
            </h1>
            <Lead item={current.items[0]} />
            <Rows items={current.items.slice(1)} />
          </section>
        ) : (
          <p className="nothing">There’s nothing on the menu yet. Ask at the counter.</p>
        )}
      </main>

      <aside className="beside">
        <Docket heading="h2" />
        <PlaceOrder />
        <p className="after">You pay at the end, so add more whenever you like.</p>
      </aside>

      <div className="dock paper-bar" data-open={cart.count > 0} inert={!cart.count}>
        <Link href={`${base}/order`} scroll>
          <span aria-live="polite">Your order, {countItems(cart.count)}</span>
          <span>{money(cart.total)}</span>
        </Link>
      </div>
    </div>
  );
}

/** Adds the item as it usually comes, or opens it when there is a choice to make. */
function Add({ item, large }: { item: Item; large?: boolean }) {
  const { base, cart, addToCart } = useTable();
  const optionIds = defaultOptions(item);
  const inCart = cart.lines
    .filter((line) => line.itemId === item.id)
    .reduce((sum, line) => sum + line.quantity, 0);
  const inside = (
    <>
      <Icon name="plus" />
      {inCart > 0 && (
        <span className="count" key={inCart}>
          {inCart}
        </span>
      )}
    </>
  );
  const className = large ? "add add-large" : "add";
  if (!item.isAvailable) return null;
  if (!priceItem(item, optionIds))
    return (
      <Link className={className} href={`${base}/menu/${item.id}`} aria-label={`Choose ${item.name}`}>
        {inside}
      </Link>
    );
  return (
    <button
      className={className}
      aria-label={`Add ${item.name}${inCart ? `, ${inCart} in your order` : ""}`}
      onClick={() => addToCart({ itemId: item.id, optionIds, note: "", quantity: 1 })}
    >
      {inside}
    </button>
  );
}

function Lead({ item }: { item: Item }) {
  const { base } = useTable();
  const text = (
    <>
      <span className="lead-name">{item.name}</span>
      {item.description && <span className="desc">{item.description}</span>}
      <span className="lead-price">{item.isAvailable ? money(item.price) : "Sold out"}</span>
    </>
  );
  return (
    <div className="lead-item" data-photo={!!item.image} data-out={!item.isAvailable}>
      {item.image && (
        <ViewTransition name={`dish-${item.id}`} share="dish" default="none">
          <div className="lead-photo">
            <Photo src={item.image} alt="" sizes="(min-width: 1000px) 640px, 100vw" eager />
          </div>
        </ViewTransition>
      )}
      <div className="lead-row">
        {item.isAvailable ? (
          <Link className="open" href={`${base}/menu/${item.id}`} scroll>
            {text}
          </Link>
        ) : (
          <div className="open">{text}</div>
        )}
        <Add item={item} large />
      </div>
    </div>
  );
}

function Rows({ items }: { items: Item[] }) {
  const { base } = useTable();
  return (
    <ul className="rows">
      {items.map((item) => {
        const text = (
          <>
            {item.image && (
              <span className="thumb">
                <Photo src={item.image} alt="" sizes="64px" />
              </span>
            )}
            <span>
              <span className="row-name">{item.name}</span>
              {item.description && <span className="desc">{item.description}</span>}
            </span>
          </>
        );
        return (
          <li key={item.id} data-out={!item.isAvailable}>
            {item.isAvailable ? (
              <Link className="open" href={`${base}/menu/${item.id}`} scroll>
                {text}
              </Link>
            ) : (
              <div className="open">{text}</div>
            )}
            <span className="row-price">{item.isAvailable ? money(item.price) : "Sold out"}</span>
            <Add item={item} />
          </li>
        );
      })}
    </ul>
  );
}
