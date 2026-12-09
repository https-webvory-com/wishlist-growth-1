-- Merchant's own wishlist icon (Appearance -> Product page -> Wishlist icon -> Your own):
-- small PNG/WebP/SVG images stored as data URLs; empty means "not uploaded".
ALTER TABLE "Customization" ADD COLUMN "customIconEmpty" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Customization" ADD COLUMN "customIconFilled" TEXT NOT NULL DEFAULT '';
