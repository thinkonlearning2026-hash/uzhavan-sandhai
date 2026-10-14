import { PrismaClient, Unit } from '@prisma/client';

const prisma = new PrismaClient();

// Products to seed, grouped by category. Each gets a 500g and 1kg variant
// priced in paise, all sold loose by weight. Fresh produce is 0% GST under
// Indian tax rules, which is accurate, not a gap — see PACKAGED_GOODS below
// for GST-applicable items used to exercise the tax-breakup UI.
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

// One item seeded deliberately low on stock, so the admin's "low stock
// only" filter has a real row to show instead of always being empty.
const LOW_STOCK_PRODUCT = 'Spinach';
const LOW_STOCK_LABEL = '500g';
const LOW_STOCK_QTY = 3;

// Packaged, non-weighed goods with real GST rates (5%, the actual GST slab
// for packaged food staples in India) — these exercise the tax-breakup UI
// and barcode scanning, neither of which the all-fresh-produce catalog
// above can, since loose produce is legitimately 0% GST and was never
// barcoded.
const PACKAGED_GOODS: {
  name: string;
  category: string;
  label: string;
  unit: Unit;
  unitQty: number;
  price: number; // paise
  gstPercent: number;
}[] = [
  {
    name: 'Amul Taaza Toned Milk',
    category: 'Dairy & Staples',
    label: '500 ml',
    unit: Unit.LITRE,
    unitQty: 0.5,
    price: 2700,
    gstPercent: 5,
  },
  {
    name: 'Aashirvaad Atta',
    category: 'Dairy & Staples',
    label: '5 kg',
    unit: Unit.KG,
    unitQty: 5,
    price: 28500,
    gstPercent: 5,
  },
  {
    name: 'Malai Paneer',
    category: 'Dairy & Staples',
    label: '200 g',
    unit: Unit.GRAM,
    unitQty: 0.2,
    price: 9000,
    gstPercent: 5,
  },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Deterministic fake EAN-13-style barcode, stable across reseeds.
let barcodeSeq = 890123450000;
function nextBarcode(): string {
  return String(barcodeSeq++);
}

async function main() {
  // --- Store ---
  const store = await prisma.store.upsert({
    where: { code: 'MAIN' },
    // Placeholder address/coordinates — replace with the real shop
    // location once it's confirmed; the name is real.
    update: { name: 'Ulavan Santhai' },
    create: {
      name: 'Ulavan Santhai',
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

  // --- Loose produce: categories, products, 500g/1kg variants ---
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
                barcode: existing.barcode ?? nextBarcode(),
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
                barcode: nextBarcode(),
              },
            });

        const isLowStockRow = productName === LOW_STOCK_PRODUCT && spec.label === LOW_STOCK_LABEL;

        await prisma.storeInventory.upsert({
          where: { storeId_variantId: { storeId: store.id, variantId: variant.id } },
          update: {},
          create: {
            storeId: store.id,
            variantId: variant.id,
            stock: isLowStockRow ? LOW_STOCK_QTY : 50,
          },
        });
      }
    }
  }

  // --- Packaged goods: GST-applicable, barcoded, sold by the pack ---
  const packagedCategories = new Map<string, string>();
  for (const item of PACKAGED_GOODS) {
    let categoryId = packagedCategories.get(item.category);
    if (!categoryId) {
      const category = await prisma.category.upsert({
        where: { slug: slugify(item.category) },
        update: {},
        create: {
          name: item.category,
          slug: slugify(item.category),
          sortOrder: sortOrder++,
        },
      });
      categoryId = category.id;
      packagedCategories.set(item.category, categoryId);
    }

    const product = await prisma.product.upsert({
      where: { slug: slugify(item.name) },
      update: {},
      create: {
        name: item.name,
        slug: slugify(item.name),
        categoryId,
        hsnCode: '0401',
      },
    });

    const existing = await prisma.productVariant.findFirst({
      where: { productId: product.id, label: item.label },
    });

    const variant = existing
      ? await prisma.productVariant.update({
          where: { id: existing.id },
          data: {
            unit: item.unit,
            unitQty: item.unitQty,
            mrp: Math.round(item.price * 1.05),
            price: item.price,
            gstPercent: item.gstPercent,
            isWeighed: false,
            barcode: existing.barcode ?? nextBarcode(),
            sku: existing.sku ?? `SKU-${slugify(item.name)}`.toUpperCase(),
          },
        })
      : await prisma.productVariant.create({
          data: {
            productId: product.id,
            label: item.label,
            unit: item.unit,
            unitQty: item.unitQty,
            mrp: Math.round(item.price * 1.05),
            price: item.price,
            gstPercent: item.gstPercent,
            isWeighed: false,
            barcode: nextBarcode(),
            sku: `SKU-${slugify(item.name)}`.toUpperCase(),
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
