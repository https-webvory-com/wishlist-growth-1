-- Price drop digest: price drops wait here and go out as one email per shopper.
CREATE TABLE "PriceDropDigestItem" (
  "id" TEXT NOT NULL,
  "shop" TEXT NOT NULL,
  "wishlistId" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "variantTitle" TEXT NOT NULL DEFAULT '',
  "handle" TEXT NOT NULL,
  "image" TEXT NOT NULL DEFAULT '',
  "oldPrice" DOUBLE PRECISION NOT NULL,
  "newPrice" DOUBLE PRECISION NOT NULL,
  "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PriceDropDigestItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PriceDropDigestItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "WishlistItem"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PriceDropDigestItem_itemId_key" ON "PriceDropDigestItem"("itemId");
CREATE INDEX "PriceDropDigestItem_shop_queuedAt_idx" ON "PriceDropDigestItem"("shop", "queuedAt");
CREATE INDEX "PriceDropDigestItem_wishlistId_idx" ON "PriceDropDigestItem"("wishlistId");

-- When the shopper's last price drop digest went out (at most one a day).
ALTER TABLE "Wishlist" ADD COLUMN "priceDropDigestAt" TIMESTAMP(3);
