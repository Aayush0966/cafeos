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
import { isMoving } from "@/lib/progress";
import {
  startDraft,
  type BillDraft,
  type OrderView,
  type TableView,
  type VisitView,
} from "@/lib/visit";
import { placeOrder } from "./actions";
import { cartStore, priceCart, sameAgain } from "./cart";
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
  base: string;
  cafe: Cafe;
  /** Kiln’s public demo. */
  demo: boolean;
  /** The table this phone sits at, or null for someone only reading the menu. */
  table: { id: string; number: number; findable: boolean } | null;
  /** "reading" without a table; otherwise as in TableView. */
  seat: TableView["seat"] | "reading";
  /** Someone has ordered at this table and not paid yet. */
  open: boolean;
  /** The seat has run out: go back to asking for a scan. */
  gone: () => void;
  screen: Screen;
  /** The order being looked at, on its own screen. */
  orderId: string | undefined;
  /** The whole menu in one list, the way it goes round the table. */
  dishes: Dish[];
  /** The dish in front of the guest, as a place in `dishes`. */
  chosen: number;
  choose: (id: string) => void;
  /** The dish whose sheet is open, with its options and the button to add it. */
  sheet: Dish | null;
  openDish: (id: string) => void;
  closeDish: () => void;
  cart: ReturnType<typeof priceCart>;
  addToCart: (line: LineInput) => void;
  changeLine: ReturnType<typeof cartStore>["change"];
  /** Puts an earlier order in the cart again, and returns what had to be left out. */
  orderAgain: (order: OrderView) => string[];
  /** undefined while we don't know yet. */
  visit: VisitView | null | undefined;
  showView: (view: TableView) => void;
  /** False while the café can't be reached. */
  online: boolean;
  retry: () => void;
  place: (onSent: (id: string) => void) => Promise<void>;
  /** The order is waiting for the guest to show they are in the café. */
  proving: boolean;
  setProving: (proving: boolean) => void;
  placing: boolean;
  problem: string | null;
  /** Something small that just happened, said once. */
  news: string | null;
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
  over: "Your last bill is settled. Scan the code on your table to start a new one.",
  invalid: "We couldn’t read that order. Take off the last thing you added and try again.",
  wait: "That’s a lot of tries at once. Wait a minute and place your order again.",
};

