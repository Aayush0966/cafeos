import { readTable } from "@/lib/guest";
import { mayPoll } from "@/lib/limits";
import { mySeat } from "../seat-cookie";

/** The table as it stands now. Phones ask for this while an order is on. */
export async function GET() {
  const seat = await mySeat();
  if (seat && !mayPoll(seat.id)) return new Response(null, { status: 429 });
  return Response.json(
    { view: seat && (await readTable(seat)) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
