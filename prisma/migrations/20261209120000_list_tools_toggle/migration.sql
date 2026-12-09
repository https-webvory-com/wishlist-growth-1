-- Wishlist page "Manage lists, gifts & compare" button: off unless the merchant turns it on.
ALTER TABLE "Customization" ADD COLUMN "listToolsEnabled" BOOLEAN NOT NULL DEFAULT false;
