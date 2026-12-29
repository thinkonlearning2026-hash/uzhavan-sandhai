import React from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Unit } from '../../lib/types';
import { Card, EmptyState, ErrorBanner, Spinner } from '../../components/ui';
import { formatDateOnly, formatNumber, formatPaise } from '../../lib/format';
import { Column, DataTable, downloadCsv, formatQty, Range, rupees, unitLabel, useSalesData } from './shared';
import type { StockRow } from './Stock';

interface ItemRow {
  productId: string;
  name: string;
  unit: Unit;
  qty: number;
  sales: number;
  sellRate: number | null;
  costRate: number | null;
  cost: number | null;
  grossProfit: number | null;
}

interface OverviewData {
  bills: number;
  revenue: number;
  deliveryFees: number;
  refunds: number;
  costOfGoods: number;
  grossProfit: number;
  wastageCost: number;
  expenses: number;
  netProfit: number;
  purchaseSpend: number;
  purchaseCount: number;
  negotiated: number;
  negotiatedBills: number;
  wastageMissingCost: number;
  byPayment: { method: string; count: number; amount: number }[];
  byDay: { date: string; sales: number; profit: number }[];
  items: ItemRow[];
}

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Cash',
  UPI_COUNTER: 'UPI (counter)',
  CARD_COUNTER: 'Card (counter)',
  COD: 'Cash on delivery',
  RAZORPAY: 'Online',
};

function Line({ label, value, strong, minus }: { label: string; value: number; strong?: boolean; minus?: boolean }) {
  return (
    <div
      className={`flex justify-between py-2 text-sm ${
        strong ? 'border-t border-gray-200 font-semibold text-gray-900' : 'text-gray-600'
      }`}
    >
      <span>{label}</span>
      <span className={strong && value < 0 ? 'text-red-600' : ''}>
        {minus && value !== 0 ? '− ' : ''}
        {formatPaise(value, true)}
      </span>
    </div>
  );
}

function names(rows: { name: string }[]): string {
  const shown = rows.slice(0, 5).map((r) => r.name).join(', ');
  return rows.length > 5 ? `${shown} and ${rows.length - 5} more` : shown;
}

