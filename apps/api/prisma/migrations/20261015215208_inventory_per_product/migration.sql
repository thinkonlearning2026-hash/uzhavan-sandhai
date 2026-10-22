-- Stock moves from per-variant to per-product: a shop has one pile of
-- tomatoes, not a separately-counted pile per pack size. OrderItem gets a
-- productId + baseQty snapshot (backfilled below) so historical
-- restock/return math never depends on a variant's current unitQty.

-- --- OrderItem: add + backfill productId/baseQty, then require them ---
ALTER TABLE "OrderItem" ADD COLUMN "productId" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "baseQty" DECIMAL(12,3);

UPDATE "OrderItem" oi
SET "productId" = pv."productId",
    "baseQty" = oi."qty" * pv."unitQty"
FROM "ProductVariant" pv
WHERE pv.id = oi."variantId";

ALTER TABLE "OrderItem" ALTER COLUMN "productId" SET NOT NULL;
ALTER TABLE "OrderItem" ALTER COLUMN "baseQty" SET NOT NULL;

ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON UPDATE CASCADE ON DELETE RESTRICT;

-- --- StoreInventory: variantId -> productId ---
-- This project has no live store yet — every row here is seed/demo data,
-- not real stock history — so there's nothing meaningful to aggregate
-- across a per-variant -> per-product collapse (merging e.g. "500g: 50"
-- and "1kg: 50" into one product row isn't a real physical quantity).
-- Dropped and reseeded instead, same for the movements that reference them.
DELETE FROM "StockMovement" WHERE "inventoryId" IN (SELECT id FROM "StoreInventory");
DELETE FROM "StoreInventory";

ALTER TABLE "StoreInventory" DROP CONSTRAINT "StoreInventory_variantId_fkey";
DROP INDEX "StoreInventory_storeId_variantId_key";
ALTER TABLE "StoreInventory" DROP COLUMN "variantId";
ALTER TABLE "StoreInventory" ADD COLUMN "productId" TEXT NOT NULL;

ALTER TABLE "StoreInventory" ADD CONSTRAINT "StoreInventory_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE "StoreInventory" ADD CONSTRAINT "StoreInventory_storeId_productId_key"
  UNIQUE ("storeId", "productId");
