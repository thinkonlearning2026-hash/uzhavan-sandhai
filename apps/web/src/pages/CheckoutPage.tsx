import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Banknote, CreditCard, MapPin, Smartphone, Tag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAddresses } from '../context/AddressContext';
import { api, ApiError } from '../lib/api';
import { Order } from '../lib/types';
import { formatPaise } from '../lib/format';
import { AddressModal } from '../components/AddressModal';

type PaymentMethod = 'COD' | 'RAZORPAY';

export function CheckoutPage() {
  const { lines, subtotal, couponCode, setCouponCode, clear } = useCart();
  const { addresses, selectedId, selectAddress } = useAddresses();
  const navigate = useNavigate();

  const [payment, setPayment] = useState<PaymentMethod>('COD');
  const [couponInput, setCouponInput] = useState(couponCode);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  async function handlePlaceOrder() {
    setError('');
    if (!selectedId) {
      setError('Please select or add a delivery address.');
      return;
    }
    if (lines.length === 0) {
      setError('Your cart is empty.');
      return;
    }
    setPlacing(true);
    try {
      const body = {
        items: lines.map((l) => ({ variantId: l.variantId, qty: l.qty })),
        addressId: selectedId,
        paymentMethod: payment,
        ...(couponInput.trim() ? { couponCode: couponInput.trim() } : {}),
      };
      const res = await api.post<{ order: Order }>('/orders', body);
      clear();
      navigate(`/orders/${res.order.id}`, { state: { justPlaced: true } });
    } catch (err: any) {
      const message =
        err instanceof ApiError ? err.message : 'Could not place order. Please try again.';
      setError(message);
    } finally {
      setPlacing(false);
    }
  }

  if (lines.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <p className="text-gray-500 mb-4">Your cart is empty — add items before checking out.</p>
        <button onClick={() => navigate('/shop')} className="text-primary font-semibold inline-flex items-center gap-1.5">
          <ArrowLeft size={16} /> Back to shopping
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 lg:px-8 py-6 pb-32 lg:pb-10">
      <h1 className="font-display font-bold text-2xl text-gray-900 mb-5">Checkout</h1>

      {/* Address */}
      <section className="bg-white rounded-2xl shadow-card p-5 mb-5">
        <div className="flex justify-between items-center mb-3">
          <h2 className="font-bold text-gray-900 flex items-center gap-2">
            <MapPin size={17} className="text-primary" /> Delivery Address
          </h2>
          <button
            onClick={() => setShowAddressModal(true)}
            className="text-primary text-sm font-bold hover:underline"
          >
            + Add new
          </button>
        </div>
        {addresses.length === 0 ? (
          <p className="text-sm text-gray-500">
            No saved addresses yet.{' '}
            <button onClick={() => setShowAddressModal(true)} className="text-primary font-semibold">
              Add one
            </button>{' '}
            to continue.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {addresses.map((a) => (
              <label
                key={a.id}
                className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${
                  selectedId === a.id ? 'border-primary bg-primary-light/40' : 'border-gray-100'
                }`}
              >
                <input
                  type="radio"
                  name="address"
                  checked={selectedId === a.id}
                  onChange={() => selectAddress(a.id)}
                  className="mt-1 accent-primary"
                />
                <div className="text-sm">
                  <p className="font-bold text-gray-900">
                    {a.label || 'Address'} {a.isDefault && <span className="text-xs text-primary font-semibold">(Default)</span>}
                  </p>
                  <p className="text-gray-500">
                    {a.line1}
                    {a.line2 ? `, ${a.line2}` : ''}
                    {a.landmark ? `, near ${a.landmark}` : ''}, {a.city} - {a.pincode}
                  </p>
                  {(a.lat == null || a.lng == null) && (
                    <p className="text-xs text-red-500 mt-1">
                      Missing location pin — edit this address to add lat/lng before ordering.
                    </p>
                  )}
                </div>
              </label>
            ))}
          </div>
        )}
      </section>

      {/* Payment */}
      <section className="bg-white rounded-2xl shadow-card p-5 mb-5">
        <h2 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
          <CreditCard size={17} className="text-primary" /> Payment Method
        </h2>
        <div className="flex flex-col gap-2">
          <label
            className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer ${
              payment === 'COD' ? 'border-primary bg-primary-light/40' : 'border-gray-100'
            }`}
          >
            <input
              type="radio"
              name="payment"
              checked={payment === 'COD'}
              onChange={() => setPayment('COD')}
              className="accent-primary"
            />
            <Banknote size={20} className="text-primary shrink-0" />
            <div>
              <p className="font-bold text-sm text-gray-900">Cash on Delivery</p>
              <p className="text-xs text-gray-500">Pay with cash when your order arrives</p>
            </div>
          </label>
          <label className="flex items-center gap-3 p-3 rounded-xl border-2 border-gray-100 opacity-50 cursor-not-allowed">
            <input type="radio" disabled className="accent-primary" />
            <Smartphone size={20} className="text-gray-400 shrink-0" />
            <div className="flex-1">
              <p className="font-bold text-sm text-gray-900">UPI / Card / Razorpay</p>
              <p className="text-xs text-gray-500">Online payment gateway</p>
            </div>
            <span className="text-[10px] font-extrabold text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
              COMING SOON
            </span>
          </label>
        </div>
      </section>

      {/* Coupon */}
      <section className="bg-white rounded-2xl shadow-card p-5 mb-5">
        <h2 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
          <Tag size={17} className="text-primary" /> Coupon Code
        </h2>
        <input
          value={couponInput}
          onChange={(e) => {
            setCouponInput(e.target.value.toUpperCase());
            setCouponCode(e.target.value.toUpperCase());
          }}
          placeholder="Enter coupon code (optional)"
          className="input"
        />
        <p className="text-xs text-gray-400 mt-2">
          Applied when you place the order — invalid codes will show an error below.
        </p>
      </section>

      {/* Summary */}
      <section className="bg-white rounded-2xl shadow-card p-5 mb-5">
        <h2 className="font-bold text-gray-900 mb-3">Order Summary</h2>
        <div className="flex justify-between text-sm text-gray-600 mb-1">
          <span>Item total ({lines.length} items)</span>
          <span>{formatPaise(subtotal)}</span>
        </div>
        <p className="text-xs text-gray-400 mt-2">
          Delivery fee (flat ₹25 below ₹199, free above) and any coupon discount are applied
          server-side and will appear on your order.
        </p>
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl p-3 mb-5">
          {error}
        </div>
      )}

      <button
        onClick={handlePlaceOrder}
        disabled={placing}
        className="hidden lg:flex w-full h-14 rounded-xl bg-primary text-white font-extrabold text-lg items-center justify-center shadow-sm active:scale-[0.99] transition-transform disabled:opacity-60"
      >
        {placing ? 'Placing order…' : `Place order · ${formatPaise(subtotal)}`}
      </button>

      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 p-3 shadow-soft z-30">
        <button
          onClick={handlePlaceOrder}
          disabled={placing}
          className="w-full h-13 py-3.5 rounded-xl bg-primary text-white font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform disabled:opacity-60"
        >
          {placing ? 'Placing order…' : `Place order · ${formatPaise(subtotal)}`}
        </button>
      </div>

      <AddressModal open={showAddressModal} onClose={() => setShowAddressModal(false)} />
    </div>
  );
}
