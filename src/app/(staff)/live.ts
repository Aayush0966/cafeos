import { mayPoll } from "@/lib/limits";
import { NotAllowed, type Staff } from "@/lib/staff";
import { me } from "./session";

/** Answers a board asking how things stand now. */
export async function live<T>(read: (staff: Staff) => Promise<T>) {
  const staff = await me();
  if (!staff) return new Response(null, { status: 401 });
  if (!mayPoll(staff.sessionId)) return new Response(null, { status: 429 });
  try {
    return Response.json(await read(staff), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof NotAllowed) return new Response(null, { status: 401 });
    throw error;
  }
}
