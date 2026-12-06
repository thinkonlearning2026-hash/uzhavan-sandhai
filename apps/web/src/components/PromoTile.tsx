import { Link } from 'react-router-dom';
import { SERVER_ORIGIN } from '../lib/api';
import { Category, HomeTile } from '../lib/types';

// Text on a light tile colour has to be dark or it disappears.
export function isLightColor(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 160;
}

function tileHref(tile: HomeTile, categories: Category[]): string | null {
  if (!tile.linkType || !tile.linkValue) return null;
  switch (tile.linkType) {
    case 'CATEGORY': {
      const slug = categories.find((c) => c.id === tile.linkValue)?.slug;
      return slug ? `/shop?category=${slug}` : '/shop';
    }
    case 'PRODUCT':
      return `/product/${tile.linkValue}`;
    case 'SEARCH':
      return `/search?q=${encodeURIComponent(tile.linkValue)}`;
  }
}

// One admin-managed promo card in the home picks grid.
export function PromoTile({ tile, categories }: { tile: HomeTile; categories: Category[] }) {
  const href = tileHref(tile, categories);
  const base = 'rounded-lg overflow-hidden min-h-[200px] flex flex-col justify-between';

  const inner = tile.imageUrl ? (
    <img src={`${SERVER_ORIGIN}${tile.imageUrl}`} alt="" className="absolute inset-0 w-full h-full object-cover" />
  ) : (
    <>
      <span className="text-[11px] font-semibold uppercase">{tile.tag ?? ''}</span>
      <div>
        <p className="font-display font-semibold text-2xl leading-tight break-words">{tile.title}</p>
        {tile.subtitle && <p className="text-xs opacity-80 mt-0.5">{tile.subtitle}</p>}
        {href && <span className="text-[11px] font-semibold underline">Shop now</span>}
      </div>
    </>
  );

  const bg = tile.bgColor ?? '#003617';
  const cls = `${base} relative p-3 ${tile.imageUrl ? 'bg-gray-100' : isLightColor(bg) ? 'text-gray-900' : 'text-white'}`;
  const style = tile.imageUrl ? undefined : { backgroundColor: bg };

  return href ? (
    <Link to={href} className={cls} style={style}>
      {inner}
    </Link>
  ) : (
    <div className={cls} style={style}>
      {inner}
    </div>
  );
}