export function TableProvider({
  base,
  cafe,
  table,
  demo = false,
  children,
}: Pick<Table, "base" | "cafe" | "table"> & {
  demo?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [, , part, orderId] = usePathname().split("/");
  const screen: Screen = table
    ? (SCREENS[part as keyof typeof SCREENS] ?? "welcome")
    : "menu";
  const [store] = useState(() => cartStore(table?.id ?? "none"));
  const saved = useSyncExternalStore(store.subscribe, store.get, store.server);
  const cart = useMemo(() => priceCart(cafe, saved), [cafe, saved]);
  const gone = useCallback(() => router.refresh(), [router]);
  const { view, showView, online, retry } = useView(!!table, screen !== "menu", gone);
  const visit = view && view.visit;
  const seat = table ? (view?.seat ?? "new") : "reading";
  const [proving, setProving] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const dishes = useMemo(
    () => cafe.categories.flatMap(({ name, items }) => items.map((item) => ({ ...item, section: name }))),
    [cafe],
  );
  const [chosenId, choose] = useState<string | null>(null);
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [news, setNews] = useState<string | null>(null);
  const [landing, setLanding] = useState<Table["landing"]>(null);
  const [lifted, lift] = useState<number | null>(null);
  const [draft, setDraft] = useState<BillDraft | null>(null);
  // Untouched, the bill follows what the café knows. A new visit starts a new one.
  const bill = visit ? (draft?.visit === visit.id ? draft : startDraft(visit)) : null;

  // Every screen opens on the table, at the top.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, orderId]);

  // The phone's back button closes the sheet, so an open one is a step in its history.
  useEffect(() => {
    const close = () => setSheetId(null);
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, []);
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => setNews(null), 2500);
    return () => clearTimeout(timer);
  }, [news]);
  function openDish(id: string) {
    choose(id);
    if (!sheetId) window.history.pushState(window.history.state, "");
    setSheetId(id);
  }

  async function place(onSent: (id: string) => void) {
    if (placing || !cart.count || cart.blocked) return;
    setPlacing(true);
    setProblem(null);
    try {
      const result = await placeOrder({
        key: saved.key,
        expected: cart.total,
        lines: saved.lines,
      });
      if (!("problem" in result)) {
        showView(result.view);
        onSent(result.orderId);
        // Another tab may already be building the next order.
        if (store.get().key === saved.key) store.clear();
        router.replace(`${base}/orders/${result.orderId}`);
      } else if (result.problem === "here") setProving(true);
      else if (result.problem === "gone") gone();
      else {
        setProblem(PROBLEMS[result.problem]);
        if (result.problem === "changed") router.refresh();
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
        base,
        cafe,
        demo,
        table,
        seat,
        open: !!view?.open,
        gone,
        screen,
        orderId,
        dishes,
        chosen: Math.max(
          0,
          dishes.findIndex(({ id }) => id === chosenId),
        ),
        choose,
        sheet: (screen === "menu" && dishes.find(({ id }) => id === sheetId)) || null,
        openDish,
        closeDish: () => sheetId && window.history.back(),
        cart,
        addToCart(line) {
          setProblem(null);
          const from = cart.lines
            .filter(({ itemId }) => itemId === line.itemId)
            .reduce((sum, { quantity }) => sum + quantity, 0);
          setLanding({ itemId: line.itemId, from });
          store.add(line);
          const name = dishes.find(({ id }) => id === line.itemId)?.name;
          setNews(`${line.quantity > 1 ? `${line.quantity} × ${name}` : name} added`);
        },
        changeLine(index, quantity) {
          setProblem(null);
          store.change(index, quantity);
        },
        orderAgain(order) {
          const { lines, missing } = sameAgain(cafe, order);
          lines.forEach(store.add);
          setProblem(
            missing.length ? `We left out what isn’t on today: ${missing.join(", ")}.` : null,
          );
          return missing;
        },
        visit,
        showView,
        online,
        retry,
        place,
        proving,
        setProving,
        placing,
        problem,
        news,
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
        <p className="news" role="status">
          {news && screen === "menu" && <span>{news}</span>}
        </p>
      </div>
    </TableContext>
  );
}

/**
 * Keeps the visit up to date. The database is the only record; this just asks
 * again: often while an order is being watched, rarely otherwise, and never
 * while the page is hidden.
 */
function useView(seated: boolean, watching: boolean, gone: () => void) {
  const [view, setView] = useState<TableView>();
  const visit = view?.visit;
  const [online, setOnline] = useState(true);
  const changes = useRef(0);
  const askNow = useRef<() => void>(undefined);
  const moving =
    !!visit &&
    !visit.settled &&
    // Once anyone asks to pay, what's left can change at any moment.
    (visit.payers.length > 0 || visit.orders.some((order) => isMoving(order.status)));
  const wait = moving ? (watching ? 4000 : 20000) : watching && visit ? 15000 : 60000;

  const showView = useCallback((next: TableView) => {
    changes.current++;
    setView(next);
  }, []);

  // Someone only reading the menu has nothing to ask for, but still wants to
  // know why the next page won't open.
  useEffect(() => {
    const lost = () => setOnline(false);
    const found = () => !seated && setOnline(true);
    window.addEventListener("offline", lost);
    window.addEventListener("online", found);
    return () => {
      window.removeEventListener("offline", lost);
      window.removeEventListener("online", found);
    };
  }, [seated]);

  useEffect(() => {
    if (!seated) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let failures = 0;
    async function ask() {
      clearTimeout(timer);
      if (document.hidden) return;
      const asked = ++changes.current;
      try {
        const response = await fetch("/table/live", {
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error(String(response.status));
        const next = (await response.json()) as { view: TableView | null };
        if (stopped) return;
        if (!next.view) return gone();
        failures = 0;
        setOnline(true);
        // Skip an answer that something newer has overtaken.
        if (asked === changes.current) setView(next.view);
      } catch {
        if (stopped) return;
        failures++;
        setOnline(false);
      }
      clearTimeout(timer);
      timer = setTimeout(ask, Math.min(60000, failures ? 4000 * 2 ** failures : wait));
    }
    askNow.current = ask;
    ask();
    document.addEventListener("visibilitychange", ask);
    window.addEventListener("online", ask);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", ask);
      window.removeEventListener("online", ask);
    };
  }, [seated, wait, gone]);

  const retry = useCallback(() => {
    if (askNow.current) askNow.current();
    else setOnline(navigator.onLine);
  }, []);
  return { view, showView, online, retry };
}
