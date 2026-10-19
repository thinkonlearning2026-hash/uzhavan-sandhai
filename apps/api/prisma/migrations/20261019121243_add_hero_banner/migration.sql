CREATE TABLE "HeroBanner" (
  "id" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "imageUrl" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HeroBanner_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HeroBanner_storeId_sortOrder_idx" ON "HeroBanner"("storeId", "sortOrder");

ALTER TABLE "HeroBanner" ADD CONSTRAINT "HeroBanner_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
