"use client";

import {placeName} from "@/lib/receipt";
import { useEffect, useRef, useState } from "react";
import type { Board, Stock, Ticket } from "@/lib/kitchen";
import { canCancel, lastStatus, nextStatus, type Status } from "@/lib/progress";
import { delayOrder, moveOrder, readStock, setStock } from "../actions";
import { Dialog, goOut, Offline, Sure, UNREACHED, useLive, useNow, Waiting } from "../parts";
import { ring, useSound } from "./sound";

const COLUMNS: { status: Status; name: string; action: string; none: string }[] = [
  { status: "PLACED", name: "New", action: "Accept", none: "New orders appear here." },
  { status: "ACCEPTED", name: "Accepted", action: "Start", none: "Nothing in line." },
  { status: "PREPARING", name: "Preparing", action: "Ready", none: "Nothing being made." },
  { status: "READY", name: "Ready", action: "Served", none: "Nothing to carry out." },
];
const PROBLEMS = {
  moved: "Someone else has just moved that order.",
  paid: "That order has been paid for. A manager has to undo the payment before it can be cancelled.",
  invalid: "That didn’t work. The board is up to date now, so try again.",
};

export function KitchenBoard({ first }: { first: Board }) {
  const { view, online, refresh } = useLive("/kitchen/live", first);
  const now = useNow(view.now);
  const [shown, show] = useState<Status>("PLACED");
  const [problem, setProblem] = useState<string | null>(null);
  const [stocking, setStocking] = useState(false);
  const [sound, setSound] = useSound();
  useNews(view.tickets, sound);

  async function run(act: () => Promise<keyof typeof PROBLEMS | "out" | null | undefined>) {
    setProblem(null);
    try {
      const wrong = await act();
      if (wrong === "out") return goOut();
      if (wrong) setProblem(PROBLEMS[wrong]);
      await refresh();
    } catch {
      setProblem(UNREACHED);
    }
  }

  const count = (status: Status) =>
    view.tickets.filter((ticket) => ticket.status === status).length;
  return (
    <main className="kitchen">
      <h1 className="hidden">Kitchen</h1>
      <div className="tools">
        <button className="plain" aria-pressed={sound} onClick={() => setSound(!sound)}>
          {sound ? "Bell on" : "Bell off"}
        </button>
        <button className="plain" onClick={() => setStocking(true)}>
          What’s sold out
        </button>
      </div>
      <Offline online={online} />
      <p className="problem" role="alert">
        {problem}
      </p>
      {/* On a phone, one column at a time. */}
      <div className="picker" role="group" aria-label="Column">
        {COLUMNS.map(({ status, name }) => (
          <button key={status} aria-pressed={shown === status} onClick={() => show(status)}>
            {name} <b>{count(status)}</b>
          </button>
        ))}
      </div>
      <div className="columns">
        {COLUMNS.map(({ status, name, action, none }) => (
          <section key={status} data-shown={shown === status} aria-labelledby={`column-${status}`}>
            <h2 id={`column-${status}`}>
              {name} <span>{count(status)}</span>
            </h2>
            <ul>
              {view.tickets
                .filter((ticket) => ticket.status === status)
                .map((ticket) => (
                  <Slip key={ticket.id} ticket={ticket} now={now} action={action} run={run} />
                ))}
            </ul>
            {!count(status) && <p className="none">{none}</p>}
          </section>
        ))}
      </div>
      {stocking && <StockList onClose={() => setStocking(false)} />}
    </main>
  );
}

const minutes = (from: number, to: number) => Math.floor((to - from) / 60000);

function clock(ticket: Ticket, now: number) {
  if (ticket.status === "READY" && ticket.readyAt) {
    const waited = minutes(ticket.readyAt, now);
    return { late: waited >= 5, text: waited < 1 ? "Just now" : `Waiting ${waited} min` };
  }
  const late = ticket.readyBy === null ? 0 : minutes(ticket.readyBy, now);
  if (late >= 1) return { late: true, text: `${late} min late` };
  const age = minutes(ticket.placedAt, now);
  return { late: false, text: age < 1 ? "Just now" : `${age} min` };
}

