import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, apiErrorMessage } from '../lib/api';
import { Product } from '../lib/types';
import { useMainStore } from '../lib/useStore';
import { Button, ErrorBanner, PageHeader, Spinner } from '../components/ui';
import { DailySales, Overview } from './sales/Overview';
import { Purchases } from './sales/Purchases';
import { Wastage } from './sales/Wastage';
import { Expenses } from './sales/Expenses';
import { Stock } from './sales/Stock';
import { toInputDate } from './sales/shared';

// The shop's daily workbook as a screen: purchases, wastage and expenses are
// typed in, sales come from the bills, and profit and stock follow.
const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'sales', label: 'Daily sales' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'wastage', label: 'Wastage' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'stock', label: 'Stock' },
] as const;

const PRESETS = [
  { label: 'Today', days: 1 },
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
];

function daysBack(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toInputDate(d);
}

export default function SalesManagement() {
  const { store, error: storeError } = useMainStore();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview';
  const today = toInputDate(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Product[]>('/catalog/products')
      .then((res) => setProducts(res.data))
      .catch((err) => setError(apiErrorMessage(err, 'Failed to load the item list')));
  }, []);

  if (storeError) return <ErrorBanner message={storeError} />;
  if (!store)
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );

  const range = { storeId: store.id, from, to };
  const dateClass =
    'rounded-lg border border-gray-300 px-2 py-1.5 text-xs focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500';

  return (
    <div>
      <PageHeader
        title="Sales Management"
        subtitle="Purchases, sales, wastage, expenses and profit"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((p) => {
              const start = daysBack(p.days - 1);
              return (
                <Button
                  key={p.label}
                  variant={from === start && to === today ? 'primary' : 'secondary'}
                  className="px-3 py-1.5 text-xs"
                  onClick={() => {
                    setFrom(start);
                    setTo(today);
                  }}
                >
                  {p.label}
                </Button>
              );
            })}
            <input
              type="date"
              aria-label="From date"
              value={from}
              max={to}
              onChange={(e) => e.target.value && e.target.value <= to && setFrom(e.target.value)}
              className={dateClass}
            />
            <span className="text-xs text-gray-500">to</span>
            <input
              type="date"
              aria-label="To date"
              value={to}
              min={from}
              max={today}
              onChange={(e) => e.target.value && e.target.value >= from && setTo(e.target.value)}
              className={dateClass}
            />
          </div>
        }
      />

      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-gray-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setParams({ tab: t.id })}
            aria-current={tab === t.id ? 'page' : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${
              tab === t.id
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      {tab === 'overview' && <Overview range={range} />}
      {tab === 'sales' && <DailySales range={range} />}
      {tab === 'purchases' && <Purchases range={range} products={products} />}
      {tab === 'wastage' && <Wastage range={range} products={products} />}
      {tab === 'expenses' && <Expenses range={range} />}
      {tab === 'stock' && <Stock range={range} />}
    </div>
  );
}
