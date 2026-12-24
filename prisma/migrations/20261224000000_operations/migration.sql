ALTER TABLE "Restaurant" ADD COLUMN "billingNote" TEXT,
ADD COLUMN "plan" TEXT NOT NULL DEFAULT 'Trial',
ADD COLUMN "serviceBps" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "taxBps" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Order" ADD COLUMN "discountBps" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "serviceBps" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "taxBps" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "StockItem" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "minimum" INTEGER NOT NULL,
    CONSTRAINT "StockItem_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CafeEvent" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CafeEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StockItem_restaurantId_name_key" ON "StockItem"("restaurantId", "name");
CREATE INDEX "CafeEvent_restaurantId_createdAt_idx" ON "CafeEvent"("restaurantId", "createdAt");
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CafeEvent" ADD CONSTRAINT "CafeEvent_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
