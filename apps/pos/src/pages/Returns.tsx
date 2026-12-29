import { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { formatMoney, formatQty } from '../lib/money';
import { displayNameSnapshot } from '../lib/names';
import { useStore } from '../lib/store';
import type { PaymentMethod, ReturnLookupOrder, ReturnRecord, ReturnableOrderItem } from '../lib/types';
import CreditNotePreview from '../components/CreditNotePreview';

type Tab = 'new' | 'history';

const REASON_OPTIONS = ['Damaged', 'Wrong item', 'Quality issue', 'Customer changed mind', 'Other'];

const REFUND_OPTIONS: { label: string; value: PaymentMethod }[] = [
  { label: 'Cash', value: 'CASH' },
  { label: 'UPI', value: 'UPI_COUNTER' },
  { label: 'Card', value: 'CARD_COUNTER' },
];

interface ReturnRow {
  item: ReturnableOrderItem;
  checked: boolean;
  qty: number;
}

function maxReturnable(item: ReturnableOrderItem): number {
  const sold = typeof item.qty === 'string' ? parseFloat(item.qty) : item.qty;
  return Math.max(0, sold - item.alreadyReturnedQty);
}

// Refund for returning `qty` of a line: a share of what was paid for it, so
// a bargained bill refunds the bargained price. Same sum as the server's.
function refundFor(item: ReturnableOrderItem, qty: number): number {
  const sold = Number(item.qty);
  const paid = item.netAmount ?? item.lineTotal;
  const before = item.alreadyReturnedQty;
  return (
    Math.round((paid * Math.min(before + qty, sold)) / sold) - Math.round((paid * before) / sold)
  );
}

export default function Returns() {
  const { store } = useStore();
  const [tab, setTab] = useState<Tab>('new');

  // --- Lookup step ---
  const [billNumber, setBillNumber] = useState('');
  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [order, setOrder] = useState<ReturnLookupOrder | null>(null);
  const [rows, setRows] = useState<ReturnRow[]>([]);

  // --- Return details ---
  const [reason, setReason] = useState(REASON_OPTIONS[0]);
  const [otherReason, setOtherReason] = useState('');
  const [refundMode, setRefundMode] = useState<PaymentMethod>('CASH');
  const [processing, setProcessing] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);

  // --- Result / preview ---
  const [completedReturn, setCompletedReturn] = useState<ReturnRecord | null>(null);
  const [completedOrderNumber, setCompletedOrderNumber] = useState<string>('');

  // --- History ---
  const [history, setHistory] = useState<ReturnRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [historyPreview, setHistoryPreview] = useState<ReturnRecord | null>(null);

  useEffect(() => {
    if (tab !== 'history' || !store) return;
    let cancelled = false;
    (async () => {
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const data = await api.get<ReturnRecord[]>(`/returns?storeId=${encodeURIComponent(store.id)}`);
        if (!cancelled) setHistory(data);
      } catch (err) {
        if (!cancelled) setHistoryError(err instanceof ApiError ? err.message : 'Failed to load returns.');
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, store]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (r) => r.number.toLowerCase().includes(q) || (r.order?.number ?? '').toLowerCase().includes(q),
    );
  }, [history, historySearch]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!store || !billNumber.trim() || looking) return;
    setLooking(true);
    setLookupError(null);
    setOrder(null);
    setRows([]);
    try {
      const found = await api.get<ReturnLookupOrder>(
        `/returns/lookup/${encodeURIComponent(billNumber.trim())}?storeId=${encodeURIComponent(store.id)}`,
      );
      setOrder(found);
      setRows(found.items.map((item) => ({ item, checked: false, qty: 0 })));
    } catch (err) {
      setLookupError(err instanceof ApiError ? err.message : 'Could not look up this bill.');
    } finally {
      setLooking(false);
    }
  }

  function toggleRow(orderItemId: string, checked: boolean) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.item.id !== orderItemId) return r;
        const max = maxReturnable(r.item);
        return { ...r, checked, qty: checked && r.qty === 0 ? max : r.qty };
      }),
    );
    setProcessError(null);
  }

  function setRowQty(orderItemId: string, qty: number) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.item.id !== orderItemId) return r;
        const max = maxReturnable(r.item);
        const clamped = Math.min(Math.max(0, qty), max);
        return { ...r, qty: clamped, checked: clamped > 0 };
      }),
    );
    setProcessError(null);
  }

  const selectedRows = useMemo(() => rows.filter((r) => r.checked && r.qty > 0), [rows]);

  const refundTotal = useMemo(
    () => selectedRows.reduce((sum, r) => sum + refundFor(r.item, r.qty), 0),
    [selectedRows],
  );

  function resetForm() {
    setBillNumber('');
    setOrder(null);
    setRows([]);
    setReason(REASON_OPTIONS[0]);
    setOtherReason('');
    setRefundMode('CASH');
    setProcessError(null);
  }

  async function handleProcessReturn() {
    if (!store || !order || selectedRows.length === 0 || processing) return;
    setProcessing(true);
    setProcessError(null);
    try {
      const finalReason = reason === 'Other' ? otherReason.trim() || 'Other' : reason;
      const res = await api.post<ReturnRecord>('/returns', {
        orderId: order.id,
        items: selectedRows.map((r) => ({ orderItemId: r.item.id, qty: r.qty })),
        reason: finalReason,
        refundMode,
        storeId: store.id,
      });
      setCompletedReturn(res);
      setCompletedOrderNumber(order.number);
      resetForm();
    } catch (err) {
      setProcessError(err instanceof ApiError ? err.message : 'Could not process this return.');
    } finally {
      setProcessing(false);
    }
  }

  async function openHistoryItem(id: string) {
    setOpeningId(id);
    try {
      const full = await api.get<ReturnRecord>(`/returns/${id}`);
      setHistoryPreview(full);
    } catch (err) {
      setHistoryError(err instanceof ApiError ? err.message : 'Could not load this credit note.');
    } finally {
      setOpeningId(null);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="border-b-2 border-slate-200 px-6 py-4">
        <h1 className="text-xl font-bold">Returns &amp; Credit Notes</h1>
        <p className="text-sm text-slate-500">Item returns and thermal credit-note printing</p>
      </header>

      <div className="flex gap-2 border-b-2 border-slate-200 px-6 pt-3">
        {(['new', 'history'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-t-lg border-2 border-b-0 px-4 py-2 font-semibold ${
              tab === t
                ? 'border-brand bg-brand text-white'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t === 'new' ? 'New Return' : 'Past Returns'}
          </button>
        ))}
      </div>

      {tab === 'new' && (
        <div className="flex-1 overflow-auto p-6">
          <form onSubmit={handleLookup} className="mb-4 flex max-w-xl gap-2">
            <input
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
              placeholder="Enter bill number (e.g. MAIN-250101-0001)"
              className="flex-1 rounded border-2 border-slate-300 px-4 py-3 text-lg focus:border-brand focus:outline-none"
            />
            <button
              type="submit"
              disabled={!billNumber.trim() || looking}
              className="rounded bg-brand px-6 py-3 font-bold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {looking ? 'Looking up...' : 'Look Up'}
            </button>
          </form>

          {lookupError && (
            <div className="mb-4 max-w-xl rounded border-2 border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-700">
              {lookupError}
            </div>
          )}

          {order && (
            <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
              <div>
                <div className="mb-3 flex items-center justify-between rounded border-2 border-slate-200 bg-slate-50 px-4 py-2 text-sm">
                  <span>
                    Bill <span className="font-bold">{order.number}</span> —{' '}
                    {new Date(order.placedAt).toLocaleDateString('en-IN')}
                  </span>
                  <span className="font-mono font-semibold">Total: Rs. {formatMoney(order.total)}</span>
                </div>

                <div className="overflow-auto rounded border-2 border-slate-200">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-sm uppercase text-slate-600">
                      <tr>
                        <th className="px-3 py-2"></th>
                        <th className="px-3 py-2">Item</th>
                        <th className="px-3 py-2">Sold</th>
                        <th className="px-3 py-2">Already returned</th>
                        <th className="px-3 py-2">Return qty</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const max = maxReturnable(r.item);
                        return (
                          <tr key={r.item.id} className="border-t border-slate-100">
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={r.checked}
                                disabled={max <= 0}
                                onChange={(e) => toggleRow(r.item.id, e.target.checked)}
                                className="h-4 w-4"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-semibold">{displayNameSnapshot(r.item.nameSnapshot)}</div>
                              <div className="text-xs text-slate-500">
                                Rs. {formatMoney(r.item.unitPrice)} each
                                {r.item.netAmount !== undefined && r.item.netAmount < r.item.lineTotal && (
                                  <> · paid Rs. {formatMoney(r.item.netAmount)} after discount</>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2">{formatQty(r.item.qty)}</td>
                            <td className="px-3 py-2">{formatQty(r.item.alreadyReturnedQty)}</td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                max={max}
                                step={0.001}
                                value={r.qty}
                                disabled={max <= 0}
                                onChange={(e) => setRowQty(r.item.id, parseFloat(e.target.value) || 0)}
                                className="w-24 rounded border-2 border-slate-300 px-2 py-1 text-right focus:border-brand focus:outline-none disabled:bg-slate-100"
                              />
                              <div className="text-xs text-slate-400">max {formatQty(max)}</div>
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold">
                              {formatMoney(refundFor(r.item, r.qty))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-col rounded border-2 border-slate-200 bg-slate-50 p-4">
                <div className="mb-3">
                  <div className="mb-1 text-sm font-semibold text-slate-700">Reason</div>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full rounded border-2 border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
                  >
                    {REASON_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  {reason === 'Other' && (
                    <input
                      value={otherReason}
                      onChange={(e) => setOtherReason(e.target.value)}
                      placeholder="Describe the reason..."
                      className="mt-2 w-full rounded border-2 border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
                    />
                  )}
                </div>

                <div className="mb-4">
                  <div className="mb-1 text-sm font-semibold text-slate-700">Refund mode</div>
                  <div className="grid grid-cols-3 gap-2">
                    {REFUND_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setRefundMode(opt.value)}
                        className={`rounded border-2 py-2 font-bold ${
                          refundMode === opt.value
                            ? 'border-brand bg-brand text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-auto">
                  <div className="my-3 border-t-2 border-dashed border-slate-300" />
                  <div className="mb-3 flex justify-between text-xl font-bold text-brand-dark">
                    <span>Refund Total</span>
                    <span className="font-mono">Rs. {formatMoney(refundTotal)}</span>
                  </div>

                  {processError && (
                    <div className="mb-3 rounded border-2 border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-700">
                      {processError}
                    </div>
                  )}

                  <button
                    onClick={handleProcessReturn}
                    disabled={selectedRows.length === 0 || processing}
                    className="w-full rounded bg-brand py-4 text-lg font-bold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    {processing ? 'Processing...' : 'Process Return'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {!order && !lookupError && (
            <div className="max-w-xl rounded border-2 border-slate-200 p-8 text-center text-slate-400">
              Look up a bill by its number to start a return.
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="flex h-full flex-col">
          <div className="border-b-2 border-slate-200 px-6 py-3">
            <input
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search by credit note number or original bill number..."
              className="w-full max-w-md rounded border-2 border-slate-300 px-4 py-2 focus:border-brand focus:outline-none"
            />
          </div>
          <div className="flex-1 overflow-auto p-4">
            {historyLoading && <div className="p-6 text-center text-slate-500">Loading returns...</div>}
            {historyError && <div className="p-4 font-semibold text-red-600">{historyError}</div>}
            {!historyLoading && !historyError && (
              <table className="w-full border-2 border-slate-200 text-left">
                <thead className="sticky top-0 bg-slate-100 text-sm uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Credit Note No</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Original Bill</th>
                    <th className="px-3 py-2">Reason</th>
                    <th className="px-3 py-2">Refund Mode</th>
                    <th className="px-3 py-2 text-right">Refund (Rs.)</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-10 text-center text-slate-400">
                        No returns found.
                      </td>
                    </tr>
                  )}
                  {filteredHistory.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => openHistoryItem(r.id)}
                      className="cursor-pointer border-t border-slate-100 hover:bg-brand-light/40"
                    >
                      <td className="px-3 py-3 font-semibold">{r.number}</td>
                      <td className="px-3 py-3">{new Date(r.createdAt).toLocaleString('en-IN')}</td>
                      <td className="px-3 py-3">{r.order?.number ?? '—'}</td>
                      <td className="px-3 py-3">{r.reason}</td>
                      <td className="px-3 py-3">
                        {REFUND_OPTIONS.find((o) => o.value === r.refundMode)?.label ?? r.refundMode}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold">
                        {formatMoney(r.refundAmount)}
                      </td>
                      <td className="px-3 py-3 text-right text-sm font-semibold text-brand-dark">
                        {openingId === r.id ? 'Loading...' : 'View ->'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {completedReturn && (
        <CreditNotePreview
          ret={completedReturn}
          originalOrderNumber={completedOrderNumber}
          onClose={() => setCompletedReturn(null)}
        />
      )}

      {historyPreview && (
        <CreditNotePreview
          ret={historyPreview}
          originalOrderNumber={historyPreview.order?.number ?? '—'}
          onClose={() => setHistoryPreview(null)}
        />
      )}
    </div>
  );
}
