// Runs a café from the command line until the manager's screens exist.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import qrcode from "qrcode-generator";
import { databaseUrl } from "../src/lib/database.ts";
import { firstPassword, hashPassword } from "../src/lib/password.ts";
import { CODE_TURN, counterCode } from "../src/lib/presence.ts";

const HELP = `Usage: pnpm cafe <command> [--cafe name-in-its-menu-link]

  cards https://your-site.com   Write table-cards.html, to print: a QR code for each table
  code                          Show the counter code guests can use right now
  place 27.6781,85.3102 [150]   Set where the café is, and how many metres count as inside
  place off                     Forget the place, so every guest needs the counter code
  renew 4                       Give a table a new QR code; the old one stops working
  owner you@mail.com "Your name"  Let someone run the café from the staff screens`;

const args = process.argv.slice(2);
const flag = args.indexOf("--cafe");
const slug = flag < 0 ? "kiln-coffee-house" : args.splice(flag, 2)[1];
const [command, value, extra] = args;

const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};
if (!["cards", "code", "place", "renew", "owner"].includes(command)) stop(HELP);

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl() }),
});
const cafe = await prisma.restaurant.findUnique({
  where: { slug },
  include: { tables: { where: { isActive: true, number:{gt:0} }, orderBy: { number: "asc" } } },
});
if (!cafe) stop(`There is no café called "${slug}" in this database.`);
const { id, name, tables, counterKey } = cafe!;

const html = (text: string) =>
  text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function card(site: string, number: number, token: string) {
  const code = qrcode(0, "M");
  code.addData(new URL(`/t/${token}`, site).href);
  code.make();
  const size = code.getModuleCount();
  let path = "";
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  return `<section>
  <p>${html(name)}</p>
  <h1>Table ${number}</h1>
  <svg viewBox="-4 -4 ${size + 8} ${size + 8}" shape-rendering="crispEdges"><path d="${path}"/></svg>
  <p>Scan to order</p>
</section>`;
}

if (command === "cards") {
  const site = URL.canParse(value ?? "") ? value : stop("Add your site’s address, like: pnpm cafe cards https://your-site.com");
  const font = await readFile(new URL("../src/fonts/ysabeau.woff2", import.meta.url), "base64");
  await writeFile(
    "table-cards.html",
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Table cards, ${html(name)}</title>
<style>
@font-face { font-family: Ysabeau; font-weight: 300 600; src: url(data:font/woff2;base64,${font}) }
@page { size: A4; margin: 8mm }
* { margin: 0; print-color-adjust: exact; -webkit-print-color-adjust: exact }
body { display: grid; grid-template-columns: repeat(2, 92mm); gap: 5mm; justify-content: center; font: 500 5.5mm/1.2 Ysabeau, sans-serif }
section { display: flex; flex-direction: column; align-items: center; justify-content: space-between; box-sizing: border-box; height: 137mm; padding: 9mm 0 10mm; border-radius: 6mm; background: #45121f; color: #f4e9e4; break-inside: avoid }
h1 { font-size: 19mm; font-weight: 300; line-height: 1; letter-spacing: -.02em }
svg { width: 62mm; height: 62mm; border-radius: 4mm; background: #fff; fill: #2a0c13 }
</style>
${tables.map(({ number, qrToken }) => card(site!, number, qrToken)).join("\n")}
</html>
`,
  );
  console.log(`Wrote table-cards.html with ${tables.length} cards. Open it in a browser and print it.
Each code is a table's private link, so don't post it online.`);
}

if (command === "code") {
  const now = Date.now();
  const code = counterCode(counterKey, now);
  const left = Math.ceil((CODE_TURN - (now % CODE_TURN)) / 60000);
  console.log(`${code.slice(0, 3)} ${code.slice(3)}   (a new one in ${left} min; this one still works for 15 min after that)`);
}

if (command === "place") {
  if (value === "off") {
    await prisma.restaurant.update({ where: { id }, data: { latitude: null, longitude: null } });
    console.log(`${name} has no place now. Guests need the counter code to order.`);
  } else {
    const [latitude, longitude] = (value ?? "").split(",").map((n) => (n.trim() ? Number(n) : NaN));
    const radiusMetres = Number(extra ?? 150);
    if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180))
      stop("Write the place as latitude,longitude with no spaces, like: pnpm cafe place 27.6781,85.3102");
    if (!Number.isInteger(radiusMetres) || radiusMetres < 30 || radiusMetres > 2000)
      stop("The distance has to be between 30 and 2000 metres.");
    await prisma.restaurant.update({ where: { id }, data: { latitude, longitude, radiusMetres } });
    console.log(`Phones within ${radiusMetres} m of ${latitude}, ${longitude} can now order at ${name}.`);
  }
}

if (command === "renew") {
  const table = tables.find(({ number }) => number === Number(value));
  if (!table) stop(`${name} has no table ${value ?? ""}. Try: pnpm cafe renew 4`);
  await prisma.$transaction([
    prisma.cafeTable.update({ where: { id: table!.id }, data: { qrToken: randomUUID() } }),
    prisma.seat.deleteMany({ where: { tableId: table!.id } }),
  ]);
  console.log(`Table ${table!.number} has a new code. Print its card again with \`pnpm cafe cards\`.`);
}

if (command === "owner") {
  // The first person on the team. They add everyone else at /team.
  const email = (value ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !extra)
    stop('Write their email and name, like: pnpm cafe owner you@mail.com "Your name"');
  const password = firstPassword();
  const known = await prisma.user.findUnique({ where: { email }, include: { memberships: true } });
  if (known?.memberships.some((other) => other.restaurantId !== id))
    stop(`${email} already works at another café, so their password stays theirs. Add them at /team.`);
  const fresh = { name: extra, recoveryHash:null, passwordHash: await hashPassword(password), mustChoose: true };
  const user = await prisma.user.upsert({
    where: { email },
    create: { email, ...fresh },
    update: fresh,
  });
  await prisma.$transaction([
    prisma.staffSession.deleteMany({ where: { membership: { userId: user.id } } }),
    prisma.membership.upsert({
      where: { userId_restaurantId: { userId: user.id, restaurantId: id } },
      create: { userId: user.id, restaurantId: id, role: "OWNER" },
      update: { role: "OWNER" },
    }),
  ]);
  console.log(`${extra} is an owner of ${name}. They sign in at /staff with:

  ${email}
  ${password}

and choose a password of their own the first time.`);
}
await prisma.$disconnect();
