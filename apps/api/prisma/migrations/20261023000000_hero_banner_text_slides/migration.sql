-- A hero slide can now be a text-only design, not just a photo
ALTER TABLE "HeroBanner" ALTER COLUMN "imageUrl" DROP NOT NULL;
ALTER TABLE "HeroBanner" ADD COLUMN "title" TEXT;
ALTER TABLE "HeroBanner" ADD COLUMN "subtitle" TEXT;
ALTER TABLE "HeroBanner" ADD COLUMN "bgColor" TEXT;
