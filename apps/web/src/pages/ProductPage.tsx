import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { Product } from '../lib/types';
import { discountPercent, formatPaise, formatQty } from '../lib/format';
import { ProductImage } from '../components/ProductImage';
import { QtyStepper } from '../components/QtyStepper';
import { HeartButton } from '../components/HeartButton';
import { useCart } from '../context/CartContext';

export function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [variantIdx, setVariantIdx] = useState(0);
  const { addItem, getQty, setQty } = useCart();

  useEffect(() => {
    if (!slug) return;
    setProduct(null);
    setNotFound(false);
    api
      .get<Product>(`/catalog/products/${slug}`, false)
      .then((p) => {
        setProduct(p);
        setVariantIdx(0);
      })
      .catch(() => setNotFound(true));
  }, [slug]);

  if (notFound) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-500 mb-4">Product not found.</p>
        <Link to="/shop" className="text-primary font-semibold">
          ← Back to shop
        </Link>
      </div>
    );
  }

  if (!product) {
    return <p className="text-center text-gray-400 py-16">Loading…</p>;
  }

  const variants = product.variants.filter((v) => v.isActive);
  const variant = variants[variantIdx] ?? variants[0];
  const qty = variant ? getQty(variant.id) : 0;
  const pct = variant ? discountPercent(variant.mrp, variant.price) : null;

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 py-6 pb-28 lg:pb-10">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 text-gray-500 hover:text-primary text-sm font-semibold flex items-center gap-1"
      >
        <ArrowLeft size={15} /> Back
      </button>

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="relative rounded-2xl overflow-hidden aspect-square bg-white shadow-card">
          <ProductImage imageUrl={product.imageUrl} name={product.name} className="w-full h-full" />
          <HeartButton product={product} size={20} className="absolute top-3 right-3 w-10 h-10" />
        </div>

        <div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-primary bg-primary-light px-2 py-1 rounded-full mb-3">
            <Zap size={12} strokeWidth={3} /> 10 mins to your door
          </span>
          <h1 className="font-display font-extrabold text-2xl lg:text-3xl text-gray-900">
            {product.name}
          </h1>
          {product.description && (
            <p className="text-gray-500 text-sm mt-2">{product.description}</p>
          )}

          {variant && (
            <div className="flex items-end gap-3 mt-4">
              <span className="text-2xl font-extrabold text-gray-900">
                {formatPaise(variant.price)}
              </span>
              {pct && (
                <>
                  <span className="text-gray-400 line-through text-lg">
                    {formatPaise(variant.mrp)}
                  </span>
                  <span className="text-xs font-extrabold text-primary bg-primary-light px-2 py-1 rounded-full">
                    {pct}% OFF
                  </span>
                </>
              )}
            </div>
          )}
          <p className="text-xs text-gray-400 mt-1">(Incl. all taxes)</p>

          {variants.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-bold uppercase text-gray-400 mb-2">Select quantity</p>
              <div className="flex gap-2 flex-wrap">
                {variants.map((v, i) => (
                  <button
                    key={v.id}
                    onClick={() => setVariantIdx(i)}
                    className={`px-4 py-2 rounded-xl border-2 text-sm font-bold flex flex-col items-center ${
                      i === variantIdx
                        ? 'border-primary bg-primary-light text-primary-dark'
                        : 'border-gray-200 text-gray-600'
                    }`}
                  >
                    <span>{formatQty(v.unitQty, v.unit)}</span>
                    <span className="text-xs font-normal">{formatPaise(v.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-offwhite rounded-xl p-4 mt-6 flex items-center gap-3">
            <ShieldCheck size={22} className="text-primary shrink-0" />
            <p className="text-sm text-gray-600">
              <span className="font-bold">100% Quality Guarantee</span> — instant replacement or
              refund if you're not satisfied with freshness.
            </p>
          </div>

          {variant && (
            <div className="hidden lg:flex items-center justify-between mt-8 bg-white rounded-2xl shadow-card p-4">
              <div>
                <p className="text-xs text-gray-400">Total price</p>
                <p className="font-extrabold text-xl text-gray-900">
                  {formatPaise(variant.price * Math.max(qty, 1))}
                </p>
              </div>
              {qty > 0 ? (
                <QtyStepper qty={qty} onChange={(n) => setQty(variant.id, n)} />
              ) : (
                <button
                  onClick={() => addItem(product, variant, 1)}
                  className="h-12 px-8 rounded-xl bg-accent text-white font-extrabold shadow-sm active:scale-[0.98] transition-transform"
                >
                  Add to basket
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile sticky add bar */}
      {variant && (
        <div className="lg:hidden fixed bottom-16 left-0 right-0 bg-white border-t border-gray-100 shadow-soft p-3 flex items-center justify-between z-30">
          <div>
            <p className="text-xs text-gray-400">Total price</p>
            <p className="font-extrabold text-lg text-gray-900">
              {formatPaise(variant.price * Math.max(qty, 1))}
            </p>
          </div>
          {qty > 0 ? (
            <QtyStepper qty={qty} onChange={(n) => setQty(variant.id, n)} />
          ) : (
            <button
              onClick={() => addItem(product, variant, 1)}
              className="h-11 px-6 rounded-xl bg-accent text-white font-extrabold shadow-sm active:scale-[0.98] transition-transform"
            >
              Add to basket
            </button>
          )}
        </div>
      )}
    </div>
  );
}
