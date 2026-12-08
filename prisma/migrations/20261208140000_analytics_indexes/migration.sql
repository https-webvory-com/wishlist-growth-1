-- Faster plan limit counts, dashboard and reports (shop + event type + date range).
CREATE INDEX IF NOT EXISTS "Analytics_shop_eventType_createdAt_idx" ON "Analytics"("shop", "eventType", "createdAt");

-- Faster "was this saved item bought?" checks (reminders, alerts) and per-wishlist purchases.
CREATE INDEX IF NOT EXISTS "Analytics_wishlistId_variantId_eventType_idx" ON "Analytics"("wishlistId", "variantId", "eventType");
