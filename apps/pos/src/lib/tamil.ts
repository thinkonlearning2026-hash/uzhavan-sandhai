// Tamil text for the printed bill. The catalog stores product names as
// romanised Tamil + English (e.g. "Thakkali (Tomato)"), so the Tamil-script
// spelling lives here, keyed by that stored name. A product that isn't in
// the table is printed exactly as stored — add a line below when a new
// product is created (or put its Tamil name in the product name itself,
// e.g. "Kozhi Avarai (கோழி அவரை)", and the bill will pick that up).

const TAMIL_NAMES: Record<string, string> = {
  'Avaraikkai (Flat Beans)': 'அவரைக்காய்',
  'Bajji Milagai': 'பஜ்ஜி மிளகாய்',
  'Beans (French Beans)': 'பீன்ஸ்',
  'Beetroot': 'பீட்ரூட்',
  'Broccoli': 'புரோக்கோலி',
  'Butter Beans': 'பட்டர் பீன்ஸ்',
  'Carrot': 'கேரட்',
  'Cauliflower': 'காலிஃப்ளவர்',
  'Chinna Vengayam (Sambar Onion)': 'சின்ன வெங்காயம்',
  'Chow Chow (Chayote)': 'சௌ சௌ',
  'color Kodamilagai': 'கலர் குடைமிளகாய்',
  'cucumber (vellari)': 'வெள்ளரிக்காய்',
  'Inji (Ginger)': 'இஞ்சி',
  'Kaalan (Button Mushroom)': 'காளான்',
  'Kariveppilai (Curry Leaves)': 'கறிவேப்பிலை',
  'Karunaikizhangu (Elephant Foot Yam)': 'கருணைக்கிழங்கு',
  'Kathirikkai (Green Brinjal)': 'கத்தரிக்காய் (பச்சை)',
  'Kathirikkai (Purple Brinjal)': 'கத்தரிக்காய் (ஊதா)',
  'Kothamalli (Coriander Leaves)': 'கொத்தமல்லி',
  'Kothavarangai (Cluster Beans)': 'கொத்தவரங்காய்',
  'Kovakkai (Ivy Gourd)': 'கோவைக்காய்',
  'Kozhi Avarai': 'கோழி அவரை',
  'Kudaimilagai (Capsicum)': 'குடைமிளகாய்',
  'Maangai (Raw Mango)': 'மாங்காய்',
  'Makkacholam (Corn)': 'மக்காச்சோளம்',
  'Malai Poondu (Hill Garlic)': 'மலைப்பூண்டு',
  'Maravallikizhangu (Tapioca)': 'மரவள்ளிக்கிழங்கு',
  'Mochai (Hyacinth Beans)': 'மொச்சை',
  'Mullangi (Radish)': 'முள்ளங்கி',
  'Murungai Beans': 'முருங்கை பீன்ஸ்',
  'Murungaikkai (Drumstick)': 'முருங்கைக்காய்',
  'Muttaikose (Cabbage)': 'முட்டைக்கோஸ்',
  'Nellikai (Indian gooseberry)': 'நெல்லிக்காய்',
  'Nilakkadalai (Groundnut)': 'நிலக்கடலை',
  'Noolkol (Knol Khol)': 'நூக்கல்',
  'Paagarkai (Bitter Gourd)': 'பாகற்காய்',
  'Pachai Milagai (Green Chilli)': 'பச்சை மிளகாய்',
  'Pachai Pattani (Green Peas)': 'பச்சைப் பட்டாணி',
  'Peerkangai (Ridge Gourd)': 'பீர்க்கங்காய்',
  'Periya Vengayam (Big Onion)': 'பெரிய வெங்காயம்',
  'Poondu (Garlic)': 'பூண்டு',
  'Poosanikkai (Ash Gourd)': 'பூசணிக்காய்',
  'Pudalangai (Snake Gourd)': 'புடலங்காய்',
  'Pudhina (Mint Leaves)': 'புதினா',
  'Puli (Tamarind)': 'புளி',
  'Sakkarai Poosani': 'சர்க்கரைப் பூசணி',
  'Sakkaraivallikizhangu (Sweet Potato)': 'சர்க்கரைவள்ளிக்கிழங்கு',
  'Sembu (Taro)': 'சேப்பங்கிழங்கு',
  'Senaikizhangu': 'சேனைக்கிழங்கு',
  'Soya Beans': 'சோயா பீன்ஸ்',
  'Spring Onion': 'வெங்காயத்தாள்',
  'Suraikkai (Bottle Gourd)': 'சுரைக்காய்',
  'Sweet Corn': 'ஸ்வீட் கார்ன்',
  'Thakkali (Tomato)': 'தக்காளி',
  'Thattangai': 'தட்டாங்காய்',
  'Thengai (Coconut)': 'தேங்காய்',
  'Turnip': 'டர்னிப்',
  'Urulaikizhangu (Potato)': 'உருளைக்கிழங்கு',
  'Vazhai Ilai (Banana Leaf)': 'வாழை இலை',
  'Vazhaikkai (Raw Banana)': 'வாழைக்காய்',
  'Vazhaipoo (Banana Flower)': 'வாழைப்பூ',
  'Vazhaithandu (Banana Stem)': 'வாழைத்தண்டு',
  'Vellai Poosani': 'வெள்ளைப் பூசணி',
  'Vendaikkai (Okra)': 'வெண்டைக்காய்',
};

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const TAMIL_BY_KEY = new Map(Object.entries(TAMIL_NAMES).map(([k, v]) => [norm(k), v]));
const TAMIL_CHARS = /[஀-௿]/;

function tamilProductName(name: string): string {
  const known = TAMIL_BY_KEY.get(norm(name));
  if (known) return known;
  // Name already carries Tamil script, e.g. "English (தமிழ்)" — use that part.
  if (TAMIL_CHARS.test(name)) {
    const inParens = [...name.matchAll(/\(([^()]+)\)/g)].map((m) => m[1]).find((s) => TAMIL_CHARS.test(s));
    return inParens ?? name;
  }
  return name;
}

const UNIT_TAMIL: Record<string, string> = {
  kg: 'கிலோ',
  g: 'கிராம்',
  l: 'லிட்டர்',
  ml: 'மி.லி',
  piece: 'எண்',
  pc: 'எண்',
  pcs: 'எண்',
  bunch: 'கட்டு',
  pack: 'பாக்கெட்',
};

function tamilVariantLabel(label: string): string {
  const l = label.trim().toLowerCase();
  if (l === 'per kg') return UNIT_TAMIL.kg;
  const m = l.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)$/);
  if (m && UNIT_TAMIL[m[2]]) return `${m[1]} ${UNIT_TAMIL[m[2]]}`;
  return label;
}

// An OrderItem's nameSnapshot is "<product name> (<variant label>)".
export function tamilItemName(nameSnapshot: string): string {
  const m = nameSnapshot.match(/^(.*)\s*\(([^()]+)\)\s*$/);
  if (!m) return tamilProductName(nameSnapshot);
  const [, product, label] = m;
  return `${tamilProductName(product.trim())} (${tamilVariantLabel(label)})`;
}

export const TAMIL_PAYMENT_LABELS: Record<string, string> = {
  CASH: 'ரொக்கம்',
  UPI_COUNTER: 'யுபிஐ',
  CARD_COUNTER: 'கார்டு',
  RAZORPAY: 'ஆன்லைன்',
  COD: 'டெலிவரியில் பணம்',
};

export function tamilStoreName(name: string | undefined): string {
  if (!name || /^ulavan\s*santhai$/i.test(name.trim())) return 'உழவன் சந்தை';
  return name;
}
