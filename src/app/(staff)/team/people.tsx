"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { mayGive, ROLE_NAMES, ROLES, type Role } from "@/lib/roles";
import type { Member, TeamProblem } from "@/lib/team";
import { addMember, removeMember, resetPassword, setRole } from "../actions";
import { Dialog, goOut, Sure, UNREACHED } from "../parts";

const DOES: Record<Role, string> = {
  OWNER: "Everything, and says who the owners are",
  MANAGER: "Everything, and can undo payments",
  KITCHEN: "The kitchen board and what’s sold out",
  CASHIER: "Tables, payments and the ledger",
};
const PROBLEMS: Record<TeamProblem, string> = {
  invalid: "Fill in a name and a real email address.",
  there: "That person is already on the team.",
  refused: "Only an owner can do that.",
  elsewhere: "They also work at another café, so only they can change their password.",
  gone: "They aren’t on the team any more.",
};
/** Shown once: it isn't stored anywhere it could be read again. */
type News = { name: string; email: string; password: string | null };

export function People({ team, myRole }: { team: Member[]; myRole: Role }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [news, setNews] = useState<News | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const roles = ROLES.filter((role) => mayGive(myRole, role));

  async function run<T>(act: () => Promise<T | "out">, then: (result: T) => TeamProblem | null) {
    setProblem(null);
    try {
      const result = await act();
      if (result === "out") return goOut();
      const wrong = then(result as T);
      if (wrong) setProblem(PROBLEMS[wrong]);
      router.refresh();
    } catch {
      setProblem(UNREACHED);
    }
  }

  return (
    <main className="team">
      <header>
        <h1>Team</h1>
        <button className="do" onClick={() => setAdding(true)}>
          Add someone
        </button>
      </header>
      <p className="problem" role="alert">
        {!adding && problem}
      </p>
      <ul>
        {team.map((member) => (
          <li key={member.id}>
            <p>
              <b>
                {member.name}
                {member.isMe && " (you)"}
              </b>
              <small>
                {member.email}
                {member.waiting && ". Hasn’t chosen a password yet"}
              </small>
            </p>
            {member.editable ? (
              <div className="member-more">
                <select
                  aria-label={`What ${member.name} does`}
                  value={member.role}
                  onChange={(event) =>
                    run(
                      () => setRole(member.id, event.target.value),
                      (wrong) => wrong,
                    )
                  }
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_NAMES[role]}
                    </option>
                  ))}
                </select>
                <Sure
                  ask="Tap again for a new password"
                  onSure={() =>
                    run(
                      () => resetPassword(member.id),
                      (result) => {
                        if ("problem" in result) return result.problem;
                        setNews({ ...member, password: result.password });
                        return null;
                      },
                    )
                  }
                >
                  New password
                </Sure>
                <Sure
                  ask={`Tap again to remove ${member.name}`}
                  onSure={() =>
                    run(
                      () => removeMember(member.id),
                      (wrong) => wrong,
                    )
                  }
                >
                  Remove
                </Sure>
              </div>
            ) : (
              <span>{ROLE_NAMES[member.role]}</span>
            )}
          </li>
        ))}
      </ul>
      {adding && (
        <Dialog title="Add someone" onClose={() => setAdding(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const read = (name: string) => String(form.get(name) ?? "");
              const person = { name: read("name"), email: read("email"), role: read("role") };
              run(
                () => addMember(person),
                (result) => {
                  if ("problem" in result) return result.problem;
                  setAdding(false);
                  setNews({ ...person, password: result.password });
                  return null;
                },
              );
            }}
          >
            <label>
              Name
              <input name="name" required maxLength={60} autoFocus autoComplete="off" />
            </label>
            <label>
              Email
              <input name="email" type="email" required autoComplete="off" />
            </label>
            <fieldset className="roles">
              <legend>What they do</legend>
              {roles.toReversed().map((role, i) => (
                <label key={role}>
                  <input type="radio" name="role" value={role} defaultChecked={!i} />
                  <span>
                    {ROLE_NAMES[role]}
                    <small>{DOES[role]}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            <p className="problem" role="alert">
              {problem}
            </p>
            <button className="do">Add to the team</button>
          </form>
        </Dialog>
      )}
      {news && (
        <Dialog title={news.name} onClose={() => setNews(null)}>
          {news.password ? (
            <>
              <p>
                Give them this password. It’s shown only now, and they choose their own when they
                first sign in as {news.email}.
              </p>
              <p className="sum given">{news.password}</p>
            </>
          ) : (
            <p>
              They already use CafeOS at another café, so they sign in as {news.email} with the
              password they have.
            </p>
          )}
        </Dialog>
      )}
    </main>
  );
}
