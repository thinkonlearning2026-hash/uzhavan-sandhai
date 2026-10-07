import { PrismaClient, Unit } from '@prisma/client';

const prisma = new PrismaClient();

// Products to seed, grouped by category. Each gets a 500g and 1kg variant
// priced in paise, all sold loose by weight.
const CATALOG: Record<string, string[]> = {
  Vegetables: ['Tomato', 'Onion', 'Potato', 'Carrot'],
  Fruits: ['Banana', 'Apple'],
  'Leafy Greens': ['Spinach', 'Coriander'],
};

// Rough per-kg price in paise, used to derive 500g/1kg variant prices.
const PRICE_PER_KG: Record<string, number> = {
  Tomato: 4000,
  Onion: 3000,
  Potato: 2500,
  Carrot: 5000,
  Banana: 6000,
  Apple: 18000,
  Spinach: 3500,
  Coriander: 8000,
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function main() {
  // --- Store ---
  const store = await prisma.store.upsert({
    where: { code: 'MAIN' },
    update: {},
    create: {
      name: 'Fresh Basket - Indiranagar',
      code: 'MAIN',
      address: '100 Ft Road, Indiranagar, Bengaluru, Karnataka 560038',
      lat: 12.9716,
      lng: 77.5946,
      serviceRadiusKm: 5,
    },
  });

  // --- Dev admin ---
  await prisma.user.upsert({
    where: { phone: '9999999999' },
    update: { role: 'ADMIN', storeId: store.id },
    create: {
      phone: '9999999999',
      name: 'Dev Admin',
      role: 'ADMIN',
      storeId: store.id,
    },
  });

  // --- Categories, products, variants, inventory ---
  let sortOrder = 0;
  for (const [categoryName, productNames] of Object.entries(CATALOG)) {
    const category = await prisma.category.upsert({
      where: { slug: slugify(categoryName) },
      update: {},
      create: {
        name: categoryName,
        slug: slugify(categoryName),
        sortOrder: sortOrder++,
      },
    });

    for (const productName of productNames) {
      const product = await prisma.product.upsert({
        where: { slug: slugify(productName) },
        update: {},
        create: {
          name: productName,
          slug: slugify(productName),
          categoryId: category.id,
        },
      });

      const pricePerKg = PRICE_PER_KG[productName] ?? 4000;

      const variantSpecs = [
        { label: '500g', unitQty: 0.5, price: Math.round(pricePerKg * 0.5) },
        { label: '1kg', unitQty: 1, price: pricePerKg },
      ];

      for (const spec of variantSpecs) {
        const existing = await prisma.productVariant.findFirst({
          where: { productId: product.id, label: spec.label },
        });

        const variant = existing
          ? await prisma.productVariant.update({
              where: { id: existing.id },
              data: {
                unit: Unit.KG,
                unitQty: spec.unitQty,
                mrp: Math.round(spec.price * 1.1),
                price: spec.price,
                isWeighed: true,
              },
            })
          : await prisma.productVariant.create({
              data: {
                productId: product.id,
                label: spec.label,
                unit: Unit.KG,
                unitQty: spec.unitQty,
                mrp: Math.round(spec.price * 1.1),
                price: spec.price,
                isWeighed: true,
              },
            });

        await prisma.storeInventory.upsert({
          where: { storeId_variantId: { storeId: store.id, variantId: variant.id } },
          update: {},
          create: {
            storeId: store.id,
            variantId: variant.id,
            stock: 50,
          },
        });
      }
    }
  }

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
