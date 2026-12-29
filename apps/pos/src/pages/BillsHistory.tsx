import { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { formatMoney } from '../lib/money';
import { useStore } from '../lib/store';
import type { Order } from '../lib/types';
import ReceiptPreview from '../components/ReceiptPreview';

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Cash',
  UPI_COUNTER: 'UPI',
  CARD_COUNTER: 'Card',
  RAZORPAY: 'Online',
  COD: 'COD',
};

export default function BillsHistory() {
  const { store } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [posOnly, setPosOnly] = useState(true);
  const [openOrder, setOpenOrder] = useState<Order | null>(null);
  const [openLoading, setOpenLoading] = useState<string | null>(null);

  useEffect(() => {
    if (!store) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.get<Order[]>(`/orders?storeId=${encodeURIComponent(store.id)}`);
        if (!cancelled) setOrders(data);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load bills.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [store]);

  const filtered = useMemo(() => {
    let list = orders;
    if (posOnly) list = list.filter((o) => o.source === 'POS');
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.number.toLowerCase().includes(q) ||
          (o.customer?.phone ?? '').includes(q) ||
          (o.customer?.name ?? '').toLowerCase().includes(q),
      );
    }
    return list;
  }, [orders, posOnly, search]);

  async function reprint(orderId: string) {
    setOpenLoading(orderId);
    try {
      const full = await api.get<Order>(`/orders/${orderId}`);
      setOpenOrder(full);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load this bill.');
    } finally {
      setOpenLoading(null);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="border-b-2 border-slate-200 px-6 py-4">
        <h1 className="text-xl font-bold">Bills History</h1>
        <p className="text-sm text-slate-500">
          {store?.name ?? ''} — click a row to reopen and reprint the receipt
        </p>
      </header>

      <div className="flex items-center gap-3 border-b-2 border-slate-200 px-6 py-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by bill number, customer name or phone..."
          className="flex-1 rounded border-2 border-slate-300 px-4 py-2 focus:border-brand focus:outline-none"
        />
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={posOnly}
            onChange={(e) => setPosOnly(e.target.checked)}
            className="h-4 w-4"
          />
          Counter sales only
        </label>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {loading && <div className="p-6 text-center text-slate-500">Loading bills...</div>}
        {error && <div className="p-4 font-semibold text-red-600">{error}</div>}

        {!loading && !error && (
          <table className="w-full border-2 border-slate-200 text-left">
            <thead className="sticky top-0 bg-slate-100 text-sm uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Bill No</th>
                <th className="px-3 py-2">Date &amp; Time</th>
                <th className="px-3 py-2">Items</th>
                <th className="px-3 py-2">Mode</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Amount (Rs.)</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center text-slate-400">
                    No bills found.
                  </td>
                </tr>
              )}
              {filtered.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => reprint(o.id)}
                  className="cursor-pointer border-t border-slate-100 hover:bg-brand-light/40"
                >
                  <td className="px-3 py-3 font-semibold">{o.number}</td>
                  <td className="px-3 py-3">
                    {new Date(o.placedAt).toLocaleDateString('en-IN')}{' '}
                    {new Date(o.placedAt).toLocaleTimeString('en-IN')}
                  </td>
                  <td className="px-3 py-3">{o.items?.length ?? '—'} item(s)</td>
                  <td className="px-3 py-3">{PAYMENT_LABELS[o.paymentMethod] ?? o.paymentMethod}</td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-bold ${
                        o.paymentStatus === 'PAID'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold">
                    {formatMoney(o.total)}
                    {!!o.negotiatedDiscount && (
                      <div className="text-xs font-normal text-amber-700">
                        reduced by {formatMoney(o.negotiatedDiscount)}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right text-sm font-semibold text-brand-dark">
                    {openLoading === o.id ? 'Loading...' : 'Reprint ->'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {openOrder && <ReceiptPreview order={openOrder} onClose={() => setOpenOrder(null)} />}
    </div>
  );
}
