CREATE TYPE "BroadcastAudience" AS ENUM ('ALL', 'REPEAT', 'WINBACK', 'CATEGORY');
CREATE TYPE "BroadcastStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

CREATE TABLE "Broadcast" (
  "id" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "imageUrl" TEXT,
  "audience" "BroadcastAudience" NOT NULL,
  "categoryId" TEXT,
  "scheduledAt" TIMESTAMP(3),
  "status" "BroadcastStatus" NOT NULL DEFAULT 'PENDING',
  "sentAt" TIMESTAMP(3),
  "recipientCount" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" TEXT NOT NULL,
  CONSTRAINT "Broadcast_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Broadcast_status_scheduledAt_idx" ON "Broadcast"("status", "scheduledAt");

ALTER TABLE "Broadcast" ADD CONSTRAINT "Broadcast_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Broadcast" ADD CONSTRAINT "Broadcast_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
