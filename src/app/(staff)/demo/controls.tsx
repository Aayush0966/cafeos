"use client";

import { useFormStatus } from "react-dom";
import { restartDemo } from "./action";

export function PickTable({ number }: { number: number }) {
  const { pending } = useFormStatus();
  return (
    <button className="do" disabled={pending}>
      {pending ? "Opening…" : `Table ${number}`}
    </button>
  );
}

function ResetButton() {
  const { pending } = useFormStatus();
  return (
    <button className="plain" disabled={pending}>
      {pending ? "Resetting…" : "Reset demo"}
    </button>
  );
}

export function ResetDemo() {
  return (
    <form
      action={restartDemo}
      onSubmit={(event) => {
        if (!window.confirm("Clear all demo orders and payments for everyone using Kiln?"))
          event.preventDefault();
      }}
    >
      <ResetButton />
    </form>
  );
}
