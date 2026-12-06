import { Link, useLocation } from 'react-router-dom';
import { useCategories } from './useCategories';

// The category tabs. They share the row equally so they fit any screen
// width without sideways scrolling; long names wrap to two lines.
export function CategoryNav() {
  const cats = useCategories();
  const { pathname, search } = useLocation();
  const active = pathname === '/shop' ? new URLSearchParams(search).get('category') : null;
  if (cats.length === 0) return null;
  return (
    <nav aria-label="Categories" className="flex gap-1 pb-2">
      {cats.map((c) => {
        const on = c.slug === active;
        return (
          <Link
            key={c.id}
            to={`/shop?category=${c.slug}`}
            className={`flex-1 min-w-0 min-h-[40px] flex items-center justify-center text-center rounded-lg px-1 py-1.5 text-[10px] sm:text-xs font-bold uppercase leading-tight tracking-wide transition-colors ${
              on ? 'bg-primary text-white' : 'bg-offwhite text-gray-600 hover:text-primary border border-gray-200'
            }`}
          >
            {c.name}
          </Link>
        );
      })}
    </nav>
  );
}
