-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cashierId" TEXT;

-- CreateIndex
CREATE INDEX "Order_cashierId_placedAt_idx" ON "Order"("cashierId", "placedAt");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
