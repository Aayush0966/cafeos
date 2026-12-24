import { Suspense } from "react";
import Link from "next/link";
import { inviteConfigured, inviteMatches } from "@/lib/invite";
import { Waiting } from "../parts";
import { StartForm } from "./form";

export default function Start({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  return (
    <Suspense fallback={<Waiting />}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

async function Gate({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const { invite } = await searchParams;
  const code = typeof invite === "string" ? invite : "";
  if (!inviteConfigured() || !inviteMatches(code))
    return (
      <main className="door">
        <Link href="/">CafeOS</Link>
        <h1>Setup is by invitation</h1>
        <p>
          Owner signup is closed. CafeOS is set up with each café, and /start
          only opens with a valid invite code.
        </p>
        <Link className="do" href="/book">
          Book setup
        </Link>
        <Link href="/demo">Try demo</Link>
      </main>
    );
  return <StartForm invite={code} />;
}
