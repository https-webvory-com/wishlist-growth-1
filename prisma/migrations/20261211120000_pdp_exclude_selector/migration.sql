-- "Don't show the button inside": a CSS selector where the product page wishlist button is not added.
ALTER TABLE "Customization" ADD COLUMN "pdpExcludeSelector" TEXT NOT NULL DEFAULT '';
