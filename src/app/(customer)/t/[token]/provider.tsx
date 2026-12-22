"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Cafe, Item, LineInput } from "@/lib/menu";
import { isMoving, startDraft, type BillDraft, type VisitView } from "@/lib/visit";
import { placeOrder } from "./actions";
import { cartStore, priceCart } from "./cart";
import { Stage } from "./stage";

const SCREENS = {
  menu: "menu",
  order: "order",
  orders: "making",
  bill: "bill",
} as const;
type Screen = "welcome" | (typeof SCREENS)[keyof typeof SCREENS];
export type Dish = Item & { section: string };

type Table = {
  token: string;
  base: string;
  cafe: Cafe;
  screen: Screen;
  /** The order being looked at, on its own screen. */
  orderId: string | undefined;
  /** The whole menu in one list, the way it goes round the table. */
  dishes: Dish[];
  /** The dish in front of the guest, as a place in `dishes`. */
  chosen: number;
  choose: (id: string) => void;
  cart: ReturnType<typeof priceCart>;
  addToCart: (line: LineInput) => void;
  changeLine: ReturnType<typeof cartStore>["change"];
  /** undefined while we don't know yet. */
  visit: VisitView | null | undefined;
  showVisit: (visit: VisitView | null) => void;
  /** False while the café can't be reached. */
  online: boolean;
  place: () => Promise<void>;
  placing: boolean;
  problem: string | null;
  /** Plates of this dish from this one on have just been added. */
  landing: { itemId: string; from: number } | null;
  landed: () => void;
  /** The order line being pointed at, whose plates lift off the table. */
  lifted: number | null;
  lift: (index: number | null) => void;
  /** The bill as this guest has set it up. */
  bill: BillDraft | null;
  editBill: (changes: Partial<BillDraft>) => void;
};
const TableContext = createContext<Table | null>(null);

export function useTable() {
  const table = useContext(TableContext);
  if (!table) throw new Error("useTable needs a TableProvider above it");
  return table;
}

const PROBLEMS = {
  changed: "The menu has just changed. Check your order and place it again.",
  busy: "The kitchen still has your last orders to look at. Try again in a few minutes.",
  table: "This table’s code has changed. Scan the one on your table again.",
  invalid: "We couldn’t read that order. Take off the last thing you added and try again.",
};

export function TableProvider({
  token,
  cafe,
  children,
}: {
  token: string;
  cafe: Cafe;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const base = `/t/${encodeURIComponent(token)}`;
  const [, , , part, orderId] = usePathname().split("/");
  const screen: Screen = SCREENS[part as keyof typeof SCREENS] ?? "welcome";
  const [store] = useState(() => cartStore(token));
  const saved = useSyncExternalStore(store.subscribe, store.get, store.server);
  const cart = useMemo(() => priceCart(cafe, saved), [cafe, saved]);
  const { visit, showVisit, online } = useVisit(base, screen !== "menu");
  const [placing, setPlacing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const dishes = useMemo(
    () => cafe.categories.flatMap(({ name, items }) => items.map((item) => ({ ...item, section: name }))),
    [cafe],
  );
  const [chosenId, choose] = useState<string | null>(null);
  const [landing, setLanding] = useState<Table["landing"]>(null);
  const [lifted, lift] = useState<number | null>(null);
  const [draft, setDraft] = useState<BillDraft | null>(null);
  // Untouched, the bill follows what the café knows. A new visit starts a new one.
  const bill = visit ? (draft?.visit === visit.id ? draft : startDraft(visit)) : null;

  // Every screen opens on the table, at the top.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, orderId]);

  async function place() {
    if (placing || !cart.count || cart.blocked) return;
    setPlacing(true);
    setProblem(null);
    try {
      const result = await placeOrder(token, {
        key: saved.key,
        expected: cart.total,
        lines: saved.lines,
      });
      if ("problem" in result) {
        setProblem(PROBLEMS[result.problem]);
        if (result.problem === "changed") router.refresh();
      } else {
        store.clear();
        showVisit(result.visit);
        router.push(`${base}/orders/${result.orderId}`);
      }
    } catch {
      setProblem(
        "We couldn’t reach the café. Check your connection and try again. Your order won’t be sent twice.",
      );
    }
    setPlacing(false);
  }

  return (
    <TableContext
      value={{
        token,
        base,
        cafe,
        screen,
        orderId,
        dishes,
        chosen: Math.max(
          0,
          dishes.findIndex(({ id }) => id === chosenId),
        ),
        choose,
        cart,
        addToCart(line) {
          setProblem(null);
          const from = cart.lines
            .filter(({ itemId }) => itemId === line.itemId)
            .reduce((sum, { quantity }) => sum + quantity, 0);
          setLanding({ itemId: line.itemId, from });
          store.add(line);
        },
        changeLine(index, quantity) {
          setProblem(null);
          store.change(index, quantity);
        },
        visit,
        showVisit,
        online,
        place,
        placing,
        problem,
        landing,
        landed: () => setLanding(null),
        lifted,
        lift,
        bill,
        editBill: (changes) => bill && setDraft({ ...bill, ...changes }),
      }}
    >
      <div className="visit" data-screen={screen}>
        <Stage />
        {children}
      </div>
    </TableContext>
  );
}

/**
 * Keeps the visit up to date. The database is the only record; this just asks
 * again: often while an order is being watched, rarely otherwise, and never
 * while the page is hidden.
 */
function useVisit(base: string, watching: boolean) {
  const [visit, setVisit] = useState<VisitView | null>();
  const [online, setOnline] = useState(true);
  const changes = useRef(0);
  const moving =
    !!visit &&
    !visit.settled &&
    (visit.bill !== null || visit.orders.some((order) => isMoving(order.status)));
  const wait = moving ? (watching ? 4000 : 20000) : watching && visit ? 15000 : 60000;

  const showVisit = useCallback((next: VisitView | null) => {
    changes.current++;
    setVisit(next);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let failures = 0;
    async function ask() {
      clearTimeout(timer);
      if (document.hidden) return;
      const asked = ++changes.current;
      try {
        const response = await fetch(`${base}/live`, {
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error(String(response.status));
        const next = (await response.json()) as { visit: VisitView | null };
        if (stopped) return;
        failures = 0;
        setOnline(true);
        // Skip an answer that something newer has overtaken.
        if (asked === changes.current) setVisit(next.visit);
      } catch {
        if (stopped) return;
        failures++;
        setOnline(false);
      }
      clearTimeout(timer);
      timer = setTimeout(ask, Math.min(60000, failures ? 4000 * 2 ** failures : wait));
    }
    ask();
    document.addEventListener("visibilitychange", ask);
    window.addEventListener("online", ask);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", ask);
      window.removeEventListener("online", ask);
    };
  }, [base, wait]);

  return { visit, showVisit, online };
}
