import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { addressOf, isAllowed } from "@/lib/limits";
import { SEAT_LASTS, takeSeat } from "@/lib/seat";
import { SEAT_COOKIE } from "../../table/seat-cookie";

/**
 * What a table's QR code opens. The link is swapped for a seat, kept in a cookie
 * only the server can read, and leaves the address bar at once, so a guest
 * can't pass the table on by sharing the page they are looking at.
 */
export async function GET(_: Request, { params }: RouteContext<"/t/[token]">) {
  const { token } = await params;
  if (!(await isAllowed("scan", addressOf(await headers())))) redirect("/t/wait");
  const jar = await cookies();
  const key = await takeSeat(token, jar.get(SEAT_COOKIE)?.value);
  if (!key) redirect("/t");
  jar.set(SEAT_COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Not "strict": some phones open a scanned link from another app.
    sameSite: "lax",
    path: "/",
    maxAge: SEAT_LASTS / 1000,
  });
  redirect("/table");
}
