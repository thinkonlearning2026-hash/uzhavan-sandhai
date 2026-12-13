// One-off script: adds the approved starter list of vegetables to the
// "Vegetables" category, each with one placeholder-priced variant and a
// small starter stock so they show up as in-stock for local testing.
//
// Prices are a deliberate placeholder (Rs 1) - NOT real prices. Update
// them for real via the admin Daily Prices tab before this ever goes
// live. Names are "<Tamil> (<English>)" where the English gloss is
// confident; a few are left as the Tamil name alone where no safe
// translation was confirmed.
//
// Run with:  node --env-file=.env scripts/add-vegetables.cjs

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const PLACEHOLDER_PRICE = 100; // paise = Rs 1

// unit: 'KG' | 'PIECE' | 'BUNCH' | 'PACK'  (all isWeighed: true for KG, false otherwise)
const ITEMS = [
  { name: 'Kathirikkai (Green Brinjal)', unit: 'KG' },
  { name: 'Kathirikkai (Purple Brinjal)', unit: 'KG' },
  { name: 'Thakkali (Tomato)', unit: 'KG' },
  { name: 'Vendaikkai (Okra)', unit: 'KG' },
  { name: 'Pudalangai (Snake Gourd)', unit: 'KG' },
  { name: 'Paagarkai (Bitter Gourd)', unit: 'KG' },
  { name: 'Peerkangai (Ridge Gourd)', unit: 'KG' },
  { name: 'Suraikkai (Bottle Gourd)', unit: 'KG' },
  { name: 'Poosanikkai (Ash Gourd)', unit: 'KG' },
  { name: 'Mochai (Hyacinth Beans)', unit: 'KG' },
  { name: 'Avaraikkai (Flat Beans)', unit: 'KG' },
  { name: 'Kothavarangai (Cluster Beans)', unit: 'KG' },
  { name: 'Thattangai', unit: 'KG' },
  { name: 'Murungaikkai (Drumstick)', unit: 'KG' },
  { name: 'Pachai Milagai (Green Chilli)', unit: 'KG' },
  { name: 'Chinna Vengayam (Sambar Onion)', unit: 'KG' },
  { name: 'Periya Vengayam (Big Onion)', unit: 'KG' },
  { name: 'Inji (Ginger)', unit: 'KG' },
  { name: 'Karunaikizhangu (Elephant Foot Yam)', unit: 'KG' },
  { name: 'Senaikizhangu', unit: 'KG' },
  { name: 'Sembu (Taro)', unit: 'KG' },
  { name: 'Maravallikizhangu (Tapioca)', unit: 'KG' },
  { name: 'Sakkaraivallikizhangu (Sweet Potato)', unit: 'KG' },
  { name: 'Mullangi (Radish)', unit: 'KG' },
  { name: 'Urulaikizhangu (Potato)', unit: 'KG' },
  { name: 'Kudaimilagai (Capsicum)', unit: 'KG' },
  { name: 'Muttaikose (Cabbage)', unit: 'KG' },
  { name: 'Carrot', unit: 'KG' },
  { name: 'Beetroot', unit: 'KG' },
  { name: 'Turnip', unit: 'KG' },
  { name: 'Kovakkai (Ivy Gourd)', unit: 'KG' },
  { name: 'Noolkol (Knol Khol)', unit: 'KG' },
  { name: 'Chow Chow (Chayote)', unit: 'KG' },
  { name: 'Butter Beans', unit: 'KG' },
  { name: 'Soya Beans', unit: 'KG' },
  { name: 'Murungai Beans', unit: 'KG' },
  { name: 'Beans (French Beans)', unit: 'KG' },
  { name: 'Pachai Pattani (Green Peas)', unit: 'KG' },
  { name: 'Poondu (Garlic)', unit: 'KG' },
  { name: 'Malai Poondu (Hill Garlic)', unit: 'KG' },
  { name: 'Cauliflower', unit: 'KG' },
  { name: 'Thengai (Coconut)', unit: 'PIECE' },
  { name: 'Vazhaikkai (Raw Banana)', unit: 'KG' },
  { name: 'Vazhaithandu (Banana Stem)', unit: 'PIECE' },
  { name: 'Vazhaipoo (Banana Flower)', unit: 'PIECE' },
  { name: 'Vazhai Ilai (Banana Leaf)', unit: 'PIECE' },
  { name: 'Kariveppilai (Curry Leaves)', unit: 'BUNCH' },
  { name: 'Kothamalli (Coriander Leaves)', unit: 'BUNCH' },
  { name: 'Pudhina (Mint Leaves)', unit: 'BUNCH' },
  { name: 'Puli (Tamarind)', unit: 'KG' },
  { name: 'Kaalan (Button Mushroom)', unit: 'PACK' },
  { name: 'Maangai (Raw Mango)', unit: 'KG' },
  { name: 'Nilakkadalai (Groundnut)', unit: 'KG' },
  { name: 'Makkacholam (Corn)', unit: 'PIECE' },
  { name: 'Sweet Corn', unit: 'PIECE' },
  { name: 'Broccoli', unit: 'KG' },
];

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[()]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function labelFor(unit) {
  if (unit === 'KG') return '1 kg';
  if (unit === 'PIECE') return '1 piece';
  if (unit === 'BUNCH') return '1 bunch';
  if (unit === 'PACK') return '1 pack';
  return '1 unit';
}

async function main() {
  const category = await prisma.category.findFirst({ where: { slug: 'vegetables' } });
  if (!category) throw new Error('No category with slug "vegetables" found - create it first.');

  const store = await prisma.store.findFirst();
  if (!store) throw new Error('No store found.');

  console.log(`Category: ${category.name} (${category.id})`);
  console.log(`Store: ${store.name} (${store.id})\n`);

  let created = 0;
  let skipped = 0;

  for (const item of ITEMS) {
    const slug = slugify(item.name);
    const isWeighed = item.unit === 'KG';
    const startingStock = isWeighed ? 20 : 10;

    const existing = await prisma.product.findUnique({ where: { slug } });
    if (existing) {
      console.log(`SKIPPED   ${item.name}  (already exists)`);
      skipped++;
      continue;
    }

    const product = await prisma.product.create({
      data: {
        name: item.name,
        slug,
        categoryId: category.id,
        variants: {
          create: {
            label: labelFor(item.unit),
            unit: item.unit,
            unitQty: 1,
            mrp: PLACEHOLDER_PRICE,
            price: PLACEHOLDER_PRICE,
            gstPercent: 0,
            isWeighed,
          },
        },
      },
    });

    const inventory = await prisma.storeInventory.create({
      data: { storeId: store.id, productId: product.id, stock: startingStock },
    });

    await prisma.stockMovement.create({
      data: {
        inventoryId: inventory.id,
        delta: startingStock,
        reason: 'ADJUSTMENT',
        note: 'Initial stock on catalog creation (placeholder)',
      },
    });

    console.log(`CREATED   ${item.name}`);
    created++;
  }

  console.log(`\nDone. Created: ${created}. Skipped (already existed): ${skipped}.`);
  console.log('Prices are a Rs 1 placeholder - update them via Daily Prices before going live.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
