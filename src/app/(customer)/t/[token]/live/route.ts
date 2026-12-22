import { cookies } from "next/headers";
import { readVisit } from "@/lib/guest";
import { GUEST_COOKIE } from "../guest-cookie";

/** The table's visit as it stands now. Phones ask for this while an order is on. */
export async function GET(_: Request, { params }: RouteContext<"/t/[token]/live">) {
  const guest = (await cookies()).get(GUEST_COOKIE)?.value;
  const { token } = await params;
  return Response.json(
    { visit: await readVisit(token, guest) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
