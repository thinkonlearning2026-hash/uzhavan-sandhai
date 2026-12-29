import React, { useState } from 'react';
import { api } from '../../lib/api';
import { Unit } from '../../lib/types';
import { Badge, ErrorBanner, Input } from '../../components/ui';
import { formatPaise } from '../../lib/format';
import { DataTable, downloadCsv, formatQty, Range, rupees, unitLabel, useSalesData, useSave } from './shared';

export interface StockRow {
  productId: string;
  name: string;
  unit: Unit;
  purchased: number;
  sold: number;
  wasted: number;
  stock: number;
  costRate: number | null;
  value: number | null;
  reorderLevel: number;
  reorder: boolean;
}

export function Stock({ range }: { range: Range }) {
  const { data, error, reload } = useSalesData<StockRow[]>('/sales/stock', range);
  const [query, setQuery] = useState('');
  const [reorderOnly, setReorderOnly] = useState(false);
  const form = useSave();

  const q = query.trim().toLowerCase();
  const rows = data && data.filter((r) => (!reorderOnly || r.reorder) && r.name.toLowerCase().includes(q));

  async function saveLevel(row: StockRow, input: HTMLInputElement) {
    const level = Number(input.value);
    if (input.value === '' || !(level >= 0)) {
      input.value = String(row.reorderLevel);
      return;
    }
    if (level === row.reorderLevel) return;
    const ok = await form.save(() =>
      api.patch('/inventory/low-stock', { storeId: range.storeId, productId: row.productId, lowStockAt: level }),
    );
    if (ok) reload();
    else input.value = String(row.reorderLevel);
  }

  return (
    <div>
      <p className="mb-3 text-sm text-gray-500">
        Purchased, sold and wasted cover the dates above. In stock is what is on the shelf now. Click a reorder level to
        change it.
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="w-full max-w-xs">
          <Input aria-label="Search items" placeholder="Search items" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
          <input type="checkbox" checked={reorderOnly} onChange={(e) => setReorderOnly(e.target.checked)} />
          Reorder only
        </label>
      </div>
      {form.error && (
        <div className="mb-4">
          <ErrorBanner message={form.error} />
        </div>
      )}
      <DataTable
        title="Stock summary"
        rows={rows}
        rowKey={(r) => r.productId}
        error={error}
        empty="No items match."
        columns={[
          { label: 'Item', render: (r) => <span className="font-medium text-gray-800">{r.name}</span> },
          { label: 'Purchased', right: true, render: (r) => formatQty(r.purchased, r.unit) },
          { label: 'Sold', right: true, render: (r) => formatQty(r.sold, r.unit) },
          { label: 'Wasted', right: true, render: (r) => formatQty(r.wasted, r.unit) },
          { label: 'In stock', right: true, render: (r) => <span className="font-medium text-gray-900">{formatQty(r.stock, r.unit)}</span> },
          { label: 'Cost / unit', right: true, render: (r) => (r.costRate === null ? '–' : formatPaise(r.costRate, true)) },
          { label: 'Stock value', right: true, render: (r) => (r.value === null ? '–' : formatPaise(r.value, true)) },
          {
            label: 'Reorder level',
            right: true,
            render: (r) => (
              <input
                key={r.reorderLevel}
                type="number"
                min="0"
                step="any"
                aria-label={`Reorder level for ${r.name}`}
                defaultValue={r.reorderLevel}
                onBlur={(e) => saveLevel(r, e.currentTarget)}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-right text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            ),
          },
          { label: 'Status', render: (r) => <Badge tone={r.reorder ? 'LOW' : 'OK'}>{r.reorder ? 'Reorder' : 'OK'}</Badge> },
        ]}
        onExport={() =>
          downloadCsv(
            `stock-summary-${range.from}_to_${range.to}.csv`,
            ['Item', 'Unit', 'Purchased', 'Sold', 'Wasted', 'In stock', 'Cost / unit', 'Stock value', 'Reorder level', 'Status'],
            (rows ?? []).map((r) => [
              r.name, unitLabel(r.unit), r.purchased, r.sold, r.wasted, r.stock, rupees(r.costRate), rupees(r.value),
              r.reorderLevel, r.reorder ? 'REORDER' : 'OK',
            ]),
          )
        }
        footer={rows && `Stock value ${formatPaise(rows.reduce((s, r) => s + (r.value ?? 0), 0), true)}`}
      />
    </div>
  );
}
