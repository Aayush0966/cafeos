"use client";

import { useActionState, useState } from "react";
import { enterCafe } from "../actions";

const PROBLEMS = {
  wrong: "That email and password don’t go together.",
  wait: "Too many tries. Wait a quarter of an hour, or ask a manager for a new password.",
};

export function SignIn() {
  const [problem, send, busy] = useActionState(enterCafe, null);
  // Kept here, because React empties a form once it is sent.
  const [email, setEmail] = useState("");
  return (
    <form action={send}>
      <label>
        Email
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <p className="problem" role="alert">
        {problem && PROBLEMS[problem]}
      </p>
      <button className="do" disabled={busy}>
        {busy ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}
