import { Apple, Carrot, Leaf, ShoppingBasket, type LucideIcon } from 'lucide-react';

// Maps a category slug to a real icon instead of an emoji. Falls back to a
// generic basket icon for any category not explicitly listed, so adding a
// new category never breaks the UI.
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  vegetables: Carrot,
  fruits: Apple,
  'leafy-greens': Leaf,
};

export function categoryIcon(slug: string): LucideIcon {
  return CATEGORY_ICONS[slug] ?? ShoppingBasket;
}
