# CafeOS

Multi-tenant cafe and restaurant management SaaS. Product direction and
architecture: see `CafeOS_Project_Context.md`.

Status: the landing page, guest ordering, and the staff screens (kitchen, cashier,
ledger, team) are built. The menu, prices and tables are still edited in the
database.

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

## Landing page

`src/app/(marketing)/` tells the story of one order in nine chapters, with a live
3D scene that follows the scroll.

- `tour.ts` turns the scroll position into a chapter number and lays the page out
  for it. `landing.css` holds the two stages it is laid out on, wide and phone.
- `cup/` is the 3D scene (three.js), loaded once the page is up. `journey.ts` there
  says where everything is at any point in the story.
- `public/landing/stills/` has a picture of the scene for each chapter, placed by
  `stills.json`. The first shows until the 3D is ready, and all of them stand in for
  it where motion is reduced or there is no WebGL. After changing the scene, render
  them again from `cup/`, or the opening will jump when the live one takes over.
- The QR code on the table card opens `/menu`, which anyone can read but not order
  from, on whichever address the site is served from. In the stills it is
  `cafeos-xi.vercel.app`. Never put a real table's code on a public page.
- The figures and the sample order are in `sample.ts`.

## Guest ordering

Every table has a QR code of its own. To sit at one of the sample café's eight
tables, write their cards and open `table-cards.html`:

```bash
pnpm cafe cards http://localhost:3000
```

Scan one, or open the link in it on this computer. The first order asks for the
counter code, which `pnpm cafe code` shows.

To move the order along, open `/staff` in another browser. See
[Staff](#staff) for the first account.

### Only from inside the café

A printed code can be photographed, so scanning is not enough on its own.

1. The code's link (`/t/<secret>`) is swapped for a `Seat`: a random key in a cookie
   that only the server reads. The link leaves the address bar, so sharing the page
   shares nothing. A seat lasts six hours.
2. Before ordering, the phone has to be in the café: its location is within
   `radiusMetres` (checked again after 20 minutes, and never stored), or the guest
   enters the counter code, which changes every 15 minutes. Until then it sees only
   the menu, not what the table has ordered. Ten wrong codes in half an hour close
   that way in for the table.
3. When the bill is settled the seat is over, and ordering again takes a new scan.

The location comes from the guest's phone, and someone determined can fake it. For
the strictest setting use `pnpm cafe place off`, so that every table needs a code.

Setting a café up:

```bash
pnpm cafe place 27.6781,85.3102 150
pnpm cafe cards https://your-site.com
```

`pnpm cafe renew 4` gives a table a new code if the old one has got out. All of
these act on the database in `DATABASE_URL`.

How it works:

- `src/lib/menu.ts`: menu types and price rules, used by the browser and the server.
- `src/lib/seat.ts` and `src/lib/presence.ts`: who is at which table, and the proof
  that they are in the café. Nothing the browser says about its table is believed.
- `src/lib/guest.ts`: everything the server does for a guest. Prices are always
  recalculated here, and an order sent twice is saved once.
- `src/app/(customer)/table/`: the screens. Phones ask `live/` for changes every few
  seconds while an order is on.
- `stage.tsx` there is the table, seen from above. It stays on the page from the
  first screen to the last and only moves. `table.ts` works out where each plate
  goes, and `guest.css` turns that into pixels.
- Dish pictures (`MenuItem.imageUrl`) look best as a plate from above, cut to its
  edge on a transparent background, like the ones in `public/dishes/`. Any other
  photo is cropped to a circle, and a dish without one gets its name on a bare plate.
- A `Visit` is one party's stay at a table and holds all of their orders. It ends
  when a cashier closes the table.
- When an order should be ready is its slowest dish (`MenuItem.prepMinutes`) plus two
  minutes for each order in front. The kitchen can add five at a time.
- Veg and Spicy on the menu are `MenuItem.isVeg` and `isSpicy`.
- When a manager changes the menu, call `updateTag(menuTag(restaurantId))` so
  guests see it at once. Without that it takes up to a minute.

## Staff

Add the café's first owner, who is shown a password to sign in with at `/staff`:

```bash
pnpm cafe owner you@mail.com "Your name"
```

They add everyone else at `/team`.

| | Kitchen board | Tables and payments | Undo a payment, close unpaid | Team |
| --- | --- | --- | --- | --- |
| Kitchen | yes | | | |
| Cashier | serve and cancel | yes | | |
| Manager | yes | yes | yes | yes, except owners |
| Owner | yes | yes | yes | yes |

- `src/lib/roles.ts` has these rules. Every function in `kitchen.ts`, `till.ts` and
  `team.ts` checks them itself and only ever looks inside the person's own café.
- A sign-in lasts 16 hours. Passwords are kept as scrypt hashes, and sessions as
  hashes of the key in the cookie.
- **CafeOS doesn't move any money.** The café takes cash, or a transfer to its own
  eSewa or Khalti, and the cashier records it. A transfer needs its transaction code,
  and a code can only be used once.
- The ledger is never edited. Undoing a payment adds a second row that takes it back,
  with a name and a reason.

## Privacy and limits

- `src/lib/retention.ts` erases what could point to a guest 30 days after a visit's
  last order: which phone ordered, notes, and names given on a bill. Sales and
  payments stay. Vercel calls `/api/retention` every night, and
  `src/app/(customer)/privacy/page.tsx` tells guests about it, so change them together.
- `src/lib/limits.ts` limits scans, orders, bill requests, counter codes and sign-ins.
- The visitor counter is only on the landing page. Guests, staff and the landing page
  each have a root layout of their own, and `next.config.ts` makes the browser refuse
  the counter anywhere but `/`.

## Deploying

On Vercel, set:

| Variable | Where | What |
| --- | --- | --- |
| `DATABASE_URL` | Production | The café's database |
| `PREVIEW_DATABASE_URL` | Preview | A different database, such as a Neon branch |
| `CRON_SECRET` | Production | Long random text; without it nothing is erased |

Previews never open `DATABASE_URL`. Their build brings their own database up to date
and adds the sample café. Without `PREVIEW_DATABASE_URL` they build, but have no
database. Production isn't migrated by a build: run `pnpm db:deploy` first.

## Tests

`pnpm test` needs nothing. The other two need a database with "test" in its name in
`TEST_DATABASE_URL`, brought up to date once with
`DATABASE_URL=$TEST_DATABASE_URL pnpm db:deploy`.

- `pnpm test`: prices, bills, splits, times
- `pnpm test:db`: orders, payments, roles, limits and retention against Postgres
- `pnpm test:e2e`: guests, kitchen and cashier in a real browser, on a phone and a
  computer, with accessibility checks. Run `pnpm build` first, and the first time
  `pnpm exec playwright install chromium`.

GitHub runs all of them on every pull request (`.github/workflows/ci.yml`).

## Routes

- `/`: marketing landing page
- `/menu/[cafe]`: a café's menu for anyone to read (`/menu` opens the sample café's)
- `/t/[token]`: what a table's QR code opens; it leads to `/table`
- `/table`: guest ordering, for phones with a seat
- `/privacy`: what is kept about guests
- `/staff`: opens the right one of `/kitchen`, `/cashier`, `/ledger` and `/team`

## Scripts

- `pnpm dev` / `pnpm build` / `pnpm start`
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:db`, `pnpm test:e2e`
- `pnpm db:validate`, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:deploy`, `pnpm db:seed`, `pnpm db:studio`
- `pnpm cafe`: table cards, counter code, the café's place and its owners
