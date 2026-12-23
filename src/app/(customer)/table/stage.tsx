"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { billUnits, STAGE, type BillUnit, type OrderLine, type OrderView } from "@/lib/visit";
import { Face, Stone } from "./parts";
import { useTable } from "./provider";
import { apart, isCompact, layPlates, MAX_PLATES, pickRim, seat } from "./table";

/** How far round a plate's glaze has come at each stage of an order. */
const GLAZE = [0, 0.04, 0.64, 1, 1];
const LARGE = "(max-width: 759px) 62vw, 33vw";
const SMALL = "(max-width: 759px) 33vw, 16vw";

type Plate = {
  name: string;
  image: string | null;
  glaze?: number;
  itemId?: string;
  lifted?: boolean;
  whose?: BillUnit["whose"];
  pick?: () => void;
};

/**
 * The guest's table, seen from above. It stays on the page from the first
 * screen to the last and only moves; each screen's words sit beside it. All of
 * it is for the eye and for pointing at: everything here is also in the words,
 * so it is hidden from screen readers and skipped by the keyboard.
 */
export function Stage() {
  const { screen, dishes, chosen, choose, openDish, landing, landed, base } = useTable();
  const router = useRouter();
  const [rim] = useState(() => pickRim(dishes));
  const plates = usePlates();
  const spots = layPlates(plates.length, screen);
  const swipe = useRef<number | null>(null);
  const swiped = useRef(0);
  const turned = useRef(0);

  // Pictures load as dishes come round, and stay once they have. The ones next
  // to the first dish follow a moment after the first screen has settled.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), 1200);
    return () => clearTimeout(timer);
  }, []);
  const [loaded, setLoaded] = useState<Record<string, string>>({});
  const wanted: Record<string, string> = {};
  if (screen === "welcome") for (const index of rim) wanted[dishes[index].id] = SMALL;
  if (screen === "menu" || (screen === "welcome" && settled))
    dishes.forEach(({ id }, index) => {
      const away = Math.abs(apart(index, chosen, dishes.length));
      if (away < 2) wanted[id] = LARGE;
      else if (away < 5) wanted[id] ??= SMALL;
    });
  const news = Object.entries(wanted).filter(
    ([id, sizes]) => loaded[id] !== LARGE && loaded[id] !== sizes,
  );
  if (news.length) setLoaded({ ...loaded, ...Object.fromEntries(news) });

  const turn = (steps: number) =>
    choose(dishes[(chosen + steps + dishes.length) % dishes.length].id);
  const seen = new Map<string, number>();

  return (
    <div
      className="stage"
      aria-hidden="true"
      onWheel={(event) => {
        // One place per nudge, however long the wheel or trackpad keeps going.
        if (screen !== "menu" || !dishes.length || isCompact()) return;
        if (Math.abs(event.deltaY) < 8 || event.timeStamp - turned.current < 420) return;
        turned.current = event.timeStamp;
        turn(Math.sign(event.deltaY));
      }}
      onPointerDown={(event) => {
        swipe.current = event.pointerType === "touch" ? event.clientX : null;
      }}
      onPointerUp={(event) => {
        if (swipe.current === null || screen !== "menu" || !dishes.length) return;
        const across = event.clientX - swipe.current;
        if (isCompact() && Math.abs(across) > 36) {
          turn(across < 0 ? 1 : -1);
          swiped.current = event.timeStamp;
        }
        swipe.current = null;
      }}
    >
      <Stone />
      {dishes.map((dish, index) => {
        const steps = apart(index, chosen, dishes.length);
        return (
          <div
            key={dish.id}
            className="dish"
            data-front={screen === "menu" && !steps}
            style={seat(screen, rim.indexOf(index), index, steps) as CSSProperties}
            onClick={(event) => {
              // The tap that ends a swipe only turned the table.
              if (event.timeStamp - swiped.current < 300) return;
              if (screen === "menu") return openDish(dish.id);
              choose(dish.id);
              router.push(`${base}/menu`);
            }}
          >
            {loaded[dish.id] && (
              <Face name={dish.name} image={dish.image} sizes={loaded[dish.id]} eager />
            )}
          </div>
        );
      })}
      {plates.map((plate, i) => {
        // Named by dish and count, so a plate stays the same plate from the
        // unsent order to the kitchen to the bill.
        const nth = seen.get(plate.name) ?? 0;
        seen.set(plate.name, nth + 1);
        return (
          <div
            key={`${plate.name}/${nth}`}
            className="plate"
            data-landing={
              screen === "menu" &&
              !!landing &&
              landing.itemId === plate.itemId &&
              nth >= landing.from
            }
            data-lifted={plate.lifted}
            data-whose={plate.whose}
            data-pick={!!plate.pick}
            style={{ ...spots[i], "--glaze": plate.glaze ?? 1 } as CSSProperties}
            onClick={plate.pick}
            onAnimationEnd={landed}
          >
            {(screen === "making" || screen === "bill") && (
              <Face name={plate.name} image={plate.image} sizes={LARGE} eager className="clay" />
            )}
            <Face name={plate.name} image={plate.image} sizes={LARGE} eager className="glaze" />
          </div>
        );
      })}
    </div>
  );
}

const inOrder = ({ status, lines }: OrderView) =>
  lines.flatMap((line) => one(line, { glaze: status === "CANCELLED" ? 0 : GLAZE[STAGE[status]] }));
const one = (line: Pick<OrderLine, "name" | "image" | "quantity">, more: Partial<Plate>) =>
  Array.from({ length: line.quantity }, (): Plate => ({ name: line.name, image: line.image, ...more }));

/** The plates this guest has on the table, one for each cup or dish. */
function usePlates(): Plate[] {
  const { screen, orderId, cart, visit, bill, editBill, lifted, base } = useTable();
  const router = useRouter();
  const plates = () => {
    switch (screen) {
      case "welcome":
        return [];
      case "menu":
        return cart.lines.flatMap((line) =>
          one(line, { itemId: line.itemId, pick: () => router.push(`${base}/order`) }),
        );
      case "order":
        return cart.lines.flatMap((line) => one(line, { lifted: lifted === line.index }));
      case "making": {
        const order = visit?.orders.find(({ id }) => id === orderId);
        return order ? inOrder(order) : [];
      }
      case "bill": {
        if (!visit || !bill) return [];
        const units = billUnits(visit, bill.picked);
        const splitting = bill.split === "ITEMS" && !visit.settled;
        return units.map(({ key, line, whose }) => ({
          name: line.name,
          image: line.image,
          ...(splitting && {
            whose,
            glaze: whose === "mine" ? 1 : 0,
            pick:
              whose === "taken" || whose === "paid"
                ? undefined
                : () => editBill({ picked: togglePick(units, key) }),
          }),
        }));
      }
    }
  };
  return plates().slice(0, MAX_PLATES);
}

/** The guest's picks with one more or one fewer. */
export const togglePick = (units: ReturnType<typeof billUnits>, key: string) =>
  units
    .filter((unit) => (unit.whose === "mine") !== (unit.key === key))
    .map((unit) => unit.key);
