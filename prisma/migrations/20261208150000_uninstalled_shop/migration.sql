-- Stores that uninstalled the app; their data is kept until shop/redact (see app/utils/privacy.server.js).
CREATE TABLE "UninstalledShop" (
    "shop" TEXT NOT NULL,
    "uninstalledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UninstalledShop_pkey" PRIMARY KEY ("shop")
);

CREATE INDEX "UninstalledShop_uninstalledAt_idx" ON "UninstalledShop"("uninstalledAt");
