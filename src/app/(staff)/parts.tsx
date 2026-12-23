"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export const Waiting = () => (
  <p className="waiting" role="status">
    <span>One moment</span>
  </p>
);

/** Back to the door: signed out, taken off the team, or given another role. */
export function goOut() {
  // A whole new page, so nothing the last person could see stays in memory.
  window.location.href = new URL("/staff", window.location.origin).href;
}

/**
 * Keeps a board up to date. The database is the only record; this asks for all
 * of it again every few seconds, and at once after something is done here.
 */
export function useLive<T>(url: string, first: T) {
  const [view, setView] = useState(first);
  const [online, setOnline] = useState(true);
  const asked = useRef(0);

  const refresh = useCallback(async () => {
    const turn = ++asked.current;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (response.status === 401) return goOut();
      if (!response.ok) throw new Error(String(response.status));
      const next = (await response.json()) as T;
      setOnline(true);
      // Skip an answer that something newer has overtaken.
      if (turn === asked.current) setView(next);
    } catch {
      if (turn === asked.current) setOnline(false);
    }
  }, [url]);

  useEffect(() => {
    // Boards stay on the counter all day, so they rest while nobody can see them.
    const ask = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(ask, 4000);
    document.addEventListener("visibilitychange", ask);
    window.addEventListener("online", ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
      window.removeEventListener("online", ask);
    };
  }, [refresh]);

  return { view, online, refresh };
}

/** The time by the server's clock, moving on by itself between answers. */
export function useNow(server: number) {
  const [now, setNow] = useState(server);
  useEffect(() => {
    const started = Date.now();
    const tick = () => setNow(server + Date.now() - started);
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [server]);
  return now;
}

export const Offline = ({ online }: { online: boolean }) =>
  online ? null : (
    <p className="offline" role="status">
      We can’t reach CafeOS. What you see may be out of date. It will catch up by itself.
    </p>
  );

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // Closing it, rather than only taking it away, puts the focus back where it was.
    return () => element.close();
  }, []);
  // At the end of the page, so it never takes on the look of where it was opened.
  return createPortal(
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="dialog-title"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
    >
      <div className="dialog-in">
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="plain" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

/** For things that can't be taken back: the first tap only asks. */
export function Sure({
  children,
  ask,
  onSure,
  disabled,
}: {
  children: string;
  ask: string;
  onSure: () => void;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const calm = useEffectEvent(() => setAsking(false));
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(calm, 4000);
    return () => clearTimeout(timer);
  }, [asking]);
  return (
    <button
      type="button"
      className="plain"
      data-asking={asking}
      disabled={disabled}
      onClick={() => {
        if (asking) onSure();
        setAsking(!asking);
      }}
    >
      <span aria-live="polite">{asking ? ask : children}</span>
    </button>
  );
}

/** Asks for a reason, and keeps the dialog open until it has gone through. */
export function Reason({
  title,
  say,
  action,
  onSend,
  onClose,
}: {
  title: string;
  say: string;
  action: string;
  /** Returns what went wrong, if anything did. */
  onSend: (reason: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          try {
            const wrong = await onSend(reason);
            if (!wrong) return onClose();
            setProblem(wrong);
          } catch {
            setProblem(UNREACHED);
          }
          setBusy(false);
        }}
      >
        <p>{say}</p>
        <label>
          Reason
          <input
            autoFocus
            required
            minLength={3}
            maxLength={200}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <p className="problem" role="alert">
          {problem}
        </p>
        <button className="do" disabled={busy || reason.trim().length < 3}>
          {busy ? "One moment" : action}
        </button>
      </form>
    </Dialog>
  );
}

export const UNREACHED = "We couldn’t reach CafeOS. Check the connection and try again.";
