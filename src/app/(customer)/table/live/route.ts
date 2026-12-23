import { readTable } from "@/lib/guest";
import { mySeat } from "../seat-cookie";

/** The table as it stands now. Phones ask for this while an order is on. */
export async function GET() {
  const seat = await mySeat();
  return Response.json(
    { view: seat && (await readTable(seat)) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
