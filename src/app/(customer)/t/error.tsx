"use client";

import { useEffect } from "react";
import { Stone } from "./[token]/parts";

export default function GuestError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="visit" data-screen="welcome">
      <div className="stage" aria-hidden="true">
        <Stone />
      </div>
      <main className="middle middle-notice">
        <h1>The menu didn’t load</h1>
        <p className="lead">
          Check your connection and try again. Anything you’ve picked is still saved.
        </p>
        <button className="enter" onClick={() => retry()}>
          Try again
        </button>
      </main>
    </div>
  );
}
