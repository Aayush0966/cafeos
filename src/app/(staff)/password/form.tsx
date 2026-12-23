"use client";

import Link from "next/link";
import { useActionState } from "react";
import { leave, newPassword } from "../actions";

export function NewPassword({
  email,
  least,
  first,
  back,
}: {
  email: string;
  least: number;
  first: boolean;
  back: string | null;
}) {
  const [problem, send, busy] = useActionState(newPassword, null);
  const PROBLEMS = {
    wrong: first ? "That isn’t the password you were given." : "That isn’t your password now.",
    short: `Use at least ${least} characters.`,
    same: "Choose something else: not the old password, and not your email.",
    wait: "Too many tries. Wait a quarter of an hour.",
  };
  return (
    <>
      <form action={send}>
        <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
        <label>
          {first ? "The password you were given" : "Your password now"}
          <input
            name="current"
            type="password"
            autoComplete="current-password"
            required
            autoFocus
          />
        </label>
        <label>
          New password, at least {least} characters
          <input
            name="next"
            type="password"
            autoComplete="new-password"
            minLength={least}
            required
          />
        </label>
        <p className="problem" role="alert">
          {problem && PROBLEMS[problem]}
        </p>
        <button className="do" disabled={busy}>
          {busy ? "Saving" : "Save password"}
        </button>
      </form>
      {back ? (
        <Link className="plain" href={back}>
          Back
        </Link>
      ) : (
        <form action={leave}>
          <button className="plain">Sign out</button>
        </form>
      )}
    </>
  );
}
