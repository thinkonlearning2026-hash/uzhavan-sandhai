import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, apiErrorMessage } from '../lib/api';
import { useMainStore } from '../lib/useStore';
import { Order, StoreInventoryRow } from '../lib/types';
import { Card, ErrorBanner, PageHeader, Spinner, Badge } from '../components/ui';
import { formatDate, formatNumber, formatPaise } from '../lib/format';

function StatCard({
  label,
  value,
  sub,
  tone = 'brand',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'brand' | 'accent' | 'red';
}) {
  const toneClasses: Record<string, string> = {
    brand: 'text-brand-700 bg-brand-50',
    accent: 'text-accent-600 bg-orange-50',
    red: 'text-red-600 bg-red-50',
  };
  return (
    <Card className="p-5">
      <div className="text-sm font-medium text-gray-500">{label}</div>
      <div className={`mt-2 inline-block rounded-lg px-0 text-2xl font-bold ${toneClasses[tone].split(' ')[0]}`}>
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-gray-400">{sub}</div>}
    </Card>
  );
}

export default function Dashboard() {
  const { store } = useMainStore();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [lowStock, setLowStock] = useState<StoreInventoryRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!store) return;
    let active = true;
    setLoading(true);
    Promise.all([
      api.get<Order[]>('/orders', { params: { storeId: store.id } }),
      api.get<StoreInventoryRow[]>('/inventory', { params: { storeId: store.id, lowOnly: 'true' } }),
    ])
      .then(([ordersRes, invRes]) => {
        if (!active) return;
        setOrders(ordersRes.data);
        setLowStock(invRes.data);
      })
      .catch((err) => active && setError(apiErrorMessage(err, 'Failed to load dashboard data')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [store?.id]);

  const totalSales = useMemo(
    () => (orders ?? []).reduce((sum, o) => (o.status === 'CANCELLED' ? sum : sum + o.total), 0),
    [orders],
  );

  const chartData = useMemo(() => {
    if (!orders) return [];
    const byDay = new Map<string, { orders: number; sales: number }>();
    for (const o of orders) {
      const day = new Date(o.placedAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
      });
      const entry = byDay.get(day) ?? { orders: 0, sales: 0 };
      entry.orders += 1;
      if (o.status !== 'CANCELLED') entry.sales += o.total;
      byDay.set(day, entry);
    }
    // Keep chronological order by re-deriving sorted unique dates from orders.
    const order = [...orders]
      .sort((a, b) => new Date(a.placedAt).getTime() - new Date(b.placedAt).getTime())
      .map((o) => new Date(o.placedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }));
    const seen = new Set<string>();
    const days: string[] = [];
    for (const d of order) {
      if (!seen.has(d)) {
        seen.add(d);
        days.push(d);
      }
    }
    return days.map((day) => ({ day, ...byDay.get(day)! }));
  }, [orders]);

  const recentOrders = useMemo(() => (orders ?? []).slice(0, 10), [orders]);

  if (error) {
    return <ErrorBanner message={error} />;
  }

  if (loading || !orders) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Dashboard" subtitle={store ? `${store.name} · ${store.address}` : undefined} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total Orders" value={formatNumber(orders.length)} tone="brand" />
        <StatCard label="Total Sales" value={formatPaise(totalSales)} tone="accent" />
        <StatCard
          label="Low Stock Items"
          value={formatNumber((lowStock ?? []).length)}
          sub="At or below reorder threshold"
          tone="red"
        />
      </div>

      <Card className="mt-6 p-5">
        <h2 className="mb-4 text-base font-semibold text-gray-800">Orders by day</h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#9ca3af" />
              <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" allowDecimals={false} />
              <Tooltip
                formatter={(value: number, name: string) =>
                  name === 'sales' ? formatPaise(value) : value
                }
              />
              <Bar dataKey="orders" fill="#16A34A" radius={[4, 4, 0, 0]} name="Orders" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <h2 className="mb-4 text-base font-semibold text-gray-800">Recent orders</h2>
        {recentOrders.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">No orders yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs uppercase text-gray-400">
                  <th className="py-2 pr-4">Order</th>
                  <th className="py-2 pr-4">Customer</th>
                  <th className="py-2 pr-4">Placed</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id} className="border-b border-gray-50 last:border-0">
                    <td className="py-2.5 pr-4 font-medium text-gray-800">{o.number}</td>
                    <td className="py-2.5 pr-4 text-gray-600">
                      {o.customer?.name || o.customer?.phone || '—'}
                    </td>
                    <td className="py-2.5 pr-4 text-gray-500">{formatDate(o.placedAt)}</td>
                    <td className="py-2.5 pr-4">
                      <Badge tone={o.status}>{o.status.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-medium text-gray-800">
                      {formatPaise(o.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
