import assert from "node:assert/strict";
import test from "node:test";
import { databaseUrl, hasDatabase } from "../../src/lib/database.ts";

const DATABASE_URL = "postgresql://u:p@ep-real-1-pooler.neon.tech/cafeos";

test("a preview never opens the real database", () => {
  const env = { VERCEL_ENV: "preview", DATABASE_URL };
  assert.ok(!databaseUrl(env)!.includes("ep-real-1"));
  assert.equal(hasDatabase(env), false);
  const other = "postgresql://u:p@ep-branch-2-pooler.neon.tech/cafeos";
  assert.equal(databaseUrl({ ...env, PREVIEW_DATABASE_URL: other }), other);
});

test("the same database under Neon’s other address is refused too", () => {
  const same = "postgresql://other:p@ep-real-1.neon.tech:5432/cafeos?sslmode=require";
  assert.throws(() =>
    databaseUrl({ VERCEL_ENV: "preview", DATABASE_URL, PREVIEW_DATABASE_URL: same }),
  );
});

test("everywhere else uses DATABASE_URL", () => {
  assert.equal(
    databaseUrl({ VERCEL_ENV: "production", DATABASE_URL, PREVIEW_DATABASE_URL: "x" }),
    DATABASE_URL,
  );
  assert.equal(databaseUrl({ DATABASE_URL }), DATABASE_URL);
});
