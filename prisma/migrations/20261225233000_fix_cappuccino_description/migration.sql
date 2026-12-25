-- Fix the Cappuccino description typo in the demo menu. The seed file was
-- fixed too; this carries the correction to databases that already seeded.
-- Not applied yet: run `pnpm db:deploy` after this lands to carry it to live.
UPDATE "MenuItem" SET "description" = 'Double espresso under thick, silky foam' WHERE "name" = 'Cappuccino' AND "description" = 'Double espresso under close, silky foam';
