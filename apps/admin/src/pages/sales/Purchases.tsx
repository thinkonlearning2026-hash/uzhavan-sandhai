import React, { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../../lib/api';
import { Product, Unit } from '../../lib/types';
import { Button, Card, ErrorBanner, Input } from '../../components/ui';
import { formatDateOnly, formatPaise } from '../../lib/format';
import { DataTable, DeleteButton, downloadCsv, formatQty, Range, rupees, toInputDate, unitLabel, useSalesData, useSave } from './shared';

interface PurchaseRow {
  id: string;
  date: string;
  name: string;
  unit: Unit;
  qty: number;
  unitCost: number;
  total: number;
  supplier: string | null;
  billRef: string | null;
}

interface Line {
  key: number;
  productId: string;
  qty: string;
  cost: string; // per unit, rupees
  total: string; // rupees
  sell: string; // per unit, rupees; blank = leave the price alone
}

let nextKey = 0;
const blankLine = (): Line => ({ key: nextKey++, productId: '', qty: '', cost: '', total: '', sell: '' });
const isBlank = (l: Line) => !l.productId && !l.qty && !l.cost && !l.total && !l.sell;
const money = (n: number) => String(Math.round(n * 100) / 100);

export function Purchases({ range, products }: { range: Range; products: Product[] }) {
  const { data, error, reload } = useSalesData<{ suppliers: string[]; rows: PurchaseRow[] }>('/sales/purchases', range);
  const today = toInputDate(new Date());
  const [date, setDate] = useState(today);
  const [supplier, setSupplier] = useState('');
  const [billRef, setBillRef] = useState('');
  const [lines, setLines] = useState<Line[]>(() => [blankLine(), blankLine(), blankLine()]);
  const [saved, setSaved] = useState<string | null>(null);
  const form = useSave();
  const productById = new Map(products.map((p) => [p.id, p]));

  // Suppliers quote either a rate per kg or a price for the whole lot, so
  // typing one works out the other.
  function edit(key: number, patch: Partial<Line>) {
    setSaved(null);
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const next = { ...l, ...patch };
        const qty = Number(next.qty);
        if (qty > 0) {
          if (patch.total !== undefined) next.cost = next.total === '' ? '' : money(Number(next.total) / qty);
          else if ((patch.cost !== undefined || patch.qty !== undefined) && next.cost !== '')
            next.total = money(Number(next.cost) * qty);
          else if (patch.qty !== undefined && next.total !== '') next.cost = money(Number(next.total) / qty);
        }
        if (patch.cost === '') next.total = '';
        return next;
      }),
    );
  }

  const filled = lines.filter((l) => !isBlank(l));
  const formTotal = filled.reduce((sum, l) => sum + (Number(l.total) || 0), 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (filled.length === 0) return form.setError('Add at least one item.');
    for (const l of filled) {
      const name = productById.get(l.productId)?.name;
      if (!name) return form.setError('Choose an item on every filled row.');
      if (!(Number(l.qty) > 0)) return form.setError(`Enter the quantity of ${name}.`);
      if (l.total === '' || !(Number(l.total) >= 0)) return form.setError(`Enter what ${name} cost.`);
      if (l.sell !== '' && !(Number(l.sell) > 0)) return form.setError(`Check the selling rate of ${name}.`);
    }
    const ok = await form.save(() =>
      api.post('/sales/purchases', {
        storeId: range.storeId,
        date,
        supplier: supplier || undefined,
        billRef: billRef || undefined,
        lines: filled.map((l) => ({
          productId: l.productId,
          qty: Math.round(Number(l.qty) * 1000) / 1000,
          total: Math.round(Number(l.total) * 100),
          ...(l.sell !== '' && { sellPrice: Math.round(Number(l.sell) * 100) }),
        })),
      }),
    );
    if (!ok) return;
    setLines([blankLine(), blankLine(), blankLine()]);
    setBillRef('');
    setSaved(
      `Saved ${filled.length} ${filled.length === 1 ? 'item' : 'items'} for ${formatDateOnly(date)} and added them to stock.`,
    );
    reload();
  }

  const cell =
    'w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500';

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <h2 className="text-base font-semibold text-gray-800">Add purchases</h2>
        <p className="mb-4 mt-1 text-sm text-gray-500">
          Saving adds the quantity to stock. Fill in a selling rate only if today's price changes.
        </p>
        <form onSubmit={submit}>
          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input label="Date" type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} />
            <Input label="Supplier" list="sales-suppliers" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
            <datalist id="sales-suppliers">
              {(data?.suppliers ?? []).map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <Input label="Bill / ref (optional)" value={billRef} onChange={(e) => setBillRef(e.target.value)} />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="text-xs uppercase text-gray-500">
                  <th className="pb-2 pr-2">Item</th>
                  <th className="w-32 pb-2 pr-2">Quantity</th>
                  <th className="w-32 pb-2 pr-2">Cost / unit (₹)</th>
                  <th className="w-32 pb-2 pr-2">Total (₹)</th>
                  <th className="w-36 pb-2 pr-2">New selling rate (₹)</th>
                  <th className="w-8 pb-2" />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => {
                  const unit = productById.get(l.productId)?.variants[0]?.unit;
                  const field = (key: 'qty' | 'cost' | 'total' | 'sell', label: string) => (
                    <input
                      type="number"
                      min="0"
                      step="any"
                      aria-label={`${label}, row ${i + 1}`}
                      value={l[key]}
                      onChange={(e) => edit(l.key, { [key]: e.target.value })}
                      className={cell}
                    />
                  );
                  return (
                    <tr key={l.key}>
                      <td className="pb-2 pr-2">
                        <select
                          aria-label={`Item, row ${i + 1}`}
                          value={l.productId}
                          onChange={(e) => edit(l.key, { productId: e.target.value })}
                          className={cell}
                        >
                          <option value="">Choose an item</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="pb-2 pr-2">
                        <div className="flex items-center gap-1.5">
                          {field('qty', 'Quantity')}
                          <span className="w-9 shrink-0 text-xs text-gray-500">{unit ? unitLabel(unit) : ''}</span>
                        </div>
                      </td>
                      <td className="pb-2 pr-2">{field('cost', 'Cost per unit')}</td>
                      <td className="pb-2 pr-2">{field('total', 'Total')}</td>
                      <td className="pb-2 pr-2">{field('sell', 'New selling rate')}</td>
                      <td className="pb-2">
                        <button
                          type="button"
                          aria-label={`Remove row ${i + 1}`}
                          onClick={() =>
                            setLines((prev) => (prev.length > 1 ? prev.filter((x) => x.key !== l.key) : [blankLine()]))
                          }
                          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                        >
                          <X size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {form.error && (
            <div className="mt-3">
              <ErrorBanner message={form.error} />
            </div>
          )}
          {saved && <p className="mt-3 text-sm font-medium text-brand-700">{saved}</p>}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="secondary" onClick={() => setLines((prev) => [...prev, blankLine()])}>
              Add row
            </Button>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">
                Total <span className="font-semibold text-gray-900">{formatPaise(Math.round(formTotal * 100), true)}</span>
              </span>
              <Button type="submit" disabled={form.saving}>
                {form.saving ? 'Saving…' : 'Save purchases'}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      <DataTable
        title="Purchases"
        rows={data?.rows ?? null}
        rowKey={(r) => r.id}
        error={error}
        empty="No purchases in these dates."
        columns={[
          { label: 'Date', render: (r) => formatDateOnly(r.date) },
          { label: 'Item', render: (r) => <span className="font-medium text-gray-800">{r.name}</span> },
          { label: 'Quantity', right: true, render: (r) => formatQty(r.qty, r.unit) },
          { label: 'Cost / unit', right: true, render: (r) => formatPaise(r.unitCost, true) },
          { label: 'Total', right: true, render: (r) => formatPaise(r.total, true) },
          { label: 'Supplier', render: (r) => r.supplier ?? '–' },
          { label: 'Bill / ref', render: (r) => r.billRef ?? '–' },
          {
            label: '',
            right: true,
            render: (r) => (
              <DeleteButton what={`the ${r.name} purchase`} path={`/sales/purchases/${r.id}`} onDone={reload} />
            ),
          },
        ]}
        onExport={() =>
          downloadCsv(
            `purchases-${range.from}_to_${range.to}.csv`,
            ['Date', 'Item', 'Unit', 'Qty', 'Cost / unit', 'Total', 'Supplier', 'Bill / ref'],
            (data?.rows ?? []).map((r) => [
              r.date, r.name, unitLabel(r.unit), r.qty, rupees(r.unitCost), rupees(r.total), r.supplier, r.billRef,
            ]),
          )
        }
        footer={data && `Total ${formatPaise(data.rows.reduce((s, r) => s + r.total, 0), true)}`}
      />
    </div>
  );
}
