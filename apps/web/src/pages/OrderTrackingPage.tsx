import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bike,
  Check,
  CheckCircle2,
  Home,
  Package,
  Receipt,
  type LucideIcon,
} from 'lucide-react';
import { api } from '../lib/api';
import { Order, OrderStatus } from '../lib/types';
import { formatPaise } from '../lib/format';

const STEPS: { status: OrderStatus; label: string; Icon: LucideIcon }[] = [
  { status: 'PLACED', label: 'Order Placed', Icon: Receipt },
  { status: 'CONFIRMED', label: 'Confirmed', Icon: CheckCircle2 },
  { status: 'PACKED', label: 'Packed', Icon: Package },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', Icon: Bike },
  { status: 'DELIVERED', label: 'Delivered', Icon: Home },
];

function formatTime(iso?: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function OrderTrackingPage() {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    if (!id) return;
    try {
      const o = await api.get<Order>(`/orders/${id}`);
      setOrder(o);
    } catch (err: any) {
      setError(err.message || 'Could not load order');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) return <p className="text-center text-gray-400 py-16">Loading order…</p>;
  if (error || !order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-red-500 mb-4">{error || 'Order not found'}</p>
        <Link to="/orders" className="text-primary font-semibold inline-flex items-center gap-1.5">
          <ArrowLeft size={16} /> Back to my orders
        </Link>
      </div>
    );
  }

  const isCancelled = order.status === 'CANCELLED';
  const currentIdx = STEPS.findIndex((s) => s.status === order.status);

  return (
    <div className="max-w-2xl mx-auto px-4 lg:px-8 py-6 pb-24 lg:pb-10">
      <div className="flex items-center justify-between mb-5">
        <div>
          <p className="text-xs text-gray-400 uppercase font-bold">Order Tracking</p>
          <h1 className="font-display font-bold text-xl text-gray-900">#{order.number}</h1>
        </div>
        <Link to="/orders" className="text-primary text-sm font-semibold hover:underline">
          All orders
        </Link>
      </div>

      {isCancelled ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-5 mb-5 text-center">
          <p className="font-bold text-red-600">This order was cancelled.</p>
        </div>
      ) : (
        <>
          {order.paymentMethod === 'COD' && order.delivery?.otp && order.status !== 'DELIVERED' && (
            <div className="bg-accent text-white rounded-2xl p-5 mb-5 text-center shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wide opacity-90 mb-1">
                Give this code to your delivery partner
              </p>
              <p className="text-4xl font-extrabold tracking-[0.3em]">{order.delivery.otp}</p>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-card p-5 mb-5">
            <h2 className="font-bold text-gray-900 mb-4">Order Progress</h2>
            <div className="flex flex-col gap-0">
              {STEPS.map((step, i) => {
                const done = i <= currentIdx;
                const isCurrent = i === currentIdx;
                let time: string | null = null;
                if (step.status === 'PLACED') time = formatTime(order.placedAt);
                if (step.status === 'OUT_FOR_DELIVERY') time = formatTime(order.delivery?.pickedUpAt);
                if (step.status === 'DELIVERED') time = formatTime(order.delivery?.deliveredAt);

                return (
                  <div key={step.status} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 ${
                          done ? 'bg-primary text-white' : 'bg-gray-100 text-gray-300'
                        } ${isCurrent ? 'ring-4 ring-primary-light' : ''}`}
                      >
                        {done && !isCurrent ? (
                          <Check size={16} strokeWidth={3} />
                        ) : (
                          <step.Icon size={16} strokeWidth={2.25} />
                        )}
                      </div>
                      {i < STEPS.length - 1 && (
                        <div className={`w-0.5 flex-1 min-h-[28px] ${i < currentIdx ? 'bg-primary' : 'bg-gray-100'}`} />
                      )}
                    </div>
                    <div className="pb-6 flex-1 flex items-center justify-between">
                      <p className={`font-bold text-sm ${done ? 'text-gray-900' : 'text-gray-300'}`}>
                        {step.label}
                      </p>
                      {time && <span className="text-xs text-gray-400">{time}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      <div className="bg-white rounded-2xl shadow-card p-5 mb-5">
        <h2 className="font-bold text-gray-900 mb-3">Delivery Address</h2>
        {order.address ? (
          <p className="text-sm text-gray-600">
            {order.address.label ? `${order.address.label}: ` : ''}
            {order.address.line1}, {order.address.city} - {order.address.pincode}
          </p>
        ) : (
          <p className="text-sm text-gray-400">No address on file (counter sale)</p>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-card p-5">
        <h2 className="font-bold text-gray-900 mb-3">
          Order Details ({order.items.length} item{order.items.length > 1 ? 's' : ''})
        </h2>
        <div className="divide-y divide-gray-50">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between py-2 text-sm">
              <span className="text-gray-700">
                {item.nameSnapshot} × {item.qty}
              </span>
              <span className="font-semibold text-gray-900">{formatPaise(item.lineTotal)}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-100 mt-2 pt-3 flex flex-col gap-1 text-sm">
          <div className="flex justify-between text-gray-500">
            <span>Subtotal</span>
            <span>{formatPaise(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-primary-dark">
              <span>Coupon discount</span>
              <span>− {formatPaise(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-gray-500">
            <span>Delivery fee</span>
            <span>{order.deliveryFee === 0 ? 'FREE' : formatPaise(order.deliveryFee)}</span>
          </div>
          <div className="flex justify-between font-extrabold text-gray-900 text-base pt-1">
            <span>Total ({order.paymentMethod === 'COD' ? 'Pay on delivery' : order.paymentMethod})</span>
            <span>{formatPaise(order.total)}</span>
          </div>
          <div className="flex justify-between text-xs text-gray-400 mt-1">
            <span>Payment status</span>
            <span className="font-semibold">{order.paymentStatus}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
