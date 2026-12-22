# CafeOS

Multi-tenant cafe and restaurant management SaaS. Product direction and
architecture: see `CafeOS_Project_Context.md`.

Status: the landing page and guest ordering are built. The kitchen, cashier and
manager screens are still placeholders.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- PostgreSQL + Prisma ORM
- pnpm

## Setup

```bash
pnpm install
cp .env.example .env   # then set a real DATABASE_URL (Neon or local Postgres)
pnpm db:generate
pnpm db:migrate        # creates tables once DATABASE_URL points at a real DB
pnpm db:seed           # adds the sample café, Kiln Coffee House, or its missing pictures
pnpm dev
```

The scripts in `prisma/` run as TypeScript directly, which needs Node 22.18 or
newer. On a hosted database, use `pnpm db:deploy` instead of `pnpm db:migrate`.

## Guest ordering

Open http://localhost:3000/t/kiln-table-4 to sit at a sample table. The sample café
has eight, `kiln-table-1` to `kiln-table-8`. The last part of the link is the
table's `qrToken`, which is what its QR code points to, and the number on the
screen is the table's own.

There is no kitchen or cashier screen yet, so orders stay at "We've got your
order". To see the rest, run this in a second terminal. It moves the sample
café's orders along and settles bills that guests ask for:

```bash
pnpm demo:kitchen
```

How it works:

- `src/lib/menu.ts`: menu types and price rules, used by the browser and the server.
- `src/lib/guest.ts`: everything the server does for a guest. Prices are always
  recalculated here, and an order sent twice is saved once.
- `src/app/(customer)/t/[token]/`: the screens. Phones ask `live/` for changes
  every few seconds while an order is on.
- `stage.tsx` there is the table, seen from above. It stays on the page from the
  first screen to the last and only moves. `table.ts` works out where each plate
  goes, and `guest.css` turns that into pixels.
- Dish pictures (`MenuItem.imageUrl`) look best as a plate from above, cut to its
  edge on a transparent background, like the ones in `public/dishes/`. Any other
  photo is cropped to a circle, and a dish without one gets its name on a bare plate.
- A `Visit` is one party's stay at a table and holds all of their orders. The
  cashier screen should close it by setting `closedAt` and clearing `openTableId`.
- When a manager changes the menu, call `updateTag(menuTag(restaurantId))` so
  guests see it at once. Without that it takes up to a minute.

## Routes

- `/` — marketing landing page
- `/t/[token]` — guest ordering at one table (`/menu` opens the sample table)
- `/kitchen` — kitchen display (placeholder)
- `/cashier` — cashier / POS (placeholder)
- `/dashboard` — restaurant manager dashboard (placeholder)

## Scripts

- `pnpm dev` / `pnpm build` / `pnpm start`
- `pnpm typecheck`, `pnpm lint`, `pnpm test`
- `pnpm db:validate`, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:deploy`, `pnpm db:seed`, `pnpm db:studio`
- `pnpm demo:kitchen`
