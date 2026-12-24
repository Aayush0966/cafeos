"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { may, ROLE_NAMES, type Role, type Task } from "@/lib/roles";
import { goToCafe, leave } from "./actions";

const SCREENS: [string, string, Task][] = [
  ["/manage", "Manage", "team"],
  ["/kitchen", "Kitchen", "cook"],
  ["/cashier", "Cashier", "settle"],
  ["/history", "History", "settle"],
  ["/ledger", "Ledger", "settle"],
  ["/team", "Team", "team"],
];

export function Bar({
  name,
  role,
  cafe,
  membershipId,
  cafes,
}: {
  name: string;
  role: Role;
  cafe: string;
  membershipId: string;
  cafes: { id: string; name: string }[];
}) {
  const path = usePathname();
  const screens = SCREENS.filter(([, , task]) => may(role, task));
  return (
    <header className="bar">
      {cafes.length > 1 ? (
        <select
          aria-label="Café"
          value={membershipId}
          onChange={(event) => goToCafe(event.target.value)}
        >
          {cafes.map((other) => (
            <option key={other.id} value={other.id}>
              {other.name}
            </option>
          ))}
        </select>
      ) : (
        <p className="bar-cafe">{cafe}</p>
      )}
      {screens.length > 1 && (
        <nav aria-label="Screens">
          {screens.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      )}
      <details className="who">
        <summary>{name}</summary>
        <div>
          <p>{ROLE_NAMES[role]}</p>
          <Link href="/password">Password & recovery</Link>
          <form action={leave}>
            <button>Sign out</button>
          </form>
        </div>
      </details>
    </header>
  );
}
