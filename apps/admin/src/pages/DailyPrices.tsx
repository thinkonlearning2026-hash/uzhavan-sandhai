import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { Product } from '../lib/types';
import { useMainStore } from '../lib/useStore';
import { Card, EmptyState, ErrorBanner, Input, PageHeader, Spinner, Button } from '../components/ui';

// Vegetable/fruit prices move every day in a real market, so this page is a
// single flat list of every variant with an editable price box — update as
// many as changed this morning and save them all in one go, instead of
// opening each product's edit modal one at a time. Stock also moves daily
// for the same perishables, so each row also has a stock adjustment box
// right next to the price.
export default function DailyPrices() {
  const { store } = useMainStore();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  // Price edits this page filled in itself (derived from the 1kg price),
  // as opposed to ones the admin typed directly — see setPriceEdit below.
  const [autoFilled, setAutoFilled] = useState<Record<string, boolean>>({});
  const [stockDeltas, setStockDeltas] = useState<Record<string, string>>({});

  async function load() {
    if (!store) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Product[]>('/catalog/products', { params: { storeId: store.id } });
      setProducts(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load products'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id]);

  const rows = useMemo(() => {
    if (!products) return [];
    const q = query.trim().toLowerCase();
    return products
      .flatMap((p) => p.variants.map((v) => ({ product: p, variant: v })))
      .filter(({ product, variant }) =>
        q ? product.name.toLowerCase().includes(q) || variant.label.toLowerCase().includes(q) : true,
      );
  }, [products, query]);

  // Every KG-unit variant of the same product as a 1kg reference variant —
  // used so typing one price can fill in the rest.
  const kgSiblingsByProductId = useMemo(() => {
    const map: Record<string, { variantId: string; unitQty: number }[]> = {};
    for (const { product, variant } of rows) {
      if (variant.unit !== 'KG') continue;
      (map[product.id] ??= []).push({ variantId: variant.id, unitQty: Number(variant.unitQty) });
    }
    return map;
  }, [rows]);

  function priceIsChanged(variantId: string, currentPrice: number): boolean {
    const edited = edits[variantId];
    return edited !== undefined && edited !== '' && Math.round(Number(edited) * 100) !== currentPrice;
  }

  const changedPriceCount = useMemo(
    () =>
      rows.filter(({ variant }) => priceIsChanged(variant.id, variant.price)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [edits, rows],
  );
  const changedStockCount = useMemo(
    () => Object.values(stockDeltas).filter((v) => v !== '' && Number(v) !== 0).length,
    [stockDeltas],
  );

  // Setting a 1kg variant's price also fills in every sibling KG variant of
  // the same product (250g, 500g, 2kg, ...) proportionally, so a daily price
  // update only needs the 1kg rate typed in once. A sibling the admin has
  // directly edited is left alone — see setPriceEdit.
  function setPriceEdit(productId: string, variantId: string, unitQty: number, value: string) {
    const nextEdits = { ...edits, [variantId]: value };
    const nextAutoFilled = { ...autoFilled };
    delete nextAutoFilled[variantId]; // this row was just typed directly

    if (unitQty === 1) {
      const pricePerKg = Number(value);
      if (Number.isFinite(pricePerKg) && pricePerKg >= 0) {
        for (const sib of kgSiblingsByProductId[productId] ?? []) {
          if (sib.variantId === variantId) continue;
          const isManualEdit = edits[sib.variantId] !== undefined && !autoFilled[sib.variantId];
          if (isManualEdit) continue; // admin overrode this size on purpose — leave it
          nextEdits[sib.variantId] = (pricePerKg * sib.unitQty).toFixed(2);
          nextAutoFilled[sib.variantId] = true;
        }
      }
    }

    setEdits(nextEdits);
    setAutoFilled(nextAutoFilled);
  }

  function setStockDelta(variantId: string, value: string) {
    setStockDeltas((prev) => ({ ...prev, [variantId]: value }));
  }

  async function saveAll() {
    if (!store) return;
    const priceUpdates = rows
      .map(({ variant }) => {
        const edited = edits[variant.id];
        if (edited === undefined || edited === '') return null;
        const newPrice = Math.round(Number(edited) * 100);
        if (!Number.isFinite(newPrice) || newPrice < 0 || newPrice === variant.price) return null;
        return { id: variant.id, price: newPrice };
      })
      .filter((u): u is { id: string; price: number } => u !== null);

    const stockUpdates = rows
      .map(({ variant }) => {
        const raw = stockDeltas[variant.id];
        const delta = Number(raw);
        if (raw === undefined || raw === '' || !Number.isFinite(delta) || delta === 0) return null;
        return { variantId: variant.id, delta };
      })
      .filter((u): u is { variantId: string; delta: number } => u !== null);

    if (priceUpdates.length === 0 && stockUpdates.length === 0) return;

    setSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      await Promise.all([
        priceUpdates.length > 0
          ? api.patch('/catalog/variants/bulk-price', { updates: priceUpdates })
          : Promise.resolve(),
        ...stockUpdates.map((u) =>
          api.post('/inventory/adjust', {
            variantId: u.variantId,
            storeId: store.id,
            delta: u.delta,
            reason: 'ADJUSTMENT',
            note: 'Daily Prices page',
          }),
        ),
      ]);
      const parts = [
        priceUpdates.length > 0 && `${priceUpdates.length} price${priceUpdates.length === 1 ? '' : 's'}`,
        stockUpdates.length > 0 && `${stockUpdates.length} stock adjustment${stockUpdates.length === 1 ? '' : 's'}`,
      ].filter(Boolean);
      setSaveMessage(`Saved ${parts.join(' and ')}.`);
      setEdits({});
      setAutoFilled({});
      setStockDeltas({});
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save changes'));
    } finally {
      setSaving(false);
    }
  }

  const changeCount = changedPriceCount + changedStockCount;

  return (
    <div>
      <PageHeader
        title="Daily Prices"
        subtitle="Update today's prices and stock across the catalog in one pass"
        actions={
          <Button onClick={saveAll} disabled={saving || changeCount === 0}>
            {saving ? 'Saving…' : `Save ${changeCount ? `${changeCount} change${changeCount === 1 ? '' : 's'}` : ''}`}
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
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Stock change</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ product, variant }) => {
                  const edited = edits[variant.id];
                  const isPriceChanged = priceIsChanged(variant.id, variant.price);
                  const wasAutoFilled = !!autoFilled[variant.id];
                  const currentStock = variant.inventory?.[0]?.stock;
                  const stockDelta = stockDeltas[variant.id] ?? '';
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
                          onChange={(e) =>
                            setPriceEdit(product.id, variant.id, Number(variant.unitQty), e.target.value)
                          }
                          title={wasAutoFilled ? 'Filled in from the 1kg price — edit to override' : undefined}
                          className={`w-28 rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 ${
                            wasAutoFilled
                              ? 'border-dashed border-brand-300 bg-brand-50/60 text-brand-700 focus:ring-brand-200'
                              : isPriceChanged
                                ? 'border-brand-400 bg-brand-50 focus:ring-brand-300'
                                : 'border-gray-200 focus:ring-brand-200'
                          }`}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-gray-500">
                        {currentStock !== undefined ? Number(currentStock) : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          step="1"
                          placeholder="+/-"
                          value={stockDelta}
                          onChange={(e) => setStockDelta(variant.id, e.target.value)}
                          className={`w-20 rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 ${
                            stockDelta !== '' && Number(stockDelta) !== 0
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
