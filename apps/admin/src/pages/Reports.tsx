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
import { ProductSales, ReportSummary } from '../lib/types';
import { Card, EmptyState, ErrorBanner, Input, PageHeader, Spinner, Button } from '../components/ui';
import { formatDateOnly, formatNumber, formatPaise } from '../lib/format';

function toInputDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

type Preset = 'today' | '7d' | '30d' | 'custom';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'Cash on delivery',
  RAZORPAY: 'Razorpay',
  UPI_COUNTER: 'UPI (counter)',
  CARD_COUNTER: 'Card (counter)',
};

function StatCard({ label, value, tone = 'brand' }: { label: string; value: string; tone?: 'brand' | 'accent' | 'red' }) {
  const toneClasses: Record<string, string> = {
    brand: 'text-brand-700',
    accent: 'text-accent-600',
    red: 'text-red-600',
  };
  return (
    <Card className="p-5">
      <div className="text-sm font-medium text-gray-500">{label}</div>
      <div className={`mt-2 text-2xl font-bold ${toneClasses[tone]}`}>{value}</div>
    </Card>
  );
}

function formatQty(qty: number, unit: string): string {
  const n = Number.isInteger(qty) ? String(qty) : qty.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  const label: Record<string, string> = { KG: 'kg', GRAM: 'g', PIECE: 'pc', BUNCH: 'bunch', LITRE: 'L', PACK: 'pack' };
  return `${n} ${label[unit] ?? unit.toLowerCase()}`;
}

