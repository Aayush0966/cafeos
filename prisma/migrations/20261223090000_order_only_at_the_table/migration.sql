-- AlterTable
ALTER TABLE "CafeTable" ADD COLUMN     "codeTries" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "codeTriesFrom" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "counterKey" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "radiusMetres" INTEGER NOT NULL DEFAULT 150;

-- The app makes the key for new cafés; the default was only for those already here.
ALTER TABLE "Restaurant" ALTER COLUMN "counterKey" DROP DEFAULT;

-- The sample café's links could be guessed, and one was on the public website.
-- `pnpm cafe cards` prints the new ones.
UPDATE "CafeTable" SET "qrToken" = gen_random_uuid()::text WHERE "qrToken" LIKE 'kiln-table-%';

-- CreateTable
CREATE TABLE "Seat" (
    "id" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "joinedAt" TIMESTAMP(3),
    "hereUntil" TIMESTAMP(3),

    CONSTRAINT "Seat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Seat_keyHash_key" ON "Seat"("keyHash");

-- CreateIndex
CREATE INDEX "Seat_tableId_createdAt_idx" ON "Seat"("tableId", "createdAt");

-- CreateIndex
CREATE INDEX "Seat_restaurantId_idx" ON "Seat"("restaurantId");

-- AddForeignKey
ALTER TABLE "Seat" ADD CONSTRAINT "Seat_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seat" ADD CONSTRAINT "Seat_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "CafeTable"("id") ON DELETE CASCADE ON UPDATE CASCADE;
