// Which database to open. Keep this file free of imports: the Prisma config and
// the scripts in prisma/ read it too.

type Env = Record<string, string | undefined>;

/** Goes nowhere, on purpose. Its name is what shows up in the error. */
const NOWHERE = "postgresql://preview-database-url-is-not-set.invalid/none";

/** Neon has two addresses for one database, with and without "-pooler". */
const place = (url: string) => {
  const { hostname, port, pathname } = new URL(url);
  return `${hostname.replace("-pooler.", ".")}:${port || 5432}${pathname}`;
};

/**
 * A preview deployment is a branch nobody has reviewed yet, so it never opens
 * the café's real database. It has to be given one of its own, and until then
 * the pages that need a database say they can't load.
 */
export function databaseUrl(env: Env = process.env) {
  const { DATABASE_URL, PREVIEW_DATABASE_URL, VERCEL_ENV } = env;
  if (VERCEL_ENV !== "preview") return DATABASE_URL;
  if (!PREVIEW_DATABASE_URL) return NOWHERE;
  if (DATABASE_URL && place(DATABASE_URL) === place(PREVIEW_DATABASE_URL))
    throw new Error(
      "PREVIEW_DATABASE_URL is the same database as DATABASE_URL. Give previews their own.",
    );
  return PREVIEW_DATABASE_URL;
}

export const hasDatabase = (env: Env = process.env) => {
  const url = databaseUrl(env);
  return !!url && url !== NOWHERE;
};
