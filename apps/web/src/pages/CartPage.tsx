import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, ShoppingBasket } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatPaise } from '../lib/format';
import { ProductImage } from '../components/ProductImage';
import { QtyStepper } from '../components/QtyStepper';
import { formatQty } from '../lib/format';

export function CartPage() {
  const { lines, subtotal, mrpTotal, setQty, removeItem } = useCart();
  const navigate = useNavigate();

  if (lines.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center pb-28">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary-light flex items-center justify-center text-primary">
          <ShoppingBasket size={30} strokeWidth={1.75} />
        </div>
        <h1 className="font-display font-bold text-xl text-gray-900 mb-2">Your cart is empty</h1>
        <p className="text-gray-500 mb-6">Add some fresh produce to get started.</p>
        <Link
          to="/shop"
          className="inline-block px-6 py-3 rounded-xl bg-primary text-white font-bold shadow-sm"
        >
          Start shopping
        </Link>
      </div>
    );
  }

  const savings = mrpTotal - subtotal;

  return (
    <div className="max-w-3xl mx-auto px-4 lg:px-8 py-6 pb-32 lg:pb-10">
      <h1 className="font-display font-bold text-2xl text-gray-900 mb-1">My Cart</h1>
      <p className="text-gray-500 text-sm mb-5">{lines.length} item(s)</p>

      <div className="bg-white rounded-2xl shadow-card divide-y divide-gray-50 mb-5">
        {lines.map((line) => (
          <div key={line.variantId} className="flex items-center gap-3 p-4">
            <Link to={`/product/${line.productSlug}`} className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
              <ProductImage imageUrl={line.imageUrl} name={line.productName} className="w-full h-full" />
            </Link>
            <div className="flex-1 min-w-0">
              <Link to={`/product/${line.productSlug}`} className="font-bold text-gray-900 hover:text-primary truncate block">
                {line.productName}
              </Link>
              <p className="text-xs text-gray-400">
                {line.variantLabel} ({formatQty(line.unitQty, line.unit)})
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="font-bold text-sm text-gray-900">
                  {formatPaise(line.price * line.qty)}
                </span>
                {line.mrp > line.price && (
                  <span className="text-xs text-gray-400 line-through">
                    {formatPaise(line.mrp * line.qty)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <QtyStepper qty={line.qty} onChange={(n) => setQty(line.variantId, n)} size="sm" />
              <button
                onClick={() => removeItem(line.variantId)}
                className="text-xs text-gray-400 hover:text-red-500"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl shadow-card p-5">
        <h2 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
          <ClipboardList size={17} className="text-primary" /> Bill Details
        </h2>
        <div className="flex justify-between text-sm text-gray-600 mb-2">
          <span>Item total</span>
          <span>{formatPaise(subtotal)}</span>
        </div>
        {savings > 0 && (
          <div className="flex justify-between text-sm text-primary-dark font-semibold mb-2">
            <span>Total savings</span>
            <span>− {formatPaise(savings)}</span>
          </div>
        )}
        <p className="text-xs text-gray-400 mt-1">
          Delivery fee & any coupon discount are calculated at checkout.
        </p>
        <div className="border-t border-gray-100 mt-3 pt-3 flex justify-between items-center">
          <span className="font-bold text-gray-900">Item total</span>
          <span className="font-extrabold text-lg text-gray-900">{formatPaise(subtotal)}</span>
        </div>
      </div>

      {/* Desktop inline CTA */}
      <button
        onClick={() => navigate('/checkout')}
        className="hidden lg:flex mt-5 w-full h-14 rounded-xl bg-primary text-white font-extrabold text-lg items-center justify-center shadow-sm active:scale-[0.99] transition-transform"
      >
        Proceed to Checkout →
      </button>

      {/* Mobile sticky CTA */}
      <div className="lg:hidden fixed bottom-16 left-0 right-0 bg-white border-t border-gray-100 p-3 shadow-soft z-30">
        <button
          onClick={() => navigate('/checkout')}
          className="w-full h-13 py-3.5 rounded-xl bg-primary text-white font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
        >
          {formatPaise(subtotal)} · Proceed to Checkout →
        </button>
      </div>
    </div>
  );
}
