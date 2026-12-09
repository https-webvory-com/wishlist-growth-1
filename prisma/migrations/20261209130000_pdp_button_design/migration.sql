-- Product page wishlist button design: icon, type, style, position and the saved-by count.
ALTER TABLE "Customization" ADD COLUMN "wishlistIcon" TEXT NOT NULL DEFAULT 'heart';
ALTER TABLE "Customization" ADD COLUMN "pdpBtnType" TEXT NOT NULL DEFAULT 'icon_text';
ALTER TABLE "Customization" ADD COLUMN "pdpBtnStyle" TEXT NOT NULL DEFAULT 'solid';
ALTER TABLE "Customization" ADD COLUMN "pdpBtnPosition" TEXT NOT NULL DEFAULT 'below';
ALTER TABLE "Customization" ADD COLUMN "pdpShowSaveCount" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Customization" ADD COLUMN "pdpSaveCountMin" INTEGER NOT NULL DEFAULT 5;
