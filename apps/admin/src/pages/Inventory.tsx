import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { useMainStore } from '../lib/useStore';
import { StoreInventoryRow } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from '../components/ui';
import { formatNumber } from '../lib/format';

// Purchases and wastage are entered in Sales Management instead, which moves
// the stock and also records the cost that profit is worked out from.
const REASONS = ['ADJUSTMENT', 'RETURN'] as const;

// A product's pack sizes are all in the same unit (enforced when a variant
// is created), so any one of them tells us what the shared stock number
// below is actually counted in.
function baseUnitLabel(row: StoreInventoryRow): string {
  const unit = row.product.variants[0]?.unit;
  switch (unit) {
    case 'KG':
      return 'kg';
    case 'GRAM':
      return 'g';
    case 'PIECE':
      return 'pieces';
    case 'BUNCH':
      return 'bunches';
    case 'LITRE':
      return 'litres';
    case 'PACK':
      return 'packs';
    default:
      return '';
  }
}

function SetStockDialog({
  row,
  onClose,
  onSaved,
}: {
  row: StoreInventoryRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [stock, setStock] = useState(String(Number(row.stock)));
  const [reason, setReason] = useState<(typeof REASONS)[number]>('ADJUSTMENT');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const stockNum = Number(stock);
    if (!Number.isFinite(stockNum) || stockNum < 0) {
      setError('Enter a valid quantity (0 or more)');
      return;
    }
    if (stockNum === Number(row.stock)) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post('/inventory/adjust', {
        productId: row.productId,
        storeId: row.storeId,
        stock: stockNum,
        reason,
        note: note || undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to update stock'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <ErrorBanner message={error} />}
      <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
        <div className="font-medium text-gray-800">{row.product.name}</div>
        <div>
          Current stock: {formatNumber(Number(row.stock))} {baseUnitLabel(row)}
        </div>
      </div>
      <Input
        label={`Current quantity (${baseUnitLabel(row)})`}
        type="number"
        step="0.001"
        min="0"
        value={stock}
        onChange={(e) => setStock(e.target.value)}
      />
      <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value as any)}>
        {REASONS.map((r) => (
          <option key={r} value={r}>{r}</option>
        ))}
      </Select>
      <p className="text-xs text-gray-500">
        Bought new stock or threw some away? Enter it in Sales Management, so it counts towards profit.
      </p>
      <Input label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} disabled={saving}>
          {saving ? 'Saving…' : 'Save quantity'}
        </Button>
      </div>
    </div>
  );
}

export default function Inventory() {
  const { store } = useMainStore();
  const [rows, setRows] = useState<StoreInventoryRow[] | null>(null);
  const [lowOnly, setLowOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editRow, setEditRow] = useState<StoreInventoryRow | null>(null);

  async function load() {
    if (!store) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<StoreInventoryRow[]>('/inventory', {
        params: { storeId: store.id, ...(lowOnly ? { lowOnly: 'true' } : {}) },
      });
      setRows(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load inventory'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id, lowOnly]);

  const filteredRows = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    return q ? rows.filter((r) => r.product.name.toLowerCase().includes(q)) : rows;
  }, [rows, query]);

  return (
    <div>
      <PageHeader
        title="Inventory"
        subtitle={store ? `Stock levels at ${store.name}` : undefined}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="max-w-xs flex-1">
          <Input
            placeholder="Search products…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          Low stock only
        </label>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : filteredRows.length === 0 ? (
          <EmptyState
            message={
              query
                ? 'No products match your search.'
                : lowOnly
                  ? 'No low-stock items.'
                  : 'No inventory rows yet.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3 text-right">Reserved</th>
                  <th className="px-4 py-3 text-right">Low-stock at</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const isLow = Number(row.stock) <= Number(row.lowStockAt);
                  const unit = baseUnitLabel(row);
                  return (
                    <tr key={row.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                      <td className="px-4 py-3 font-medium text-gray-800">{row.product.name}</td>
                      <td className="px-4 py-3 text-right text-gray-700">
                        {formatNumber(Number(row.stock))} {unit}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-500">
                        {formatNumber(Number(row.reserved))} {unit}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-500">
                        {formatNumber(Number(row.lowStockAt))} {unit}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={isLow ? 'LOW' : 'OK'}>{isLow ? 'Low' : 'OK'}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="secondary"
                          className="px-3 py-1.5 text-xs"
                          onClick={() => setEditRow(row)}
                        >
                          Update quantity
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={!!editRow} onClose={() => setEditRow(null)} title="Update Stock">
        {editRow && (
          <SetStockDialog row={editRow} onClose={() => setEditRow(null)} onSaved={load} />
        )}
      </Modal>
    </div>
  );
}
