import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { Product } from '../lib/types';
import { Card, EmptyState, ErrorBanner, Input, PageHeader, Spinner, Button } from '../components/ui';

// Vegetable/fruit prices move every day in a real market, so this page is a
// single flat list of every variant with an editable price box — update as
// many as changed this morning and save them all in one go, instead of
// opening each product's edit modal one at a time.
export default function DailyPrices() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Product[]>('/catalog/products');
      setProducts(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load products'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const rows = useMemo(() => {
    if (!products) return [];
    const q = query.trim().toLowerCase();
    return products
      .flatMap((p) => p.variants.map((v) => ({ product: p, variant: v })))
      .filter(({ product, variant }) =>
        q ? product.name.toLowerCase().includes(q) || variant.label.toLowerCase().includes(q) : true,
      );
  }, [products, query]);

  const changedCount = useMemo(
    () =>
      Object.entries(edits).filter(([id, value]) => {
        const row = rows.find((r) => r.variant.id === id);
        if (!row || value === '') return false;
        return Math.round(Number(value) * 100) !== row.variant.price;
      }).length,
    [edits, rows],
  );

  function setEdit(variantId: string, value: string) {
    setEdits((prev) => ({ ...prev, [variantId]: value }));
  }

  async function saveAll() {
    const updates = rows
      .map(({ variant }) => {
        const edited = edits[variant.id];
        if (edited === undefined || edited === '') return null;
        const newPrice = Math.round(Number(edited) * 100);
        if (!Number.isFinite(newPrice) || newPrice < 0 || newPrice === variant.price) return null;
        return { id: variant.id, price: newPrice };
      })
      .filter((u): u is { id: string; price: number } => u !== null);

    if (updates.length === 0) return;

    setSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      await api.patch('/catalog/variants/bulk-price', { updates });
      setSaveMessage(`Saved ${updates.length} new price${updates.length === 1 ? '' : 's'}.`);
      setEdits({});
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save prices'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Daily Prices"
        subtitle="Update today's prices across the catalog in one pass"
        actions={
          <Button onClick={saveAll} disabled={saving || changedCount === 0}>
            {saving ? 'Saving…' : `Save ${changedCount ? `${changedCount} change${changedCount === 1 ? '' : 's'}` : 'prices'}`}
          </Button>
        }
      />

      <div className="mb-4 max-w-sm">
        <Input
          placeholder="Search products…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}
      {saveMessage && !error && (
        <div className="mb-4 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-700">
          {saveMessage}
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState message="No products found." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Variant</th>
                  <th className="px-4 py-3">Current price</th>
                  <th className="px-4 py-3">New price (₹)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ product, variant }) => {
                  const edited = edits[variant.id];
                  const isChanged =
                    edited !== undefined && edited !== '' && Math.round(Number(edited) * 100) !== variant.price;
                  return (
                    <tr key={variant.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                      <td className="px-4 py-2.5 font-medium text-gray-800">{product.name}</td>
                      <td className="px-4 py-2.5 text-gray-500">{variant.label}</td>
                      <td className="px-4 py-2.5 text-gray-500">₹{(variant.price / 100).toFixed(2)}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder={(variant.price / 100).toFixed(2)}
                          value={edited ?? ''}
                          onChange={(e) => setEdit(variant.id, e.target.value)}
                          className={`w-28 rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 ${
                            isChanged
                              ? 'border-brand-400 bg-brand-50 focus:ring-brand-300'
                              : 'border-gray-200 focus:ring-brand-200'
                          }`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