// The jobs that keep the figures below right, worked out from the data.
function ToDo({ data, stock }: { data: OverviewData; stock: StockRow[] | null }) {
  const missingCost = data.items.filter((i) => i.cost === null);
  const atLoss = data.items.filter((i) => i.grossProfit !== null && i.grossProfit < 0);
  const reorder = (stock ?? []).filter((s) => s.reorder);
  const jobs: string[] = [];
  if (data.purchaseCount === 0) jobs.push('No purchases are entered for these dates. Add them in Purchases.');
  if (missingCost.length > 0)
    jobs.push(`No purchase cost for ${names(missingCost)}, so profit shows too high. Add a purchase for each.`);
  if (data.wastageMissingCost > 0)
    jobs.push(`${data.wastageMissingCost} wastage entries have no purchase cost and count as ₹0.`);
  if (atLoss.length > 0) jobs.push(`Sold below cost: ${names(atLoss)}. Check the selling price.`);
  if (reorder.length > 0) jobs.push(`Reorder: ${names(reorder)}.`);

  return (
    <Card className="p-5">
      <h2 className="mb-3 text-base font-semibold text-gray-800">To do</h2>
      {jobs.length === 0 ? (
        <p className="text-sm text-gray-500">Nothing needs attention.</p>
      ) : (
        <ul className="list-disc space-y-2 pl-5 text-sm text-gray-700">
          {jobs.map((job) => (
            <li key={job}>{job}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function Overview({ range }: { range: Range }) {
  const { data, error } = useSalesData<OverviewData>('/sales/overview', range);
  const { data: stock } = useSalesData<StockRow[]>('/sales/stock', range);

  if (error) return <ErrorBanner message={error} />;
  if (!data)
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Sales', value: data.revenue, sub: `${formatNumber(data.bills)} bills` },
          { label: 'Gross profit', value: data.grossProfit, sub: 'Sales less cost of goods' },
          { label: 'Net profit', value: data.netProfit, sub: 'After wastage and expenses' },
          { label: 'Purchases', value: data.purchaseSpend, sub: 'Spent on stock' },
        ].map((s) => (
          <Card key={s.label} className="p-5">
            <div className="text-sm font-medium text-gray-500">{s.label}</div>
            <div className={`mt-2 text-2xl font-bold ${s.value < 0 ? 'text-red-600' : 'text-gray-900'}`}>
              {formatPaise(s.value)}
            </div>
            <div className="mt-1 text-xs text-gray-500">{s.sub}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-2 text-base font-semibold text-gray-800">Profit</h2>
          <Line label="Sales, after discounts and returns" value={data.revenue} />
          <Line label="Cost of goods sold" value={data.costOfGoods} minus />
          <Line label="Gross profit" value={data.grossProfit} strong />
          <Line label="Wastage" value={data.wastageCost} minus />
          <Line label="Other expenses" value={data.expenses} minus />
          <Line label="Net profit" value={data.netProfit} strong />
          <p className="mt-3 text-xs text-gray-500">
            Customers bargained {formatPaise(data.negotiated, true)} off {formatNumber(data.negotiatedBills)}{' '}
            {data.negotiatedBills === 1 ? 'bill' : 'bills'}. Returns refunded: {formatPaise(data.refunds, true)}. Both
            are already taken out of sales.
          </p>
        </Card>

        <div className="space-y-6">
          <ToDo data={data} stock={stock} />
          <Card className="p-5">
            <h2 className="mb-2 text-base font-semibold text-gray-800">Billed by payment mode</h2>
            {data.byPayment.length === 0 ? (
              <p className="text-sm text-gray-500">No bills in these dates.</p>
            ) : (
              data.byPayment.map((p) => (
                <div key={p.method} className="flex justify-between py-1.5 text-sm text-gray-700">
                  <span>
                    {PAYMENT_LABELS[p.method] ?? p.method} ({formatNumber(p.count)})
                  </span>
                  <span className="font-medium">{formatPaise(p.amount, true)}</span>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>

      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold text-gray-800">Sales and net profit by day</h2>
        {data.byDay.length === 0 ? (
          <EmptyState message="Nothing recorded in these dates." />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byDay.map((d) => ({ ...d, day: formatDateOnly(d.date) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#6b7280" />
                <YAxis tick={{ fontSize: 12 }} stroke="#6b7280" width={72} tickFormatter={(v: number) => formatPaise(v)} />
                <Tooltip formatter={(value: number) => formatPaise(value, true)} />
                <Legend />
                <Bar dataKey="sales" name="Sales" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={48} />
                <Bar dataKey="profit" name="Net profit" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}

export function DailySales({ range }: { range: Range }) {
  const { data, error } = useSalesData<OverviewData>('/sales/overview', range);
  const missing = <span className="text-amber-700">No purchase cost</span>;
  const columns: Column<ItemRow>[] = [
    { label: 'Item', render: (r) => <span className="font-medium text-gray-800">{r.name}</span> },
    { label: 'Qty sold', right: true, render: (r) => formatQty(r.qty, r.unit) },
    { label: 'Purchase rate', right: true, render: (r) => (r.cost === null ? missing : r.costRate === null ? '–' : formatPaise(r.costRate, true)) },
    { label: 'Selling rate', right: true, render: (r) => (r.sellRate === null ? '–' : formatPaise(r.sellRate, true)) },
    { label: 'Sales', right: true, render: (r) => formatPaise(r.sales, true) },
    { label: 'Cost', right: true, render: (r) => (r.cost === null ? '–' : formatPaise(r.cost, true)) },
    {
      label: 'Profit / unit',
      right: true,
      render: (r) => (r.sellRate === null || r.costRate === null ? '–' : formatPaise(r.sellRate - r.costRate, true)),
    },
    {
      label: 'Gross profit',
      right: true,
      render: (r) =>
        r.grossProfit === null ? (
          '–'
        ) : (
          <span className={`font-medium ${r.grossProfit < 0 ? 'text-red-600' : 'text-gray-900'}`}>
            {formatPaise(r.grossProfit, true)}
          </span>
        ),
    },
  ];

  return (
    <>
      <p className="mb-3 text-sm text-gray-500">
        Filled in from the bills, so there is nothing to type. Selling rate is what customers actually paid, after any
        discount.
      </p>
      <DataTable
        title="Item-wise sales"
        columns={columns}
        rows={data?.items ?? null}
        rowKey={(r) => r.productId}
        error={error}
        empty="No sales in these dates."
        onExport={() =>
          downloadCsv(
            `daily-sales-${range.from}_to_${range.to}.csv`,
            ['Item', 'Unit', 'Qty sold', 'Purchase rate', 'Selling rate', 'Sales amount', 'Purchase cost', 'Gross profit'],
            (data?.items ?? []).map((r) => [
              r.name,
              unitLabel(r.unit),
              r.qty,
              rupees(r.costRate),
              rupees(r.sellRate),
              rupees(r.sales),
              rupees(r.cost),
              rupees(r.grossProfit),
            ]),
          )
        }
        footer={data && `Total sales ${formatPaise(data.revenue - data.deliveryFees, true)}`}
      />
    </>
  );
}
