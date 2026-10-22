import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { Product } from '../lib/types';
import { useMainStore } from '../lib/useStore';
import { Card, EmptyState, ErrorBanner, Input, PageHeader, Spinner, Button } from '../components/ui';

// Vegetable/fruit prices move every day in a real market, so this page is a
// single flat list of every variant with editable price/MRP boxes — update
// as many as changed this morning and save them all in one go, instead of
// opening each product's edit modal one at a time (Products no longer
// edits price/MRP at all — this page is the one place for that now).
// Stock also moves daily for the same perishables, so each product also
// gets a "current quantity" box — shown once, spanning all of its pack-size
// rows, since stock is shared across them rather than counted per size.
export default function DailyPrices() {
  const { store } = useMainStore();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [mrpEdits, setMrpEdits] = useState<Record<string, string>>({});
  // Edits this page filled in itself (derived from the 1kg row), as opposed
  // to ones the admin typed directly — see setPriceEdit/setMrpEdit below.
  const [priceAutoFilled, setPriceAutoFilled] = useState<Record<string, boolean>>({});
  const [mrpAutoFilled, setMrpAutoFilled] = useState<Record<string, boolean>>({});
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

  // Flat list of every variant, grouped: isFirstOfProduct/groupSize let the
  // table merge the Product and Quantity columns into one cell spanning a
  // product's pack-size rows via rowSpan, instead of repeating them.
  const rows = useMemo(() => {
    if (!products) return [];
    const q = query.trim().toLowerCase();
    const flat = products
      .flatMap((p) => p.variants.map((v) => ({ product: p, variant: v })))
      .filter(({ product, variant }) =>
        q ? product.name.toLowerCase().includes(q) || variant.label.toLowerCase().includes(q) : true,
      );
    const counts = new Map<string, number>();
    for (const r of flat) counts.set(r.product.id, (counts.get(r.product.id) ?? 0) + 1);
    const seen = new Set<string>();
    return flat.map((r) => {
      const isFirstOfProduct = !seen.has(r.product.id);
      seen.add(r.product.id);
      return { ...r, isFirstOfProduct, groupSize: counts.get(r.product.id)! };
    });
  }, [products, query]);

  // Every KG-unit variant of the same product as a 1kg reference variant —
  // used so typing one price/MRP can fill in the rest.
  const kgSiblingsByProductId = useMemo(() => {
    const map: Record<string, { variantId: string; unitQty: number }[]> = {};
    for (const { product, variant } of rows) {
      if (variant.unit !== 'KG') continue;
      (map[product.id] ??= []).push({ variantId: variant.id, unitQty: Number(variant.unitQty) });
    }
    return map;
  }, [rows]);

  function amountIsChanged(edits: Record<string, string>, variantId: string, currentPaise: number): boolean {
    const edited = edits[variantId];
    return edited !== undefined && edited !== '' && Math.round(Number(edited) * 100) !== currentPaise;
  }

  function stockIsChanged(productId: string, currentStock: number): boolean {
    const edited = stockEdits[productId];
    return edited !== undefined && edited !== '' && Number(edited) !== currentStock;
  }

  const changedPriceCount = useMemo(
    () => rows.filter(({ variant }) => amountIsChanged(priceEdits, variant.id, variant.price)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [priceEdits, rows],
  );
  const changedMrpCount = useMemo(
    () => rows.filter(({ variant }) => amountIsChanged(mrpEdits, variant.id, variant.mrp)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mrpEdits, rows],
  );
  const changedStockCount = useMemo(() => {
    let count = 0;
    for (const { product, isFirstOfProduct } of rows) {
      if (!isFirstOfProduct) continue;
      const currentStock = Number(product.inventory?.[0]?.stock ?? 0);
      if (stockIsChanged(product.id, currentStock)) count++;
    }
    return count;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockEdits, rows]);

  // Shared logic behind both setPriceEdit and setMrpEdit: typing a 1kg
  // row's value also fills in every sibling KG variant of the same product
  // (250g, 500g, 2kg, ...) proportionally, so a daily update only needs the
  // 1kg rate typed once. A sibling the admin has directly edited is left
  // alone, not overwritten by a later 1kg edit.
  function setAmountEdit(
    edits: Record<string, string>,
    setEdits: (v: Record<string, string>) => void,
    autoFilled: Record<string, boolean>,
    setAutoFilled: (v: Record<string, boolean>) => void,
    productId: string,
    variantId: string,
    unitQty: number,
    value: string,
  ) {
    const nextEdits = { ...edits, [variantId]: value };
    const nextAutoFilled = { ...autoFilled };
    delete nextAutoFilled[variantId]; // this row was just typed directly

    if (unitQty === 1) {
      const perKg = Number(value);
      if (Number.isFinite(perKg) && perKg >= 0) {
        for (const sib of kgSiblingsByProductId[productId] ?? []) {
          if (sib.variantId === variantId) continue;
          const isManualEdit = edits[sib.variantId] !== undefined && !autoFilled[sib.variantId];
          if (isManualEdit) continue; // admin overrode this size on purpose — leave it
          nextEdits[sib.variantId] = (perKg * sib.unitQty).toFixed(2);
          nextAutoFilled[sib.variantId] = true;
        }
      }
    }

    setEdits(nextEdits);
    setAutoFilled(nextAutoFilled);
  }

  function setPriceEdit(productId: string, variantId: string, unitQty: number, value: string) {
    setAmountEdit(priceEdits, setPriceEdits, priceAutoFilled, setPriceAutoFilled, productId, variantId, unitQty, value);
  }
  function setMrpEdit(productId: string, variantId: string, unitQty: number, value: string) {
    setAmountEdit(mrpEdits, setMrpEdits, mrpAutoFilled, setMrpAutoFilled, productId, variantId, unitQty, value);
  }

  function setStockEdit(productId: string, value: string) {
    setStockEdits((prev) => ({ ...prev, [productId]: value }));
  }

  async function saveAll() {
    if (!store) return;

    const priceOrMrpUpdates = rows
      .map(({ variant }) => {
        const priceChanged = amountIsChanged(priceEdits, variant.id, variant.price);
        const mrpChanged = amountIsChanged(mrpEdits, variant.id, variant.mrp);
        if (!priceChanged && !mrpChanged) return null;
        const price = priceChanged ? Math.round(Number(priceEdits[variant.id]) * 100) : variant.price;
        const mrp = mrpChanged ? Math.round(Number(mrpEdits[variant.id]) * 100) : variant.mrp;
        return { id: variant.id, price, mrp };
      })
      .filter((u): u is { id: string; price: number; mrp: number } => u !== null);

    const stockUpdates = rows
      .filter((r) => r.isFirstOfProduct)
      .map(({ product }) => {
        const edited = stockEdits[product.id];
        if (edited === undefined || edited === '') return null;
        const stockNum = Number(edited);
        const currentStock = Number(product.inventory?.[0]?.stock ?? 0);
        if (!Number.isFinite(stockNum) || stockNum < 0 || stockNum === currentStock) return null;
        return { productId: product.id, stock: stockNum };
      })
      .filter((u): u is { productId: string; stock: number } => u !== null);

    if (priceOrMrpUpdates.length === 0 && stockUpdates.length === 0) return;

    setSaving(true);
    setSaveMessage(null);
    setError(null);
    try {
      await Promise.all([
        priceOrMrpUpdates.length > 0
          ? api.patch('/catalog/variants/bulk-price', { updates: priceOrMrpUpdates })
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
        priceOrMrpUpdates.length > 0 &&
          `${priceOrMrpUpdates.length} price/MRP change${priceOrMrpUpdates.length === 1 ? '' : 's'}`,
        stockUpdates.length > 0 && `${stockUpdates.length} stock quantit${stockUpdates.length === 1 ? 'y' : 'ies'}`,
      ].filter(Boolean);
      setSaveMessage(`Saved ${parts.join(' and ')}.`);
      setPriceEdits({});
      setMrpEdits({});
      setPriceAutoFilled({});
      setMrpAutoFilled({});
      setStockEdits({});
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save changes'));
    } finally {
      setSaving(false);
    }
  }

  const changeCount = changedPriceCount + changedMrpCount + changedStockCount;

  return (
    <div>
      <PageHeader
        title="Daily Prices"
        subtitle="Update today's prices, MRP, and stock across the catalog in one pass"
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
                  <th className="px-4 py-3">Current MRP</th>
                  <th className="px-4 py-3">New MRP (₹)</th>
                  <th className="px-4 py-3">Current price</th>
                  <th className="px-4 py-3">New price (₹)</th>
                  <th className="px-4 py-3">Current quantity</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ product, variant, isFirstOfProduct, groupSize }) => {
                  const editedPrice = priceEdits[variant.id];
                  const isPriceChanged = amountIsChanged(priceEdits, variant.id, variant.price);
                  const priceWasAutoFilled = !!priceAutoFilled[variant.id];

                  const editedMrp = mrpEdits[variant.id];
                  const isMrpChanged = amountIsChanged(mrpEdits, variant.id, variant.mrp);
                  const mrpWasAutoFilled = !!mrpAutoFilled[variant.id];

                  const currentStock = Number(product.inventory?.[0]?.stock ?? 0);
                  const stockEdited = stockEdits[product.id] ?? '';
                  const isStockChanged = stockIsChanged(product.id, currentStock);

                  return (
                    <tr key={variant.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                      {isFirstOfProduct && (
                        <td className="px-4 py-2.5 font-medium text-gray-800 align-top" rowSpan={groupSize}>
                          {product.name}
                        </td>
                      )}
                      <td className="px-4 py-2.5 text-gray-500">{variant.label}</td>
                      <td className="px-4 py-2.5 text-gray-500">₹{(variant.mrp / 100).toFixed(2)}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder={(variant.mrp / 100).toFixed(2)}
                          value={editedMrp ?? ''}
                          onChange={(e) =>
                            setMrpEdit(product.id, variant.id, Number(variant.unitQty), e.target.value)
                          }
                          title={mrpWasAutoFilled ? 'Filled in from the 1kg MRP — edit to override' : undefined}
                          className={`w-24 rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 ${
                            mrpWasAutoFilled
                              ? 'border-dashed border-brand-300 bg-brand-50/60 text-brand-700 focus:ring-brand-200'
                              : isMrpChanged
                                ? 'border-brand-400 bg-brand-50 focus:ring-brand-300'
                                : 'border-gray-200 focus:ring-brand-200'
                          }`}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-gray-500">₹{(variant.price / 100).toFixed(2)}</td>
                      <td className="px-4 py-2.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder={(variant.price / 100).toFixed(2)}
                          value={editedPrice ?? ''}
                          onChange={(e) =>
                            setPriceEdit(product.id, variant.id, Number(variant.unitQty), e.target.value)
                          }
                          title={priceWasAutoFilled ? 'Filled in from the 1kg price — edit to override' : undefined}
                          className={`w-24 rounded-lg border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 ${
                            priceWasAutoFilled
                              ? 'border-dashed border-brand-300 bg-brand-50/60 text-brand-700 focus:ring-brand-200'
                              : isPriceChanged
                                ? 'border-brand-400 bg-brand-50 focus:ring-brand-300'
                                : 'border-gray-200 focus:ring-brand-200'
                          }`}
                        />
                      </td>
                      {isFirstOfProduct && (
                        <td className="px-4 py-2.5 align-top" rowSpan={groupSize}>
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
                        </td>
                      )}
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
