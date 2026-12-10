-- New stores get a black header heart, which is visible on the usual white header.
-- Existing rows keep the colour the merchant already has.
ALTER TABLE "Customization" ALTER COLUMN "headerIconColor" SET DEFAULT '#000000';
