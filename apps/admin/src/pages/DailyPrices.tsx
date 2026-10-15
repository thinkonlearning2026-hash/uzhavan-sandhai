import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { Product } from '../lib/types';
import { useMainStore } from '../lib/useStore';
import { Card, EmptyState, ErrorBanner, Input, PageHeader, Spinner, Button } from '../components/ui';

// Vegetable/fruit prices move every day in a real market, so this page is a
// single flat list of every variant with an editable price box — update as
// many as changed this morning and save them all in one go, instead of
// opening each product's edit modal one at a time. Stock also moves daily
// for the same perishables, so each product also gets a "current quantity"
// box (shown once, on its first pack-size row — stock is shared across all
// of a product's sizes, not counted separately per size).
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
  const [stockEdits, setStockEdits] = useState<Record<string, string>>({}); // keyed by productId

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

  function stockIsChanged(productId: string, currentStock: number): boolean {
    const edited = stockEdits[productId];
    return edited !== undefined && edited !== '' && Number(edited) !== currentStock;
  }

  const changedPriceCount = useMemo(
    () => rows.filter(({ variant }) => priceIsChanged(variant.id, variant.price)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [edits, rows],
  );
  const changedStockCount = useMemo(() => {
    const seen = new Set<string>();
    let count = 0;
    for (const { product } of rows) {
      if (seen.has(product.id)) continue;
      seen.add(product.id);
      const currentStock = Number(product.inventory?.[0]?.stock ?? 0);
      if (stockIsChanged(product.id, currentStock)) count++;
    }
    return count;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockEdits, rows]);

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

  function setStockEdit(productId: string, value: string) {
    setStockEdits((prev) => ({ ...prev, [productId]: value }));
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

    const seenProducts = new Set<string>();
    const stockUpdates = rows
      .map(({ product }) => {
        if (seenProducts.has(product.id)) return null;
        seenProducts.add(product.id);
        const edited = stockEdits[product.id];
        if (edited === undefined || edited === '') return null;
        const stockNum = Number(edited);
        const currentStock = Number(product.inventory?.[0]?.stock ?? 0);
        if (!Number.isFinite(stockNum) || stockNum < 0 || stockNum === currentStock) return null;
        return { productId: product.id, stock: stockNum };
      })
      .filter((u): u is { productId: string; stock: number } => u !== null);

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
            productId: u.productId,
            storeId: store.id,
            stock: u.stock,
            reason: 'ADJUSTMENT',
            note: 'Daily Prices page',
          }),
        ),
      ]);
      const parts = [
        priceUpdates.length > 0 && `${priceUpdates.length} price${priceUpdates.length === 1 ? '' : 's'}`,
        stockUpdates.length > 0 && `${stockUpdates.length} stock quantit${stockUpdates.length === 1 ? 'y' : 'ies'}`,
      ].filter(Boolean);
      setSaveMessage(`Saved ${parts.join(' and ')}.`);
      setEdits({});
      setAutoFilled({});
      setStockEdits({});
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save changes'));
    } finally {
      setSaving(false);
    }
  }

  const changeCount = changedPriceCount + changedStockCount;

  const seenProductsForRender = new Set<string>();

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
                  <th className="px-4 py-3">Current quantity</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ product, variant }) => {
                  const edited = edits[variant.id];
                  const isPriceChanged = priceIsChanged(variant.id, variant.price);
                  const wasAutoFilled = !!autoFilled[variant.id];

                  const isFirstRowForProduct = !seenProductsForRender.has(product.id);
                  seenProductsForRender.add(product.id);
                  const currentStock = Number(product.inventory?.[0]?.stock ?? 0);
                  const stockEdited = stockEdits[product.id] ?? '';
                  const isStockChanged = stockIsChanged(product.id, currentStock);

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
                      <td className="px-4 py-2.5">
                        {isFirstRowForProduct ? (
                          <input
                            type="number"
                            step="0.001"
                            min="0"
                            placeholder={String(currentStock)}
                            value={stockEdited}
                            onChange={(e) => setStockEdit(product.id, e.target.value)}
                            title="Stock is shared across all of this product's pack sizes"
                            className={`w-24 rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 ${
                              isStockChanged
                                ? 'border-brand-400 bg-brand-50 focus:ring-brand-300'
                                : 'border-gray-200 focus:ring-brand-200'
                            }`}
                          />
                        ) : (
                          <span className="text-xs text-gray-300">shared ↑</span>
                        )}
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
