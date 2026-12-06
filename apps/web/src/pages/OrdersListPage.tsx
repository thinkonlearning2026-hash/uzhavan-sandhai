import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt } from 'lucide-react';
import { api } from '../lib/api';
import { Order } from '../lib/types';
import { formatPaise } from '../lib/format';

const STATUS_STYLES: Record<string, string> = {
  PLACED: 'bg-blue-50 text-blue-600',
  CONFIRMED: 'bg-blue-50 text-blue-600',
  PACKED: 'bg-amber-50 text-amber-600',
  OUT_FOR_DELIVERY: 'bg-orange-50 text-orange-600',
  DELIVERED: 'bg-green-50 text-green-700',
  CANCELLED: 'bg-red-50 text-red-600',
};

export function OrdersListPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Order[]>('/orders')
      .then(setOrders)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-center text-gray-400 py-16">Loading orders…</p>;

  if (orders.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary-light flex items-center justify-center text-primary">
          <Receipt size={30} strokeWidth={1.75} />
        </div>
        <h1 className="font-display font-bold text-xl text-gray-900 mb-2">No orders yet</h1>
        <p className="text-gray-500 mb-6">Your placed orders will show up here.</p>
        <Link to="/shop" className="inline-block px-6 py-3 rounded-xl bg-primary text-white font-bold">
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 lg:px-8 py-6 pb-24 lg:pb-10">
      <h1 className="font-display font-bold text-2xl text-gray-900 mb-5">My Orders</h1>
      <div className="flex flex-col gap-3">
        {orders.map((o) => (
          <Link
            key={o.id}
            to={`/orders/${o.id}`}
            className="bg-white rounded-2xl shadow-card p-4 flex items-center justify-between hover:shadow-soft transition-shadow"
          >
            <div>
              <p className="font-bold text-gray-900">#{o.number}</p>
              <p className="text-xs text-gray-400">
                {new Date(o.placedAt).toLocaleString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                · {o.items.length} item(s)
              </p>
            </div>
            <div className="text-right">
              <p className="font-extrabold text-gray-900">{formatPaise(o.total)}</p>
              <span
                className={`inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full mt-1 ${
                  STATUS_STYLES[o.status] ?? 'bg-gray-50 text-gray-500'
                }`}
              >
                {o.status.replace(/_/g, ' ')}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
