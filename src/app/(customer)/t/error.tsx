"use client";

import { useEffect } from "react";

export default function GuestError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="notice">
      <h1>The menu didn’t load</h1>
      <p>Check your connection and try again. Anything you’ve picked is still saved.</p>
      <button className="action" onClick={() => retry()}>
        Try again
      </button>
    </main>
  );
}
