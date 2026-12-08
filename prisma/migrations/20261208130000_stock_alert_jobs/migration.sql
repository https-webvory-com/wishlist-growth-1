-- Sold out / low stock / back in stock alerts are queued by the product webhook and sent by
-- the background worker (app/utils/stock-alerts.server.js).
CREATE TABLE "StockAlertJob" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "variantTitle" TEXT NOT NULL DEFAULT '',
    "handle" TEXT NOT NULL,
    "image" TEXT NOT NULL DEFAULT '',
    "price" DOUBLE PRECISION,
    "inventory" INTEGER NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedUntil" TIMESTAMP(3),
    "klaviyoSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockAlertJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StockAlertJob_itemId_eventType_key" ON "StockAlertJob"("itemId", "eventType");

CREATE INDEX "StockAlertJob_shop_nextAttemptAt_idx" ON "StockAlertJob"("shop", "nextAttemptAt");

ALTER TABLE "StockAlertJob" ADD CONSTRAINT "StockAlertJob_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "WishlistItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
