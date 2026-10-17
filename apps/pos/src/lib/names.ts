// Catalog product names are stored as "English (Tamil)" — the backend's
// single source of truth, shared by every app. For POS specifically,
// cashiers read Tamil first, so this flips the display order to
// "Tamil (English)" without touching the stored data or any other app.
export function displayName(name: string): string {
  const m = name.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (!m) return name;
  const [, first, second] = m;
  return `${second} (${first})`;
}

// An OrderItem's nameSnapshot is "<product name> (<variant label>)", and
// the product name part is itself "English (Tamil)" — so this can be two
// parenthetical groups deep, e.g. "Tomato (தக்காளி) (Per kg)". Flips only
// the product name's own English/Tamil order, leaving the pack label
// alone. A packaged good with no Tamil name (just one group, e.g. "Amul
// Taaza Toned Milk (500 ml)") has nothing to flip and passes through as-is.
export function displayNameSnapshot(nameSnapshot: string): string {
  const m = nameSnapshot.match(/^(.+?)\s*\(([^()]+)\)\s*\(([^()]+)\)\s*$/);
  if (!m) return nameSnapshot;
  const [, english, tamil, label] = m;
  return `${tamil} (${english}) (${label})`;
}
