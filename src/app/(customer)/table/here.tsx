"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { Presence } from "@/lib/seat";
import { proveHere } from "./actions";
import { useTable } from "./provider";

const PROBLEMS: Record<Exclude<Presence, "here"> | "blocked" | "lost" | "offline", string> = {
  far: "Your phone says you’re not at the café. If you are, ask at the counter for a code.",
  vague: "Your phone isn’t sure where you are. Ask at the counter for a code.",
  blocked:
    "Your browser didn’t share your location. Allow it for this site, or ask at the counter for a code.",
  lost: "Your phone couldn’t find where you are. Try again, or ask at the counter for a code.",
  wrong: "That isn’t the code. It changes every few minutes, so ask for the latest one.",
  wait: "Too many wrong codes at this table. Try again in half an hour, or order at the counter.",
  over: "This table’s bill has been settled. Scan the code on your table to start again.",
  offline: "We couldn’t reach the café. Check your connection and try again.",
};

const locate = () =>
  new Promise<GeolocationPosition>((found, lost) =>
    navigator.geolocation.getCurrentPosition(found, lost, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    }),
  );

/**
 * Asks a guest to show they are in the café: with their location where the café
 * has one, or a code from the counter. Someone at home with a photo of the QR
 * code has neither.
 */
export function Here({ why, done }: { why: string; done?: () => void }) {
  const { table, showView, gone } = useTable();
  const findable = !!table?.findable;
  const [byCode, setByCode] = useState(!findable);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);

  async function prove(how: "place" | "code") {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      let proof: unknown = code;
      if (how === "place") {
        try {
          const { latitude, longitude, accuracy } = (await locate()).coords;
          proof = { latitude, longitude, accuracy };
        } catch (error) {
          setByCode(true);
          setProblem((error as Partial<GeolocationPositionError>)?.code === 1 ? "blocked" : "lost");
          return;
        }
      }
      const { result, view } = await proveHere(how, proof);
      if (result === "gone") return gone();
      if (result === "here") {
        showView(view!);
        done?.();
        return;
      }
      setProblem(result);
      setByCode(true);
    } catch {
      setProblem("offline");
    } finally {
      setBusy(false);
    }
  }

  // Someone who has already allowed it needn't press anything again.
  const again = useEffectEvent(() => prove("place"));
  useEffect(() => {
    if (!findable) return;
    let left = false;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then(({ state }) => {
        if (state === "granted" && !left) again();
      })
      .catch(() => {});
    return () => {
      left = true;
    };
  }, [findable]);

  return (
    <div className="notice here">
      <h1>Are you at table {table?.number}?</h1>
      <p className="lead">
        {why}{" "}
        {!byCode && "Your location shows you’re here. We check it and don’t keep it."}
        {!findable && "Ask at the counter for the code."}
      </p>
      <p className="problem" role="alert">
        {problem && PROBLEMS[problem]}
      </p>
      {byCode && problem !== "over" && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            prove("code");
          }}
        >
          <input
            className="field"
            aria-label="Code from the counter"
            placeholder="000 000"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            autoFocus={!findable}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <button className="do" disabled={busy || code.replace(/\D/g, "").length !== 6}>
            {busy ? "Checking" : "Check code"}
          </button>
        </form>
      )}
      {findable && problem !== "over" && (
        <button
          className={byCode ? "quiet" : "do"}
          disabled={busy}
          onClick={() => prove("place")}
        >
          {busy && !byCode
            ? "Finding you"
            : byCode
              ? "Try my location again"
              : "Share my location"}
        </button>
      )}
      {!byCode && (
        <button className="quiet" onClick={() => setByCode(true)}>
          Use a code from the counter
        </button>
      )}
    </div>
  );
}
