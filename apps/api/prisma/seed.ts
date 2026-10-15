import { PrismaClient, Unit } from '@prisma/client';

const prisma = new PrismaClient();

// The real catalog this shop sells: 58 vegetables + 6 fruits, matching the
// shop's own numbered Tamil/English list. Prices here are today's starting
// point, not fixed — real vegetable prices move daily, which is exactly why
// the admin dashboard has a "Daily Prices" page for updating all of these in
// one pass instead of editing each product individually.
//
// "kind" decides what variant sizes a product gets. Weighed produce is never
// pinned to just 500g/1kg — bulky staples (onion, potato, tomato…) go up to
// 5kg, while spices and small items (ginger, garlic, chillies) start as low
// as 100g. Herbs are sold by the bunch, coconut/corn/banana-leaf by the
// piece, and neera by the litre — because that's how they're actually sold
// at the shop counter, not because the data model can't do otherwise (it
// already supports any label/qty combination; see ProductVariant).
type Kind =
  | 'weight-bulk' // 500g / 1kg / 2kg / 5kg
  | 'weight-std' // 250g / 500g / 1kg
  | 'weight-small' // 100g / 250g / 500g
  | 'bunch' // 1 / 2 bunches
  | 'piece' // custom piece counts, see pieceSteps
  | 'litre'; // 250ml / 500ml / 1L

interface CatalogItem {
  no: number;
  key: string; // matches the imageUrl lookup below
  en: string;
  ta: string; // Tamil name, kept alongside English in the product name
  category: 'Vegetables' | 'Fruits';
  kind: Kind;
  // ₹ per kg (weight kinds), per bunch (bunch), per piece (piece), or per
  // litre (litre) — the base rate variant prices are derived from.
  basePrice: number;
  pieceSteps?: { count: number; label: string }[];
}

