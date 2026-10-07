import React, { useEffect, useState } from 'react';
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

const REASONS = ['PURCHASE', 'ADJUSTMENT', 'WASTAGE', 'RETURN'] as const;

function AdjustDialog({
  row,
  onClose,
  onSaved,
}: {
  row: StoreInventoryRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [delta, setDelta] = useState('0');
  const [reason, setReason] = useState<(typeof REASONS)[number]>('PURCHASE');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const deltaNum = Number(delta);
    if (!deltaNum) {
      setError('Enter a non-zero quantity (positive to add, negative to remove)');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post('/inventory/adjust', {
        variantId: row.variantId,
        storeId: row.storeId,
        delta: deltaNum,
        reason,
        note: note || undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to adjust stock'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <ErrorBanner message={error} />}
      <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
        <div className="font-medium text-gray-800">
          {row.variant.product.name} ({row.variant.label})
        </div>
        <div>Current stock: {formatNumber(Number(row.stock))}</div>
      </div>
      <Input
        label="Quantity change (negative to remove stock)"
        type="number"
        step="0.001"
        value={delta}
        onChange={(e) => setDelta(e.target.value)}
      />
      <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value as any)}>
        {REASONS.map((r) => (
          <option key={r} value={r}>{r}</option>
        ))}
      </Select>
      <Input label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} disabled={saving}>
          {saving ? 'Saving…' : 'Adjust stock'}
        </Button>
      </div>
    </div>
  );
}

export default function Inventory() {
  const { store } = useMainStore();
  const [rows, setRows] = useState<StoreInventoryRow[] | null>(null);
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adjustRow, setAdjustRow] = useState<StoreInventoryRow | null>(null);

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

  return (
    <div>
      <PageHeader
        title="Inventory"
        subtitle={store ? `Stock levels at ${store.name}` : undefined}
      />

      <div className="mb-4 flex items-center gap-2">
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
        ) : !rows || rows.length === 0 ? (
          <EmptyState message={lowOnly ? 'No low-stock items.' : 'No inventory rows yet.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Variant</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3 text-right">Reserved</th>
                  <th className="px-4 py-3 text-right">Low-stock at</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isLow = Number(row.stock) <= Number(row.lowStockAt);
                  return (
                    <tr key={row.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                      <td className="px-4 py-3 font-medium text-gray-800">{row.variant.product.name}</td>
                      <td className="px-4 py-3 text-gray-500">{row.variant.label}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{formatNumber(Number(row.stock))}</td>
                      <td className="px-4 py-3 text-right text-gray-500">{formatNumber(Number(row.reserved))}</td>
                      <td className="px-4 py-3 text-right text-gray-500">{formatNumber(Number(row.lowStockAt))}</td>
                      <td className="px-4 py-3">
                        <Badge tone={isLow ? 'LOW' : 'OK'}>{isLow ? 'Low' : 'OK'}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="secondary"
                          className="px-3 py-1.5 text-xs"
                          onClick={() => setAdjustRow(row)}
                        >
                          Adjust stock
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

      <Modal open={!!adjustRow} onClose={() => setAdjustRow(null)} title="Adjust Stock">
        {adjustRow && (
          <AdjustDialog row={adjustRow} onClose={() => setAdjustRow(null)} onSaved={load} />
        )}
      </Modal>
    </div>
  );
}
