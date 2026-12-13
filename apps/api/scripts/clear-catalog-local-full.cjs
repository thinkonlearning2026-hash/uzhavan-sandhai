// LOCAL-ONLY maintenance script: fully wipes every product, including
// whatever test orders/returns reference it, so the Products/Inventory/
// Daily Prices tabs end up genuinely empty rather than full of
// deactivated leftovers. This is NOT the script to run against the VPS
// - it destroys order history on purpose, which is fine for throwaway
// local test data and never fine for a live shop's real sales records.
// Refuses to run unless DATABASE_URL clearly points at localhost.
//
// Run with:  node --env-file=.env scripts/clear-catalog-local-full.cjs

const { PrismaClient } = require('@prisma/client');

const dbUrl = process.env.DATABASE_URL || '';
if (!/localhost|127\.0\.0\.1/.test(dbUrl)) {
  console.error(
    `Refusing to run: DATABASE_URL doesn't look like a local database (${dbUrl || '(not set)'}).\n` +
      'This script deletes order/return history on purpose - only ever point it at local dev.',
  );
  process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
  const products = await prisma.product.findMany({
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });

  console.log(`Found ${products.length} products. DATABASE_URL: ${dbUrl}\n`);

  for (const p of products) {
    const orderItems = await prisma.orderItem.findMany({
      where: { productId: p.id },
      select: { id: true },
    });
    const orderItemIds = orderItems.map((oi) => oi.id);
    if (orderItemIds.length) {
      await prisma.returnItem.deleteMany({ where: { orderItemId: { in: orderItemIds } } });
      await prisma.orderItem.deleteMany({ where: { productId: p.id } });
    }

    const inventories = await prisma.storeInventory.findMany({
      where: { productId: p.id },
      select: { id: true },
    });
    const inventoryIds = inventories.map((i) => i.id);
    if (inventoryIds.length) {
      await prisma.stockMovement.deleteMany({ where: { inventoryId: { in: inventoryIds } } });
      await prisma.storeInventory.deleteMany({ where: { productId: p.id } });
    }

    // Cascades to this product's variants and any wishlist entries.
    await prisma.product.delete({ where: { id: p.id } });
    console.log(`DELETED  ${p.name}`);
  }

  console.log(`\nDone. Deleted ${products.length} products.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