const CATALOG: CatalogItem[] = [
  { no: 1, key: 'brinjal-green', en: 'Brinjal (Green)', ta: 'கத்தரிக்காய் (பச்சை)', category: 'Vegetables', kind: 'weight-std', basePrice: 40 },
  { no: 2, key: 'brinjal-purple', en: 'Brinjal (Purple)', ta: 'கத்தரிக்காய் (ஊதா)', category: 'Vegetables', kind: 'weight-std', basePrice: 35 },
  { no: 3, key: 'tomato', en: 'Tomato', ta: 'தக்காளி', category: 'Vegetables', kind: 'weight-bulk', basePrice: 30 },
  { no: 4, key: 'okra', en: "Ladies' Finger (Okra)", ta: 'வெண்டைக்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 50 },
  { no: 5, key: 'snake-gourd', en: 'Snake Gourd', ta: 'புடலங்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 35 },
  { no: 6, key: 'bitter-gourd', en: 'Bitter Gourd', ta: 'பாகற்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 45 },
  { no: 7, key: 'ridge-gourd', en: 'Ridge Gourd', ta: 'பீர்க்கங்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 35 },
  { no: 8, key: 'bottle-gourd', en: 'Bottle Gourd', ta: 'சுரைக்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 30 },
  { no: 9, key: 'pumpkin', en: 'Pumpkin', ta: 'பூசணிக்காய்', category: 'Vegetables', kind: 'weight-bulk', basePrice: 25 },
  { no: 10, key: 'field-beans', en: 'Field Beans (Hyacinth Bean)', ta: 'மொச்சை', category: 'Vegetables', kind: 'weight-std', basePrice: 60 },
  { no: 11, key: 'broad-beans', en: 'Broad Beans', ta: 'அவரைக்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 70 },
  { no: 12, key: 'cluster-beans', en: 'Cluster Beans', ta: 'கொத்தவரங்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 60 },
  { no: 13, key: 'thattangai', en: 'Thattangai (Flat Bean)', ta: 'தட்டாங்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 50 },
  { no: 14, key: 'drumstick', en: 'Drumstick', ta: 'முருங்கைக்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 80 },
  { no: 15, key: 'green-chilli', en: 'Green Chilli', ta: 'பச்சை மிளகாய்', category: 'Vegetables', kind: 'weight-small', basePrice: 60 },
  { no: 16, key: 'shallot', en: 'Small Onion (Shallot)', ta: 'சின்ன வெங்காயம்', category: 'Vegetables', kind: 'weight-small', basePrice: 70 },
  { no: 17, key: 'onion', en: 'Big Onion', ta: 'பெரிய வெங்காயம்', category: 'Vegetables', kind: 'weight-bulk', basePrice: 35 },
  { no: 18, key: 'ginger', en: 'Ginger', ta: 'இஞ்சி', category: 'Vegetables', kind: 'weight-small', basePrice: 120 },
  { no: 19, key: 'elephant-foot-yam', en: 'Elephant Foot Yam', ta: 'கருணைக்கிழங்கு', category: 'Vegetables', kind: 'weight-std', basePrice: 45 },
  { no: 20, key: 'yam-senai', en: 'Yam (Senai)', ta: 'சேனைக்கிழங்கு', category: 'Vegetables', kind: 'weight-std', basePrice: 50 },
  { no: 21, key: 'colocasia', en: 'Colocasia (Taro)', ta: 'சேம்பு', category: 'Vegetables', kind: 'weight-std', basePrice: 55 },
  { no: 22, key: 'tapioca', en: 'Tapioca (Cassava)', ta: 'மரவள்ளிக்கிழங்கு', category: 'Vegetables', kind: 'weight-bulk', basePrice: 30 },
  { no: 23, key: 'sweet-potato', en: 'Sweet Potato', ta: 'சர்க்கரைவள்ளிக்கிழங்கு', category: 'Vegetables', kind: 'weight-std', basePrice: 45 },
  { no: 24, key: 'radish', en: 'Radish', ta: 'முள்ளங்கி', category: 'Vegetables', kind: 'weight-std', basePrice: 30 },
  { no: 25, key: 'potato', en: 'Potato', ta: 'உருளைக்கிழங்கு', category: 'Vegetables', kind: 'weight-bulk', basePrice: 30 },
  { no: 26, key: 'capsicum', en: 'Capsicum', ta: 'குடைமிளகாய்', category: 'Vegetables', kind: 'weight-std', basePrice: 60 },
  { no: 27, key: 'cabbage', en: 'Cabbage', ta: 'முட்டை கோஸ்', category: 'Vegetables', kind: 'weight-bulk', basePrice: 25 },
  { no: 28, key: 'carrot', en: 'Carrot', ta: 'கேரட்', category: 'Vegetables', kind: 'weight-std', basePrice: 45 },
  { no: 29, key: 'beetroot', en: 'Beetroot', ta: 'பீட்ரூட்', category: 'Vegetables', kind: 'weight-std', basePrice: 40 },
  { no: 30, key: 'turnip', en: 'Turnip', ta: 'டர்னிப்', category: 'Vegetables', kind: 'weight-std', basePrice: 40 },
  { no: 31, key: 'ivy-gourd', en: 'Ivy Gourd (Tindora)', ta: 'கோவக்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 45 },
  { no: 32, key: 'knol-khol', en: 'Knol-Khol (Kohlrabi)', ta: 'நூல்கோல்', category: 'Vegetables', kind: 'weight-std', basePrice: 35 },
  { no: 33, key: 'chayote', en: 'Chayote (Chow-Chow)', ta: 'சௌசௌ', category: 'Vegetables', kind: 'weight-std', basePrice: 30 },
  { no: 34, key: 'butter-beans', en: 'Butter Beans', ta: 'பட்டர் பீன்ஸ்', category: 'Vegetables', kind: 'weight-std', basePrice: 80 },
  { no: 35, key: 'soya-beans', en: 'Soya Beans', ta: 'சோயா பீன்ஸ்', category: 'Vegetables', kind: 'weight-std', basePrice: 70 },
  { no: 36, key: 'murungai-beans', en: 'Murungai Beans (Long Bean)', ta: 'முருங்கை பீன்ஸ்', category: 'Vegetables', kind: 'weight-std', basePrice: 50 },
  { no: 37, key: 'beans', en: 'Beans', ta: 'பீன்ஸ்', category: 'Vegetables', kind: 'weight-std', basePrice: 55 },
  { no: 38, key: 'green-peas', en: 'Green Peas', ta: 'பச்சை பட்டாணி', category: 'Vegetables', kind: 'weight-std', basePrice: 90 },
  { no: 39, key: 'garlic', en: 'Garlic', ta: 'பூண்டு', category: 'Vegetables', kind: 'weight-small', basePrice: 180 },
  { no: 40, key: 'hill-garlic', en: 'Hill Garlic', ta: 'மலைப் பூண்டு', category: 'Vegetables', kind: 'weight-small', basePrice: 220 },
  { no: 41, key: 'cauliflower', en: 'Cauliflower', ta: 'காலிபிளவர்', category: 'Vegetables', kind: 'weight-std', basePrice: 40 },
  { no: 42, key: 'coconut', en: 'Coconut', ta: 'தேங்காய்', category: 'Vegetables', kind: 'piece', basePrice: 30, pieceSteps: [{ count: 1, label: '1 piece' }, { count: 2, label: '2 pieces' }, { count: 5, label: '5 pieces' }] },
  { no: 43, key: 'raw-banana', en: 'Raw Banana', ta: 'வாழைக்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 40 },
  { no: 44, key: 'banana-stem', en: 'Banana Stem', ta: 'வாழைத்தண்டு', category: 'Vegetables', kind: 'weight-std', basePrice: 20 },
  { no: 45, key: 'banana-flower', en: 'Banana Flower', ta: 'வாழைப்பூ', category: 'Vegetables', kind: 'piece', basePrice: 35, pieceSteps: [{ count: 1, label: '1 piece' }, { count: 2, label: '2 pieces' }] },
  { no: 46, key: 'banana-leaf', en: 'Banana Leaf', ta: 'வாழை இலை', category: 'Vegetables', kind: 'piece', basePrice: 8, pieceSteps: [{ count: 1, label: '1 piece' }, { count: 5, label: '5 pieces' }, { count: 10, label: '10 pieces' }] },
  { no: 47, key: 'curry-leaves', en: 'Curry Leaves', ta: 'கறிவேப்பிலை', category: 'Vegetables', kind: 'bunch', basePrice: 10 },
  { no: 48, key: 'coriander-leaves', en: 'Coriander Leaves', ta: 'கொத்த மல்லி', category: 'Vegetables', kind: 'bunch', basePrice: 10 },
  { no: 49, key: 'mint', en: 'Mint', ta: 'புதினா', category: 'Vegetables', kind: 'bunch', basePrice: 10 },
  { no: 50, key: 'leafy-greens', en: 'Leafy Greens', ta: 'கீரை', category: 'Vegetables', kind: 'bunch', basePrice: 20 },
  { no: 51, key: 'tamarind', en: 'Tamarind', ta: 'புளி', category: 'Vegetables', kind: 'weight-std', basePrice: 150 },
  { no: 52, key: 'button-mushroom', en: 'Button Mushroom', ta: 'காளான் (பட்டன்)', category: 'Vegetables', kind: 'weight-small', basePrice: 200 },
  { no: 53, key: 'neera', en: 'Neera (Palm Sap Drink)', ta: 'நீராபானம்', category: 'Vegetables', kind: 'litre', basePrice: 60 },
  { no: 54, key: 'raw-mango', en: 'Raw Mango', ta: 'மாங்காய்', category: 'Vegetables', kind: 'weight-std', basePrice: 50 },
  { no: 55, key: 'groundnut', en: 'Groundnut (Peanut)', ta: 'நிலக்கடலை', category: 'Vegetables', kind: 'weight-std', basePrice: 110 },
  { no: 56, key: 'maize', en: 'Maize', ta: 'மக்காச்சோளம்', category: 'Vegetables', kind: 'piece', basePrice: 15, pieceSteps: [{ count: 1, label: '1 piece' }, { count: 4, label: '4 pieces' }, { count: 8, label: '8 pieces' }] },
  { no: 57, key: 'sweet-corn', en: 'Sweet Corn', ta: 'ஸ்வீட் கார்ன்', category: 'Vegetables', kind: 'piece', basePrice: 20, pieceSteps: [{ count: 1, label: '1 piece' }, { count: 4, label: '4 pieces' }, { count: 8, label: '8 pieces' }] },
  { no: 58, key: 'broccoli', en: 'Broccoli', ta: 'புரக்கோலி', category: 'Vegetables', kind: 'weight-std', basePrice: 90 },
  { no: 59, key: 'banana-fruit', en: 'Banana', ta: 'வாழைப்பழம்', category: 'Fruits', kind: 'piece', basePrice: 5, pieceSteps: [{ count: 6, label: '6 pcs (half dozen)' }, { count: 12, label: '12 pcs (dozen)' }] },
  { no: 60, key: 'lemon', en: 'Lemon', ta: 'எலுமிச்சை', category: 'Fruits', kind: 'piece', basePrice: 4, pieceSteps: [{ count: 4, label: '4 pieces' }, { count: 8, label: '8 pieces' }, { count: 12, label: '12 pieces' }] },
  { no: 61, key: 'papaya', en: 'Papaya', ta: 'பப்பாளி', category: 'Fruits', kind: 'weight-std', basePrice: 30 },
  { no: 62, key: 'gooseberry-amla', en: 'Gooseberry (Amla)', ta: 'நெல்லி', category: 'Fruits', kind: 'weight-std', basePrice: 80 },
  { no: 63, key: 'mango', en: 'Mango', ta: 'மாம்பழம்', category: 'Fruits', kind: 'weight-std', basePrice: 60 },
  { no: 64, key: 'guava', en: 'Guava', ta: 'கொய்யா', category: 'Fruits', kind: 'weight-std', basePrice: 50 },
];

// Openly-licensed photos (Wikipedia/Wikimedia) keyed by CatalogItem.key. A
// few items with no good specific photo (banana stem/flower/leaf, neera,
// hill garlic) fall back to the closest related image rather than nothing.
const IMAGE_BY_KEY: Record<string, string> = {
  'brinjal-green': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Solanum_melongena_24_08_2012_%281%29.JPG/960px-Solanum_melongena_24_08_2012_%281%29.JPG',
  'brinjal-purple': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Solanum_melongena_24_08_2012_%281%29.JPG/960px-Solanum_melongena_24_08_2012_%281%29.JPG',
  tomato: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Tomato_je.jpg/960px-Tomato_je.jpg',
  okra: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Hong_Kong_Okra_Aug_25_2012.JPG/960px-Hong_Kong_Okra_Aug_25_2012.JPG',
  'snake-gourd': 'https://upload.wikimedia.org/wikipedia/commons/c/cb/Trichosanthes_cucumerina_var._anguina_compose.jpg',
  'bitter-gourd': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Momordica_charantia_Blanco2.357.png/960px-Momordica_charantia_Blanco2.357.png',
  'ridge-gourd': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Luffa_acutangula_Chinese_okra.jpg/960px-Luffa_acutangula_Chinese_okra.jpg',
  'bottle-gourd': 'https://upload.wikimedia.org/wikipedia/commons/a/a2/Courge_encore_verte.jpg',
  pumpkin: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/FrenchMarketPumpkinsB.jpg/960px-FrenchMarketPumpkinsB.jpg',
  'field-beans': 'https://upload.wikimedia.org/wikipedia/commons/3/3c/Leiden_University_Library_-_Seikei_Zusetsu_vol._18%2C_page_038_-_%E7%99%BD%E8%8A%B1%E7%A8%A8%E8%B1%86_-_Lablab_purpureus_%28L.%29_Sweet%2C_1804.jpg',
  'broad-beans': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Illustration_Vicia_faba1.jpg/960px-Illustration_Vicia_faba1.jpg',
  'cluster-beans': 'https://upload.wikimedia.org/wikipedia/commons/9/9b/Cluster_bean-guar-Cyamopsis_psoralioides-Cyamopsis_tetragonolobus-TAMIL_NADU73.jpg',
  thattangai: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Heaps_of_beans.jpg/960px-Heaps_of_beans.jpg',
  drumstick: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/DrumstickFlower.jpg/960px-DrumstickFlower.jpg',
  'green-chilli': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Madame_Jeanette_and_other_chillies.jpg/960px-Madame_Jeanette_and_other_chillies.jpg',
  shallot: 'https://upload.wikimedia.org/wikipedia/commons/2/22/Shallots_-_sliced_and_whole.jpg',
  onion: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Mixed_onions.jpg/960px-Mixed_onions.jpg',
  ginger: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Koeh-146-no_text.jpg/960px-Koeh-146-no_text.jpg',
  'elephant-foot-yam': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Amorphophallus_Paeoniifolius_g.jpg/960px-Amorphophallus_Paeoniifolius_g.jpg',
  'yam-senai': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Yam_at_monday_market_kaduna_state_01.jpg/960px-Yam_at_monday_market_kaduna_state_01.jpg',
  colocasia: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/Songe-R%C3%A9union.JPG/960px-Songe-R%C3%A9union.JPG',
  tapioca: 'https://upload.wikimedia.org/wikipedia/commons/f/f1/Manihot_esculenta_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-090.jpg',
  'sweet-potato': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Ipomoea_batatas_006.JPG/960px-Ipomoea_batatas_006.JPG',
  radish: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Radish_3371103037_4ab07db0bf_o.jpg/960px-Radish_3371103037_4ab07db0bf_o.jpg',
  potato: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Patates.jpg/960px-Patates.jpg',
  capsicum: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Green-Yellow-Red-Pepper-2009.jpg/960px-Green-Yellow-Red-Pepper-2009.jpg',
  cabbage: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Cabbage_and_cross_section_on_white.jpg/960px-Cabbage_and_cross_section_on_white.jpg',
  carrot: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Vegetable-Carrot-Bundle-wStalks.jpg/960px-Vegetable-Carrot-Bundle-wStalks.jpg',
  beetroot: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Detroitdarkredbeets.png/960px-Detroitdarkredbeets.png',
  turnip: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Turnip_2622027.jpg/960px-Turnip_2622027.jpg',
  'ivy-gourd': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Coccinia_grandis_fruit.jpg/960px-Coccinia_grandis_fruit.jpg',
  'knol-khol': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Brassica_oleracea_var._gongylodes_%28kohlrabi%29.jpg/960px-Brassica_oleracea_var._gongylodes_%28kohlrabi%29.jpg',
  chayote: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Chayote_BNC.jpg/960px-Chayote_BNC.jpg',
  'butter-beans': 'https://upload.wikimedia.org/wikipedia/commons/9/9b/Phaseoulus_lunatus.jpg',
  'soya-beans': 'https://upload.wikimedia.org/wikipedia/commons/8/82/Soybean.USDA.jpg',
  'murungai-beans': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Vigna_unguiculata_Blanco2.286-cropped.jpg/960px-Vigna_unguiculata_Blanco2.286-cropped.jpg',
  beans: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Heaps_of_beans.jpg/960px-Heaps_of_beans.jpg',
  'green-peas': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/Doperwt_rijserwt_peulen_Pisum_sativum.jpg/960px-Doperwt_rijserwt_peulen_Pisum_sativum.jpg',
  garlic: 'https://upload.wikimedia.org/wikipedia/commons/3/39/Allium_sativum_Woodwill_1793.jpg',
  'hill-garlic': 'https://upload.wikimedia.org/wikipedia/commons/3/39/Allium_sativum_Woodwill_1793.jpg',
  cauliflower: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Chou-fleur_02.jpg/960px-Chou-fleur_02.jpg',
  coconut: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Cocos_nucifera_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-187.jpg/960px-Cocos_nucifera_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-187.jpg',
  'raw-banana': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Mega_racimos_de_guineos.jpg/960px-Mega_racimos_de_guineos.jpg',
  'banana-stem': 'https://upload.wikimedia.org/wikipedia/commons/d/de/Bananavarieties.jpg',
  'banana-flower': 'https://upload.wikimedia.org/wikipedia/commons/d/de/Bananavarieties.jpg',
  'banana-leaf': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Starr_050826-4195_Musa_sp..jpg/960px-Starr_050826-4195_Musa_sp..jpg',
  'curry-leaves': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Curry_Trees.jpg/960px-Curry_Trees.jpg',
  'coriander-leaves': 'https://upload.wikimedia.org/wikipedia/commons/1/13/Coriandrum_sativum_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-193.jpg',
  mint: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Mentha_spicata-IMG_6186.jpg/960px-Mentha_spicata-IMG_6186.jpg',
  'leafy-greens': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Spinach_leaves.jpg/960px-Spinach_leaves.jpg',
  tamarind: 'https://upload.wikimedia.org/wikipedia/commons/2/2e/Tamarindus_indica_pods.JPG',
  'button-mushroom': 'https://upload.wikimedia.org/wikipedia/commons/0/01/ChampignonMushroom.jpg',
  neera: 'https://upload.wikimedia.org/wikipedia/commons/0/01/Borassus_flabellifer.jpg',
  'raw-mango': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Mangos_-_single_and_halved.jpg/960px-Mangos_-_single_and_halved.jpg',
  groundnut: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Arachis_hypogaea_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-163.jpg/960px-Arachis_hypogaea_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-163.jpg',
  maize: 'https://upload.wikimedia.org/wikipedia/commons/e/e3/Zea_mays_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-283.jpg',
  'sweet-corn': 'https://upload.wikimedia.org/wikipedia/commons/7/79/VegCorn.jpg',
  broccoli: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Broccoli_and_cross_section_edit.jpg/960px-Broccoli_and_cross_section_edit.jpg',
  'banana-fruit': 'https://upload.wikimedia.org/wikipedia/commons/d/de/Bananavarieties.jpg',
  lemon: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/P1030323.JPG/960px-P1030323.JPG',
  papaya: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Carica_papaya_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-029.jpg/960px-Carica_papaya_-_K%C3%B6hler%E2%80%93s_Medizinal-Pflanzen-029.jpg',
  'gooseberry-amla': 'https://upload.wikimedia.org/wikipedia/commons/7/7f/Phyllanthus_officinalis.jpg',
  mango: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Mangos_-_single_and_halved.jpg/960px-Mangos_-_single_and_halved.jpg',
  guava: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Guava_pink_fruit.jpg/960px-Guava_pink_fruit.jpg',
};

// Weight-kind step tables: unitQty (kg) -> label.
const WEIGHT_STEPS: Record<'weight-bulk' | 'weight-std' | 'weight-small', { unitQty: number; label: string }[]> = {
  'weight-bulk': [
    { unitQty: 0.5, label: '500g' },
    { unitQty: 1, label: '1kg' },
    { unitQty: 2, label: '2kg' },
    { unitQty: 5, label: '5kg' },
  ],
  'weight-std': [
    { unitQty: 0.25, label: '250g' },
    { unitQty: 0.5, label: '500g' },
    { unitQty: 1, label: '1kg' },
  ],
  'weight-small': [
    { unitQty: 0.1, label: '100g' },
    { unitQty: 0.25, label: '250g' },
    { unitQty: 0.5, label: '500g' },
  ],
};

const LITRE_STEPS = [
  { unitQty: 0.25, label: '250 ml' },
  { unitQty: 0.5, label: '500 ml' },
  { unitQty: 1, label: '1 L' },
];

// Builds this item's variant specs (label, unit, unitQty, price in paise)
// from its kind + base price — this is where "customizable weight" actually
// plays out: every kind below produces a different, true-to-life set of
// sizes rather than one fixed 500g/1kg pair.
function variantSpecsFor(item: CatalogItem): { label: string; unit: Unit; unitQty: number; price: number }[] {
  if (item.kind === 'bunch') {
    return [
      { label: '1 bunch', unit: Unit.BUNCH, unitQty: 1, price: Math.round(item.basePrice) },
      { label: '2 bunches', unit: Unit.BUNCH, unitQty: 2, price: Math.round(item.basePrice * 2) },
    ].map((v) => ({ ...v, price: v.price * 100 }));
  }
  if (item.kind === 'piece') {
    return (item.pieceSteps ?? []).map((step) => ({
      label: step.label,
      unit: Unit.PIECE,
      unitQty: step.count,
      price: Math.round(item.basePrice * step.count) * 100,
    }));
  }
  if (item.kind === 'litre') {
    return LITRE_STEPS.map((step) => ({
      label: step.label,
      unit: Unit.LITRE,
      unitQty: step.unitQty,
      price: Math.round(item.basePrice * step.unitQty) * 100,
    }));
  }
  return WEIGHT_STEPS[item.kind].map((step) => ({
    label: step.label,
    unit: Unit.KG,
    unitQty: step.unitQty,
    price: Math.round(item.basePrice * step.unitQty) * 100,
  }));
}

// One item seeded deliberately low on stock, so the admin's "low stock
// only" filter has a real row to show instead of always being empty.
const LOW_STOCK_KEY = 'leafy-greens';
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

// Deterministic fake EAN-13-style barcode, stable across reseeds. Skips any
// barcode already in the DB — old demo variants (deactivated, not deleted,
// since past orders may reference them) can otherwise still be holding a
// low number from this same sequence and collide with a fresh one.
let barcodeSeq = 890123450000;
let existingBarcodes = new Set<string>();
function nextBarcode(): string {
  let code = String(barcodeSeq++);
  while (existingBarcodes.has(code)) {
    code = String(barcodeSeq++);
  }
  existingBarcodes.add(code);
  return code;
}

async function main() {
  existingBarcodes = new Set(
    (await prisma.productVariant.findMany({ select: { barcode: true } }))
      .map((v) => v.barcode)
      .filter((b): b is string => b != null),
  );

  // --- Store ---
  // Address is the real one given for the shop. The coordinates aren't an
  // exact house-level pin, though — "Ashok Nagar" and the named PNB branch
  // aren't in OpenStreetMap's Dindigul data (checked), so this centers on
  // the 624001 postcode area instead, which is in OSM. Close, not exact —
  // get a precise pin by searching the address in Google Maps and reading
  // the coordinates off a dropped marker.
  //
  // Careful: the `update` branch below re-applies these values on every
  // `prisma db seed` run, so it will silently overwrite any correction made
  // later through Admin → Stores. Once the real pin is confirmed, drop
  // address/lat/lng from `update` (leave them only in `create`) so a
  // reseed can't undo a manual fix.
  const store = await prisma.store.upsert({
    where: { code: 'MAIN' },
    update: {
      name: 'Ulavan Santhai',
      address: '20/40, Society St, near PNB Bank, Ashok Nagar, Dindigul, Tamil Nadu 624001',
      lat: 10.3558,
      lng: 77.9835,
    },
    create: {
      name: 'Ulavan Santhai',
      code: 'MAIN',
      address: '20/40, Society St, near PNB Bank, Ashok Nagar, Dindigul, Tamil Nadu 624001',
      lat: 10.3558,
      lng: 77.9835,
      // Covers Dindigul's main town — no precise municipal boundary is
      // available in free map data (checked OpenStreetMap: only the much
      // larger district/taluk boundaries exist), so this radius is the
      // closest approximation. Tighten/loosen from Admin → Stores once
      // real-world delivery testing shows it's catching the wrong area.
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

  // --- Loose produce: Vegetables + Fruits categories, real product list ---
  let sortOrder = 0;
  const produceCategories = new Map<'Vegetables' | 'Fruits', string>();
  for (const categoryName of ['Vegetables', 'Fruits'] as const) {
    const category = await prisma.category.upsert({
      where: { slug: slugify(categoryName) },
      update: {},
      create: {
        name: categoryName,
        slug: slugify(categoryName),
        sortOrder: sortOrder++,
      },
    });
    produceCategories.set(categoryName, category.id);
  }

  for (const item of CATALOG) {
    const productName = `${item.en} (${item.ta})`;
    const product = await prisma.product.upsert({
      where: { slug: slugify(item.en) },
      update: { name: productName, imageUrl: IMAGE_BY_KEY[item.key] },
      create: {
        name: productName,
        slug: slugify(item.en),
        categoryId: produceCategories.get(item.category)!,
        imageUrl: IMAGE_BY_KEY[item.key],
      },
    });

    const specs = variantSpecsFor(item);

    for (const spec of specs) {
      const existing = await prisma.productVariant.findFirst({
        where: { productId: product.id, label: spec.label },
      });

      if (existing) {
        await prisma.productVariant.update({
          where: { id: existing.id },
          data: {
            unit: spec.unit,
            unitQty: spec.unitQty,
            mrp: Math.round(spec.price * 1.1),
            price: spec.price,
            isWeighed: spec.unit === Unit.KG || spec.unit === Unit.LITRE,
            barcode: existing.barcode ?? nextBarcode(),
          },
        });
      } else {
        await prisma.productVariant.create({
          data: {
            productId: product.id,
            label: spec.label,
            unit: spec.unit,
            unitQty: spec.unitQty,
            mrp: Math.round(spec.price * 1.1),
            price: spec.price,
            isWeighed: spec.unit === Unit.KG || spec.unit === Unit.LITRE,
            barcode: nextBarcode(),
          },
        });
      }
    }

    // Stock is shared across all of a product's pack sizes (one pile of
    // tomatoes, not a separately-counted pile per pack size) — one
    // StoreInventory row per product, not per variant.
    const isLowStockRow = item.key === LOW_STOCK_KEY;
    await prisma.storeInventory.upsert({
      where: { storeId_productId: { storeId: store.id, productId: product.id } },
      update: {},
      create: {
        storeId: store.id,
        productId: product.id,
        stock: isLowStockRow ? LOW_STOCK_QTY : 50,
      },
    });

    // A product that's switched selling unit since the last seed (e.g. the
    // old demo "Banana" sold by weight, the real one by piece count) leaves
    // its old variants behind with labels the new spec no longer produces —
    // deactivate those rather than let them linger as phantom options.
    const currentLabels = specs.map((s) => s.label);
    await prisma.productVariant.updateMany({
      where: { productId: product.id, label: { notIn: currentLabels }, isActive: true },
      data: { isActive: false },
    });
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

    if (existing) {
      await prisma.productVariant.update({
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
      });
    } else {
      await prisma.productVariant.create({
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
    }

    await prisma.storeInventory.upsert({
      where: { storeId_productId: { storeId: store.id, productId: product.id } },
      update: {},
      create: {
        storeId: store.id,
        productId: product.id,
        stock: 50,
      },
    });
  }

  // --- Retire old demo products that aren't part of the real catalog ---
  // (e.g. "Apple", a plain "Spinach"/"Coriander" from the original demo
  // seed) — deactivate rather than delete, since past orders may still
  // reference their variants.
  const validSlugs = new Set([
    ...CATALOG.map((item) => slugify(item.en)),
    ...PACKAGED_GOODS.map((item) => slugify(item.name)),
  ]);
  await prisma.product.updateMany({
    where: { slug: { notIn: Array.from(validSlugs) }, isActive: true },
    data: { isActive: false },
  });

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
