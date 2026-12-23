import {
  describe,
  MAX_LINES,
  MAX_QUANTITY,
  priceItem,
  type Cafe,
  type LineInput,
} from "@/lib/menu";
import type { OrderView } from "@/lib/visit";

/** `key` names this exact order, so sending it twice still makes one order. */
export type Cart = { key: string; savedAt: number; lines: LineInput[] };
const EMPTY: Cart = { key: "", savedAt: 0, lines: [] };
const KEEP = 6 * 60 * 60 * 1000;

function newKey() {
  // crypto.randomUUID needs HTTPS; this also works on a plain local address.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function read(raw: string | null): Cart {
  try {
    const cart = JSON.parse(raw ?? "") as Cart;
    return Array.isArray(cart.lines) && Date.now() - cart.savedAt < KEEP
      ? cart
      : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** The guest's unsent order, kept in their browser so a reload loses nothing. */
export function cartStore(token: string) {
  const name = `cafeos:order:${token}`;
  const listeners = new Set<() => void>();
  let cart: Cart | undefined;
  const tell = () => listeners.forEach((listener) => listener());
  const load = () => {
    try {
      return read(localStorage.getItem(name));
    } catch {
      return EMPTY; // storage is blocked: the order lives as long as the page
    }
  };
  const get = () => (cart ??= load());
  const save = (lines: LineInput[]) => {
    cart = lines.length ? { key: newKey(), savedAt: Date.now(), lines } : EMPTY;
    try {
      localStorage.setItem(name, JSON.stringify(cart));
    } catch {}
    tell();
  };
  return {
    get,
    server: () => EMPTY,
    subscribe(listener: () => void) {
      const onStorage = (event: StorageEvent) => {
        if (event.key !== name) return;
        cart = load();
        tell();
      };
      listeners.add(listener);
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
    add(line: LineInput) {
      const same = (other: LineInput) =>
        other.itemId === line.itemId &&
        other.note === line.note &&
        other.optionIds.join() === line.optionIds.join();
      const { lines } = get();
      if (lines.some(same))
        save(
          lines.map((other) =>
            same(other)
              ? {
                  ...other,
                  quantity: Math.min(MAX_QUANTITY, other.quantity + line.quantity),
                }
              : other,
          ),
        );
      else if (lines.length < MAX_LINES) save([...lines, line]);
    },
    change(index: number, quantity: number) {
      save(
        get()
          .lines.map((line, i) => (i === index ? { ...line, quantity } : line))
          .filter((line) => line.quantity > 0),
      );
    },
    clear: () => save([]),
  };
}

/**
 * An earlier order as a new one, with today's menu. Options are found by name,
 * the way the guest knows them. What can't be made the same way is left out.
 */
export function sameAgain(cafe: Cafe, { lines }: Pick<OrderView, "lines">) {
  const items = cafe.categories.flatMap((category) => category.items);
  const again: LineInput[] = [];
  const missing: string[] = [];
  for (const { itemId, name, options, note, quantity } of lines) {
    const item = items.find(({ id }) => id === itemId);
    const chosen = item?.groups
      .flatMap((group) => group.options)
      .filter((option) => options.includes(option.name))
      .map(({ id }) => id);
    const priced = item && chosen?.length === options.length ? priceItem(item, chosen) : null;
    if (priced) again.push({ itemId: item!.id, optionIds: chosen!, note, quantity });
    else missing.push(name);
  }
  return { lines: again, missing };
}

/** The cart with today's names and prices. A line that can't be made has no price. */
export function priceCart(cafe: Cafe, cart: Cart) {
  const items = cafe.categories.flatMap((category) => category.items);
  const lines = cart.lines.map((line, index) => {
    const item = items.find(({ id }) => id === line.itemId);
    const priced = item && priceItem(item, line.optionIds);
    return {
      index,
      itemId: line.itemId,
      quantity: line.quantity,
      name: item?.name ?? "No longer on the menu",
      image: item?.image ?? null,
      detail: [describe(priced?.options.map(({ name }) => name) ?? []), line.note]
        .filter(Boolean)
        .join(". "),
      sum: priced ? priced.unit * line.quantity : null,
    };
  });
  return {
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: lines.reduce((sum, line) => sum + (line.sum ?? 0), 0),
    blocked: lines.some((line) => line.sum === null),
  };
}
