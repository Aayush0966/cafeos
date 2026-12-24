ALTER TABLE "Restaurant" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Restaurant" SET "isDemo" = true WHERE "slug" = 'kiln-coffee-house';
