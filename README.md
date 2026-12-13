# CafeOS

Multi-tenant cafe and restaurant management SaaS. Product direction and
architecture: see `CafeOS_Project_Context.md`.

Status: project setup only. Placeholder routes, starter Prisma schema, no
features built yet.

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
pnpm dev
```

## Routes (placeholders)

- `/` — marketing landing page
- `/menu` — customer QR menu
- `/kitchen` — kitchen display
- `/cashier` — cashier / POS
- `/dashboard` — restaurant manager dashboard

## Scripts

- `pnpm dev` / `pnpm build` / `pnpm start`
- `pnpm typecheck`, `pnpm lint`
- `pnpm db:validate`, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:studio`
