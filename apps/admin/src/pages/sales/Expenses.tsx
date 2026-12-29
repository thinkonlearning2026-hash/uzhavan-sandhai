import React, { useState } from 'react';
import { api } from '../../lib/api';
import { Button, Card, ErrorBanner, Input, Select } from '../../components/ui';
import { formatDateOnly, formatPaise } from '../../lib/format';
import { DataTable, DeleteButton, downloadCsv, Range, rupees, toInputDate, useSalesData, useSave } from './shared';

interface ExpenseRow {
  id: string;
  date: string;
  category: string;
  description: string | null;
  amount: number;
  paidTo: string | null;
  paymentMode: string;
}

const CATEGORIES = ['Rent', 'Wages', 'Transport', 'Electricity', 'Bags', 'Market fees'];
const MODES: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK: 'Bank transfer' };

export function Expenses({ range }: { range: Range }) {
  const { data, error, reload } = useSalesData<ExpenseRow[]>('/sales/expenses', range);
  const today = toInputDate(new Date());
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [mode, setMode] = useState('CASH');
  const form = useSave();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await form.save(() =>
      api.post('/sales/expenses', {
        storeId: range.storeId,
        date,
        category,
        description: description || undefined,
        amount: Math.round(Number(amount) * 100),
        paidTo: paidTo || undefined,
        paymentMode: mode,
      }),
    );
    if (!ok) return;
    setCategory('');
    setDescription('');
    setAmount('');
    setPaidTo('');
    reload();
  }

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold text-gray-800">Add expense</h2>
        <form onSubmit={submit} className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input label="Date" type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} />
          <Input
            label="Category"
            required
            list="expense-categories"
            placeholder="Rent, wages, transport…"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <datalist id="expense-categories">
            {CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Input
            label="Amount (₹)"
            type="number"
            required
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Input label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <Input label="Paid to (optional)" value={paidTo} onChange={(e) => setPaidTo(e.target.value)} />
          <Select label="Payment mode" value={mode} onChange={(e) => setMode(e.target.value)}>
            {Object.entries(MODES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Button type="submit" disabled={form.saving}>
            {form.saving ? 'Saving…' : 'Save expense'}
          </Button>
        </form>
        {form.error && (
          <div className="mt-3">
            <ErrorBanner message={form.error} />
          </div>
        )}
      </Card>

      <DataTable
        title="Expenses"
        rows={data}
        rowKey={(r) => r.id}
        error={error}
        empty="No expenses in these dates."
        columns={[
          { label: 'Date', render: (r) => formatDateOnly(r.date) },
          { label: 'Category', render: (r) => <span className="font-medium text-gray-800">{r.category}</span> },
          { label: 'Description', render: (r) => r.description ?? '–' },
          { label: 'Paid to', render: (r) => r.paidTo ?? '–' },
          { label: 'Mode', render: (r) => MODES[r.paymentMode] ?? r.paymentMode },
          { label: 'Amount', right: true, render: (r) => formatPaise(r.amount, true) },
          {
            label: '',
            right: true,
            render: (r) => <DeleteButton what={`the ${r.category} expense`} path={`/sales/expenses/${r.id}`} onDone={reload} />,
          },
        ]}
        onExport={() =>
          downloadCsv(
            `expenses-${range.from}_to_${range.to}.csv`,
            ['Date', 'Category', 'Description', 'Amount', 'Paid to', 'Payment mode'],
            (data ?? []).map((r) => [r.date, r.category, r.description, rupees(r.amount), r.paidTo, MODES[r.paymentMode] ?? r.paymentMode]),
          )
        }
        footer={data && `Total ${formatPaise(data.reduce((s, r) => s + r.amount, 0), true)}`}
      />
    </div>
  );
}
