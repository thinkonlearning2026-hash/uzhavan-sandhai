import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { Product } from '../lib/types';
import { discountPercent, formatPaise, formatQty } from '../lib/format';
import { useCart } from '../context/CartContext';
import { ProductImage } from './ProductImage';
import { QtyStepper } from './QtyStepper';
import { HeartButton } from './HeartButton';

export function ProductCard({ product }: { product: Product }) {
  const { addItem, getQty, setQty } = useCart();
  const activeVariants = useMemo(
    () => product.variants.filter((v) => v.isActive),
    [product.variants],
  );
  const [variantIdx, setVariantIdx] = useState(0);
  const variant = activeVariants[variantIdx] ?? activeVariants[0];

  if (!variant) return null;

  const qty = getQty(variant.id);
  const pct = discountPercent(variant.mrp, variant.price);

  return (
    <div className="bg-white rounded-2xl p-2.5 flex flex-col border border-black/5 shadow-card hover:shadow-soft transition-shadow relative group">
      <Link to={`/product/${product.slug}`} className="block">
        <div className="relative w-full aspect-square rounded-xl overflow-hidden mb-2">
          {pct && (
            <span className="absolute top-1.5 left-1.5 z-10 bg-accent text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-md leading-none">
              {pct}% OFF
            </span>
          )}
          <ProductImage imageUrl={product.imageUrl} name={product.name} className="w-full h-full" />
          <HeartButton product={product} className="absolute top-1.5 right-1.5 z-10 w-8 h-8" />
        </div>
        <span className="text-[11px] font-semibold text-primary flex items-center gap-1">
          <Zap size={11} strokeWidth={3} /> 10 mins
        </span>
        <h3 className="text-sm font-bold text-gray-900 leading-tight line-clamp-2 min-h-[2.2em] mt-0.5">
          {product.name}
        </h3>
      </Link>

      {activeVariants.length > 1 ? (
        <div className="flex gap-1 flex-wrap mt-1 mb-1">
          {activeVariants.map((v, i) => (
            <button
              key={v.id}
              onClick={(e) => {
                e.preventDefault();
                setVariantIdx(i);
              }}
              className={`text-[10px] px-1.5 py-0.5 rounded-full border font-semibold ${
                i === variantIdx
                  ? 'border-primary bg-primary-light text-primary-dark'
                  : 'border-gray-200 text-gray-500'
              }`}
            >
              {formatQty(v.unitQty, v.unit)}
            </button>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-400 mt-0.5 mb-1">{formatQty(variant.unitQty, variant.unit)}</p>
      )}

      <div className="mt-auto pt-2 border-t border-gray-50 flex items-center justify-between gap-1">
        <div className="flex flex-col leading-none">
          <span className="text-sm font-extrabold text-gray-900">{formatPaise(variant.price)}</span>
          {pct && (
            <span className="text-[11px] text-gray-400 line-through">{formatPaise(variant.mrp)}</span>
          )}
        </div>
        {qty > 0 ? (
          <QtyStepper qty={qty} onChange={(n) => setQty(variant.id, n)} size="sm" />
        ) : (
          <button
            onClick={() => addItem(product, variant, 1)}
            className="h-8 px-3.5 rounded-full bg-primary text-white text-xs font-bold active:scale-95 transition-transform hover:bg-primary-container"
          >
            Add
          </button>
        )}
      </div>
    </div>
  );
}