function Slip({
  ticket,
  now,
  action,
  run,
}: {
  ticket: Ticket;
  now: number;
  action: string;
  run: (act: () => ReturnType<typeof moveOrder>) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const { id, status } = ticket;
  const { late, text } = clock(ticket, now);
  const back = lastStatus(status);
  const act = async (what: () => ReturnType<typeof moveOrder>) => {
    setBusy(true);
    await run(what);
    setBusy(false);
  };
  const move = (to: Status) => act(() => moveOrder({ id, from: status, to }));
  const table = ticket.table === null ? "No table" : placeName(ticket.table);
  return (
    <li className="slip" data-late={late} aria-busy={busy}>
      <header>
        <h3>{table}</h3>
        <span className="age">{text}</span>
      </header>
      <ul>
        {ticket.lines.map((line) => (
          <li key={line.id}>
            <b>{line.quantity}</b>
            <div>
              <p className="what">{line.name}</p>
              {line.options.map((option) => (
                <p key={option}>{option}</p>
              ))}
              {line.note && <p className="note">{line.note}</p>}
            </div>
          </li>
        ))}
      </ul>
      <button
        className="do"
        disabled={busy}
        aria-label={`${action}: ${table}`}
        onClick={() => move(nextStatus(status)!)}
      >
        {action}
      </button>
      <div className="slip-more">
        {back && (
          <button className="plain" disabled={busy} onClick={() => move(back)}>
            Move back
          </button>
        )}
        {status !== "READY" && (
          <button
            className="plain"
            disabled={busy}
            aria-label={`+5 min: ${table}`}
            onClick={() =>
              act(async () => {
                const result = await delayOrder(id);
                return result ?? null;
              })
            }
          >
            +5 min
          </button>
        )}
        {canCancel(status) && (
          <Sure ask="Tap again to cancel" disabled={busy} onSure={() => move("CANCELLED")}>
            Cancel
          </Sure>
        )}
      </div>
    </li>
  );
}

/** Rings when a ticket turns up that wasn't on the board before. */
function useNews(tickets: Ticket[], sound: boolean) {
  const known = useRef(new Set(tickets.map(({ id }) => id)));
  useEffect(() => {
    const news = tickets.filter(({ id, status }) => status === "PLACED" && !known.current.has(id));
    for (const { id } of tickets) known.current.add(id);
    if (news.length && sound) ring();
  }, [tickets, sound]);
}

function StockList({ onClose }: { onClose: () => void }) {
  const [stock, setList] = useState<Stock | "problem">();
  useEffect(() => {
    readStock()
      .then((list) => (list === "out" ? goOut() : setList(list)))
      .catch(() => setList("problem"));
  }, []);

  async function toggle(id: string, isAvailable: boolean) {
    const change = (to: boolean) =>
      setList((list) =>
        !list || list === "problem"
          ? list
          : list.map((section) => ({
              ...section,
              items: section.items.map((item) =>
                item.id === id ? { ...item, isAvailable: to } : item,
              ),
            })),
      );
    change(isAvailable);
    try {
      if ((await setStock(id, isAvailable)) === "out") goOut();
    } catch {
      change(!isAvailable);
    }
  }

  return (
    <Dialog title="What’s sold out" onClose={onClose}>
      <p>Guests see it at once, and can’t order what you tick.</p>
      {!stock && <Waiting />}
      {stock === "problem" && <p className="problem">{UNREACHED}</p>}
      {Array.isArray(stock) &&
        stock.map((section) => (
          <fieldset key={section.name} className="stock">
            <legend>{section.name}</legend>
            {section.items.map((item) => (
              <label key={item.id}>
                <input
                  type="checkbox"
                  checked={!item.isAvailable}
                  onChange={(event) => toggle(item.id, !event.target.checked)}
                />
                {item.name}
              </label>
            ))}
          </fieldset>
        ))}
    </Dialog>
  );
}
