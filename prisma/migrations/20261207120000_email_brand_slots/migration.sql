-- Extra email brand slots: more header links, footer links and two social platforms.
ALTER TABLE "Settings" ADD COLUMN "headerNav5Label" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "headerNav5Url" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "headerNav6Label" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "headerNav6Url" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "footerNav4Label" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "footerNav4Url" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "footerNav5Label" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "footerNav5Url" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "emailSocialTiktok" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Settings" ADD COLUMN "emailSocialLinkedin" TEXT NOT NULL DEFAULT '';
