"use client";

import { useEffect } from "react";

export default function StaffError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="door">
      <h1>This didn’t load</h1>
      <p>Check the connection and try again. Orders and payments already recorded are safe.</p>
      <button className="do" onClick={() => retry()}>
        Try again
      </button>
    </main>
  );
}
