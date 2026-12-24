// Runs before every build on Vercel, and only does something for a preview:
// brings the previews' own database up to date and fills it with the sample
// café. databaseUrl() refuses to hand a preview the real one.
import { execFileSync } from "node:child_process";
import { hasDatabase } from "../src/lib/database.ts";

if (process.env.VERCEL_ENV === "preview") {
  if (hasDatabase()) {
    for (const step of [
      ["generate"],
      ["migrate", "deploy"],
      ["db", "seed"],
    ])
      execFileSync("pnpm", ["exec", "prisma", ...step], { stdio: "inherit" });
  } else {
    console.log("PREVIEW_DATABASE_URL isn’t set, so this preview has no database.");
  }
}