export default function Reports() {
  const { store } = useMainStore();
  const [preset, setPreset] = useState<Preset>('30d');
  const [from, setFrom] = useState(() => toInputDate(daysAgo(29)));
  const [to, setTo] = useState(() => toInputDate(new Date()));
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState('');
  const [productSales, setProductSales] = useState<ProductSales | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  function applyPreset(p: Preset) {
    setPreset(p);
    const today = new Date();
    if (p === 'today') {
      setFrom(toInputDate(today));
      setTo(toInputDate(today));
    } else if (p === '7d') {
      setFrom(toInputDate(daysAgo(6)));
      setTo(toInputDate(today));
    } else if (p === '30d') {
      setFrom(toInputDate(daysAgo(29)));
      setTo(toInputDate(today));
    }
  }

  useEffect(() => {
    if (!store) return;
    let active = true;
    setLoading(true);
    setError(null);
    api
      .get<ReportSummary>('/reports/summary', {
        params: {
          storeId: store.id,
          from: `${from}T00:00:00.000`,
          to: `${to}T23:59:59.999`,
        },
      })
      .then((res) => {
        if (!active) return;
        setSummary(res.data);
      })
      .catch((err) => active && setError(apiErrorMessage(err, 'Failed to load report')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [store?.id, from, to]);

  useEffect(() => {
    if (!store) return;
    let active = true;
    api
      .get<ProductSales>('/reports/product-sales', {
        params: { storeId: store.id, from: `${from}T00:00:00.000`, to: `${to}T23:59:59.999` },
      })
      .then((res) => active && setProductSales(res.data))
      .catch((err) => active && setError(apiErrorMessage(err, 'Failed to load product sales')));
    return () => {
      active = false;
    };
  }, [store?.id, from, to]);

  const chartData = useMemo(
    () =>
      (summary?.salesByDay ?? []).map((d) => ({
        day: formatDateOnly(d.date),
        amount: d.amount,
        orders: d.orders,
      })),
    [summary],
  );

  // Every calendar day in the selected range, oldest first — one column each.
  const days = useMemo(() => {
    const out: string[] = [];
    const d = new Date(`${from}T00:00:00`);
    const end = new Date(`${to}T00:00:00`);
    while (d <= end && out.length < 366) {
      out.push(toInputDate(d));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }, [from, to]);

  const filteredTopProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const products = productSales?.products ?? [];
    return q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products;
  }, [productSales, productQuery]);

  // Downloads the same date range currently selected above as a PDF —
  // needs a blob fetch (not a plain link) since the request has to carry
  // the admin's auth header.
  async function downloadInvoicePdf() {
    if (!store) return;
    setDownloadingPdf(true);
    setError(null);
    try {
      const res = await api.get('/reports/invoice-pdf', {
        params: { storeId: store.id, from: `${from}T00:00:00.000`, to: `${to}T23:59:59.999` },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `sales-summary-${from}_to_${to}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to download PDF'));
    } finally {
      setDownloadingPdf(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle={store ? `Sales summary for ${store.name}` : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(['today', '7d', '30d'] as Preset[]).map((p) => (
              <Button
                key={p}
                variant={preset === p ? 'primary' : 'secondary'}
                className="px-3 py-1.5 text-xs"
                onClick={() => applyPreset(p)}
              >
                {p === 'today' ? 'Today' : p === '7d' ? '7 days' : '30 days'}
              </Button>
            ))}
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setPreset('custom');
                setFrom(e.target.value);
              }}
              className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
            <span className="text-xs text-gray-400">to</span>
            <input
              type="date"
              value={to}
              min={from}
              max={toInputDate(new Date())}
              onChange={(e) => {
                setPreset('custom');
                setTo(e.target.value);
              }}
              className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
            <Button
              variant="secondary"
              className="px-3 py-1.5 text-xs"
              disabled={downloadingPdf}
              onClick={downloadInvoicePdf}
            >
              {downloadingPdf ? 'Preparing…' : '⬇ Download PDF'}
            </Button>
          </div>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      {loading || !summary ? (
        <div className="flex h-64 items-center justify-center">
          <Spinner />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Sales" value={formatPaise(summary.totalSales)} tone="brand" />
            <StatCard label="Total Orders" value={formatNumber(summary.totalOrders)} tone="accent" />
            <StatCard label="Average Order Value" value={formatPaise(summary.avgOrderValue)} tone="brand" />
            <StatCard label="GST Collected" value={formatPaise(summary.gstCollected)} tone="red" />
          </div>

          <Card className="mt-6 p-5">
            <h2 className="mb-4 text-base font-semibold text-gray-800">Sales by day</h2>
            {chartData.length === 0 ? (
              <EmptyState message="No sales in this range." />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" allowDecimals={false} />
                    <Tooltip formatter={(value: number) => formatPaise(value)} />
                    <Bar dataKey="amount" fill="#16A34A" radius={[4, 4, 0, 0]} name="Sales" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-4 text-base font-semibold text-gray-800">By payment method</h2>
              {summary.byPaymentMethod.length === 0 ? (
                <EmptyState message="No payments in this range." />
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs uppercase text-gray-400">
                      <th className="py-2 pr-4">Method</th>
                      <th className="py-2 pr-4 text-right">Orders</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.byPaymentMethod.map((row) => (
                      <tr key={row.key} className="border-b border-gray-50 last:border-0">
                        <td className="py-2.5 pr-4 font-medium text-gray-800">
                          {PAYMENT_METHOD_LABELS[row.key] ?? row.key}
                        </td>
                        <td className="py-2.5 pr-4 text-right text-gray-500">{formatNumber(row.count)}</td>
                        <td className="py-2.5 text-right font-medium text-gray-800">{formatPaise(row.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 text-base font-semibold text-gray-800">By source</h2>
              {summary.bySource.length === 0 ? (
                <EmptyState message="No orders in this range." />
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs uppercase text-gray-400">
                      <th className="py-2 pr-4">Source</th>
                      <th className="py-2 pr-4 text-right">Orders</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.bySource.map((row) => (
                      <tr key={row.key} className="border-b border-gray-50 last:border-0">
                        <td className="py-2.5 pr-4 font-medium text-gray-800">
                          {row.key === 'ONLINE' ? 'Online' : 'POS (in-store)'}
                        </td>
                        <td className="py-2.5 pr-4 text-right text-gray-500">{formatNumber(row.count)}</td>
                        <td className="py-2.5 text-right font-medium text-gray-800">{formatPaise(row.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </div>

          <Card className="mt-6 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-gray-800">Quantity sold per vegetable, day by day</h2>
              <div className="max-w-xs">
                <Input
                  placeholder="Search products…"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                />
              </div>
            </div>
            {!productSales || productSales.products.length === 0 ? (
              <EmptyState message="No products found." />
            ) : filteredTopProducts.length === 0 ? (
              <EmptyState message="No products match your search." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs uppercase text-gray-400">
                      <th className="sticky left-0 bg-white py-2 pr-4">Vegetable</th>
                      {days.map((d) => (
                        <th key={d} className="whitespace-nowrap px-3 py-2 text-right">{formatDateOnly(d)}</th>
                      ))}
                      <th className="whitespace-nowrap py-2 pl-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTopProducts.map((p) => (
                      <tr key={p.productId} className="border-b border-gray-50 last:border-0">
                        <td className="sticky left-0 whitespace-nowrap bg-white py-2.5 pr-4 font-medium text-gray-800">{p.name}</td>
                        {days.map((d) => (
                          <td
                            key={d}
                            className={`whitespace-nowrap px-3 py-2.5 text-right ${p.daily[d] ? 'font-medium text-brand-700' : 'text-gray-300'}`}
                          >
                            {p.daily[d] ? formatQty(p.daily[d], p.unit) : '–'}
                          </td>
                        ))}
                        <td className="whitespace-nowrap py-2.5 pl-3 text-right font-semibold text-gray-800">{formatQty(p.qty, p.unit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
