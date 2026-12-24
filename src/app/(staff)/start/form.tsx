"use client";
import Link from "next/link";
import { useActionState, useState, startTransition } from "react";
import { register } from "./action";

export function StartForm({ invite }: { invite: string }) {
  const [issue, send, busy] = useActionState(register, null);
  const [slug, set] = useState("");
  return (
    <main className="door">
      <Link href="/">CafeOS</Link>
      <h1>Set up your café</h1>
      <p className="small">Owner setup is by invitation. Enter the code we gave you.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => send(data));
        }}
      >
        <label>
          Invite code
          <input name="invite" required defaultValue={invite} autoComplete="off" />
        </label>
        <label>
          Café name
          <input
            name="name"
            required
            maxLength={80}
            onChange={(e) =>
              set(
                e.target.value
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "")
                  .slice(0, 60),
              )
            }
          />
        </label>
        <label>
          Menu address
          <input
            name="slug"
            value={slug}
            required
            maxLength={60}
            onChange={(e) => set(e.target.value)}
          />
          <small className="small">/menu/{slug}</small>
        </label>
        <label>
          Number of tables
          <input type="number" name="tables" min="1" max="80" required defaultValue="4" />
        </label>
        <label>
          Your name
          <input name="owner" autoComplete="name" maxLength={80} required />
        </label>
        <label>
          Email
          <input name="email" autoComplete="email" type="email" required />
        </label>
        <label>
          Password · at least 10 characters
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={200}
            required
          />
        </label>
        <p role="alert" className="problem">
          {issue}
        </p>
        <button className="do" disabled={busy}>
          {busy ? "Setting up…" : "Create café"}
        </button>
      </form>
      <Link href="/sign-in">Already have an account? Sign in</Link>
      <Link href="/book">Book setup</Link>
    </main>
  );
}
