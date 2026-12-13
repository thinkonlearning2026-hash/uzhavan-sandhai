// One-off maintenance script: wipe the current product catalog so only
// hand-approved products remain. Run with:  node scripts/clear-catalog.cjs
//
// For each product it tries a real hard-delete (which also removes its
// variants and any wishlist entries via cascade). That delete is blocked
// by the database whenever the product (or one of its variants) has ever
// appeared in a real order (OrderItem has no cascade from Product/Variant,
// on purpose, so order history is never silently destroyed). When that
// happens, this falls back to deactivating the product and its variants
// (isActive = false) instead, so it still disappears from the storefront
// without touching order history.
//
// Inventory/stock-movement rows are cleared up front, outside of (and
// before) the delete attempt — not wrapped in the same transaction, so a
// blocked delete can never roll that cleanup back. Runs against every
// product regardless of isActive, so it's safe (and useful) to run again
// — it'll finish cleaning up anything an earlier run only deactivated.

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const products = await prisma.product.findMany({
    select: { id: true, name: true, isActive: true },
    orderBy: { name: 'asc' },
  });

  console.log(`Found ${products.length} products.\n`);

  let deleted = 0;
  let deactivated = 0;

  for (const p of products) {
    const inventories = await prisma.storeInventory.findMany({
      where: { productId: p.id },
      select: { id: true },
    });
    const inventoryIds = inventories.map((i) => i.id);
    if (inventoryIds.length) {
      await prisma.stockMovement.deleteMany({ where: { inventoryId: { in: inventoryIds } } });
      await prisma.storeInventory.deleteMany({ where: { productId: p.id } });
    }

    try {
      // Cascades to this product's variants and any wishlist entries.
      await prisma.product.delete({ where: { id: p.id } });
      deleted++;
      console.log(`DELETED      ${p.name}`);
    } catch (err) {
      await prisma.product.update({ where: { id: p.id }, data: { isActive: false } });
      await prisma.productVariant.updateMany({ where: { productId: p.id }, data: { isActive: false } });
      deactivated++;
      console.log(`DEACTIVATED  ${p.name}  (has order history, can't hard-delete)`);
    }
  }

  console.log(`\nDone. Hard-deleted: ${deleted}. Deactivated instead: ${deactivated}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
