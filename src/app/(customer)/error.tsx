"use client";

import { useEffect } from "react";
import { Notice } from "./shell";

export default function GuestError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);
  return (
    <Notice title="The menu didn’t load">
      <p className="lead">
        Check your connection and try again. Anything you’ve picked is still saved.
      </p>
      <button className="enter" onClick={() => retry()}>
        Try again
      </button>
    </Notice>
  );
}
