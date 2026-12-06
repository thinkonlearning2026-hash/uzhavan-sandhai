-- Home banners can now also be small promo tiles, with an optional tap target
ALTER TABLE "HeroBanner" ADD COLUMN "placement" TEXT NOT NULL DEFAULT 'HERO';
ALTER TABLE "HeroBanner" ADD COLUMN "tag" TEXT;
ALTER TABLE "HeroBanner" ADD COLUMN "linkType" TEXT;
ALTER TABLE "HeroBanner" ADD COLUMN "linkValue" TEXT;
DROP INDEX IF EXISTS "HeroBanner_storeId_sortOrder_idx";
CREATE INDEX "HeroBanner_storeId_placement_sortOrder_idx" ON "HeroBanner"("storeId", "placement", "sortOrder");
