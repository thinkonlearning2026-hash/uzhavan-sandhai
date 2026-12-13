// DESTRUCTIVE, explicitly confirmed: permanently deletes every currently
// INACTIVE product, including the real order/return history that was
// blocking a normal delete. Run only after you've deliberately decided
// you don't need that sales history anymore - this is not reversible
// short of restoring a pre-run database backup (which would also undo
// anything else you've done since).
//
// Run with:  node force-delete-inactive-products.cjs

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const products = await prisma.product.findMany({
    where: { isActive: false },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });

  console.log(`Found ${products.length} inactive products to permanently remove.\n`);

  let deleted = 0;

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
    deleted++;
  }

  console.log(`\nDone. Permanently deleted ${deleted} products (and their order/return history).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
