import { createHash, timingSafeEqual } from "node:crypto";
import { forget } from "@/lib/retention";

const digest = (text: string) => createHash("sha256").update(text).digest();

/** Vercel calls this every night (vercel.json), with CRON_SECRET to show it's Vercel. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const sent = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(sent), digest(`Bearer ${secret}`)))
    return new Response(null, { status: 401 });
  return Response.json(await forget());
}
