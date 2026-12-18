-- Product views are stored as daily totals (per store, and per variant) instead of one
-- Analytics row per view. Existing VIEW rows are moved in by the scheduled jobs process.
-- CreateTable
CREATE TABLE "ProductViewDay" (
    "shop" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductViewDay_pkey" PRIMARY KEY ("shop","day")
);

-- CreateTable
CREATE TABLE "VariantViewDay" (
    "shop" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VariantViewDay_pkey" PRIMARY KEY ("shop","variantId","day")
);

-- CreateIndex
CREATE INDEX "VariantViewDay_day_idx" ON "VariantViewDay" USING BRIN ("day");

