import React, { useState } from 'react';
import { api } from '../../lib/api';
import { Product, Unit } from '../../lib/types';
import { Button, Card, ErrorBanner, Input, Select } from '../../components/ui';
import { formatDateOnly, formatPaise } from '../../lib/format';
import { DataTable, DeleteButton, downloadCsv, formatQty, Range, rupees, toInputDate, unitLabel, useSalesData, useSave } from './shared';

interface WastageRow {
  id: string;
  date: string;
  name: string;
  unit: Unit;
  qty: number;
  unitCost: number | null;
  cost: number | null;
  reason: string;
  notes: string | null;
}

const REASONS = ['Spoiled', 'Damaged', 'Unsold', 'Discarded', 'Other'];

export function Wastage({ range, products }: { range: Range; products: Product[] }) {
  const { data, error, reload } = useSalesData<WastageRow[]>('/sales/wastage', range);
  const today = toInputDate(new Date());
  const [date, setDate] = useState(today);
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState(REASONS[0]);
  const [notes, setNotes] = useState('');
  const form = useSave();
  const unit = products.find((p) => p.id === productId)?.variants[0]?.unit;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await form.save(() =>
      api.post('/sales/wastage', {
        storeId: range.storeId,
        date,
        productId,
        qty: Math.round(Number(qty) * 1000) / 1000,
        reason,
        notes: notes || undefined,
      }),
    );
    if (!ok) return;
    setProductId('');
    setQty('');
    setNotes('');
    reload();
  }

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <h2 className="text-base font-semibold text-gray-800">Add wastage</h2>
        <p className="mb-4 mt-1 text-sm text-gray-500">Saving takes the quantity off stock.</p>
        <form onSubmit={submit} className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input label="Date" type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} />
          <Select label="Item" required value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Choose an item</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Input
            label={`Quantity${unit ? ` (${unitLabel(unit)})` : ''}`}
            type="number"
            required
            min="0.001"
            step="0.001"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            {REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
          <Input label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Button type="submit" disabled={form.saving}>
            {form.saving ? 'Saving…' : 'Save wastage'}
          </Button>
        </form>
        {form.error && (
          <div className="mt-3">
            <ErrorBanner message={form.error} />
          </div>
        )}
      </Card>

      <DataTable
        title="Wastage"
        rows={data}
        rowKey={(r) => r.id}
        error={error}
        empty="No wastage in these dates."
        columns={[
          { label: 'Date', render: (r) => formatDateOnly(r.date) },
          { label: 'Item', render: (r) => <span className="font-medium text-gray-800">{r.name}</span> },
          { label: 'Quantity', right: true, render: (r) => formatQty(r.qty, r.unit) },
          { label: 'Cost / unit', right: true, render: (r) => (r.unitCost === null ? 'No purchase cost' : formatPaise(r.unitCost, true)) },
          { label: 'Wastage cost', right: true, render: (r) => (r.cost === null ? '–' : formatPaise(r.cost, true)) },
          { label: 'Reason', render: (r) => r.reason },
          { label: 'Notes', render: (r) => r.notes ?? '–' },
          {
            label: '',
            right: true,
            render: (r) => <DeleteButton what={`the ${r.name} wastage`} path={`/sales/wastage/${r.id}`} onDone={reload} />,
          },
        ]}
        onExport={() =>
          downloadCsv(
            `wastage-${range.from}_to_${range.to}.csv`,
            ['Date', 'Item', 'Unit', 'Qty', 'Cost / unit', 'Wastage cost', 'Reason', 'Notes'],
            (data ?? []).map((r) => [
              r.date, r.name, unitLabel(r.unit), r.qty, rupees(r.unitCost), rupees(r.cost), r.reason, r.notes,
            ]),
          )
        }
        footer={data && `Total ${formatPaise(data.reduce((s, r) => s + (r.cost ?? 0), 0), true)}`}
      />
    </div>
  );
}
