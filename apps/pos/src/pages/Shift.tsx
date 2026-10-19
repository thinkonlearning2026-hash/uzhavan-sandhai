import { useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { formatMoney } from '../lib/money';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';
import type { Shift as ShiftRecord } from '../lib/types';

function rupeesToPaise(rupees: string): number {
  const n = parseFloat(rupees);
  if (!Number.isFinite(n) || n < 0) return NaN;
  return Math.round(n * 100);
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  UPI_COUNTER: 'UPI',
  CARD_COUNTER: 'Card',
  RAZORPAY: 'Online (Razorpay)',
  COD: 'Cash on delivery',
  UPI_COD: 'UPI (delivery)',
};

function PaymentBreakdown({ rows }: { rows: { method: string; amount: number; count: number }[] }) {
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  if (rows.length === 0) return <p className="text-sm text-slate-400">No sales yet.</p>;
  return (
    <div className="space-y-1 text-sm">
      {rows.map((r) => (
        <div key={r.method} className="flex justify-between">
          <span className="text-slate-600">
            {PAYMENT_METHOD_LABELS[r.method] ?? r.method} ({r.count})
          </span>
          <span className="font-mono font-semibold">Rs. {formatMoney(r.amount)}</span>
        </div>
      ))}
      <div className="flex justify-between border-t border-slate-200 pt-1 font-bold">
        <span>Total</span>
        <span className="font-mono">Rs. {formatMoney(total)}</span>
      </div>
    </div>
  );
}

export default function Shift() {
  const { store } = useStore();
  const { user } = useAuth();

  const [current, setCurrent] = useState<ShiftRecord | null>(null);
  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [currentError, setCurrentError] = useState<string | null>(null);

  const [openingCash, setOpeningCash] = useState('');
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [countedCash, setCountedCash] = useState('');
  const [notes, setNotes] = useState('');
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [closeResult, setCloseResult] = useState<ShiftRecord | null>(null);

  const [history, setHistory] = useState<ShiftRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  async function loadCurrent() {
    if (!store) return;
    setLoadingCurrent(true);
    setCurrentError(null);
    try {
      const data = await api.get<ShiftRecord | null>(
        `/shifts/current?storeId=${encodeURIComponent(store.id)}`,
      );
      setCurrent(data);
    } catch (err) {
      setCurrentError(err instanceof ApiError ? err.message : 'Failed to load shift status.');
    } finally {
      setLoadingCurrent(false);
    }
  }

  async function loadHistory() {
    if (!store) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const data = await api.get<ShiftRecord[]>(`/shifts?storeId=${encodeURIComponent(store.id)}`);
      setHistory(data);
    } catch (err) {
      setHistoryError(err instanceof ApiError ? err.message : 'Failed to load shift history.');
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    loadCurrent();
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    if (!store || starting) return;
    const paise = rupeesToPaise(openingCash);
    if (!Number.isFinite(paise)) {
      setStartError('Enter a valid opening cash amount.');
      return;
    }
    setStarting(true);
    setStartError(null);
    try {
      const shift = await api.post<ShiftRecord>('/shifts/start', { storeId: store.id, openingCash: paise });
      // The start endpoint's response doesn't include the openedByUser
      // relation (unlike current/list) — the opener is always the logged-in
      // user, so fill it in from the auth context rather than show a blank.
      setCurrent({
        ...shift,
        openedByUser: shift.openedByUser ?? (user ? { name: user.name, phone: user.phone } : undefined),
      });
      setOpeningCash('');
    } catch (err) {
      setStartError(err instanceof ApiError ? err.message : 'Could not start shift.');
    } finally {
      setStarting(false);
    }
  }

  async function handleClose(e: React.FormEvent) {
    e.preventDefault();
    if (!current || closing) return;
    const paise = rupeesToPaise(countedCash);
    if (!Number.isFinite(paise)) {
      setCloseError('Enter a valid counted cash amount.');
      return;
    }
    setClosing(true);
    setCloseError(null);
    try {
      const closed = await api.patch<ShiftRecord>(`/shifts/${current.id}/close`, {
        countedCash: paise,
        notes: notes.trim() || undefined,
      });
      // The close endpoint's response doesn't include the openedByUser
      // relation (unlike start/current/list) — fall back to the value we
      // already have from the shift we just closed so the summary can
      // still show who opened it.
      setCloseResult({ ...closed, openedByUser: closed.openedByUser ?? current.openedByUser });
      setCurrent(null);
      setCountedCash('');
      setNotes('');
      loadHistory();
    } catch (err) {
      setCloseError(err instanceof ApiError ? err.message : 'Could not close shift.');
    } finally {
      setClosing(false);
    }
  }

  function variance(shift: ShiftRecord): number | null {
    if (shift.closingCash == null || shift.expectedCash == null) return null;
    return shift.closingCash - shift.expectedCash;
  }

  return (
    <div className="flex h-full flex-col">
      <header className="border-b-2 border-slate-200 px-6 py-4">
        <h1 className="text-xl font-bold">My Shift</h1>
        <p className="text-sm text-slate-500">Cash float, counter opening &amp; closing, and shift history</p>
      </header>

      <div className="flex-1 overflow-auto p-6">
        {loadingCurrent && <div className="text-slate-500">Loading shift status...</div>}
        {currentError && (
          <div className="mb-4 max-w-xl rounded border-2 border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-700">
            {currentError}
          </div>
        )}

        {!loadingCurrent && !current && (
          <div className="max-w-md rounded-lg border-2 border-slate-200 bg-slate-50 p-6">
            <h2 className="mb-3 text-lg font-bold">No shift is open</h2>
            <p className="mb-4 text-sm text-slate-500">
              Count the cash float in the drawer and start your shift before billing.
            </p>
            <form onSubmit={handleStart}>
              <label htmlFor="opening-cash" className="mb-1 block text-sm font-semibold text-slate-700">
                Opening cash (Rs.)
              </label>
              <input
                id="opening-cash"
                type="number"
                min={0}
                step={0.01}
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                placeholder="0.00"
                autoFocus
                className="mb-3 w-full rounded border-2 border-slate-300 px-4 py-3 text-lg focus:border-brand focus:outline-none"
              />
              {startError && (
                <div className="mb-3 rounded border-2 border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-700">
                  {startError}
                </div>
              )}
              <button
                type="submit"
                disabled={!openingCash.trim() || starting}
                className="w-full rounded bg-brand py-4 text-lg font-bold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {starting ? 'Starting...' : 'Start Shift'}
              </button>
            </form>
          </div>
        )}

        {!loadingCurrent && current && (
          <div className="grid max-w-3xl gap-4 lg:grid-cols-2">
            <div className="rounded-lg border-2 border-brand bg-brand-light/40 p-5">
              <div className="mb-2 text-sm font-bold uppercase text-brand-dark">Shift Open</div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Opened at</span>
                  <span className="font-semibold">{new Date(current.createdAt).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Opened by</span>
                  <span className="font-semibold">
                    {current.openedByUser?.name || current.openedByUser?.phone || '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Opening cash</span>
                  <span className="font-mono font-semibold">Rs. {formatMoney(current.openingCash)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border-2 border-slate-200 p-5 lg:col-span-2">
              <h2 className="mb-3 font-bold">Sales so far this shift</h2>
              <PaymentBreakdown rows={current.paymentBreakdown ?? []} />
            </div>

            <div className="rounded-lg border-2 border-slate-200 p-5">
              <h2 className="mb-3 font-bold">Close Shift</h2>
              <form onSubmit={handleClose}>
                <label htmlFor="counted-cash" className="mb-1 block text-sm font-semibold text-slate-700">
                  Counted cash in drawer (Rs.)
                </label>
                <input
                  id="counted-cash"
                  type="number"
                  min={0}
                  step={0.01}
                  value={countedCash}
                  onChange={(e) => setCountedCash(e.target.value)}
                  placeholder="0.00"
                  className="mb-3 w-full rounded border-2 border-slate-300 px-4 py-3 text-lg focus:border-brand focus:outline-none"
                />
                <label htmlFor="shift-notes" className="mb-1 block text-sm font-semibold text-slate-700">
                  Notes (optional)
                </label>
                <textarea
                  id="shift-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="mb-3 w-full rounded border-2 border-slate-300 px-4 py-2 focus:border-brand focus:outline-none"
                />
                {closeError && (
                  <div className="mb-3 rounded border-2 border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-700">
                    {closeError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={!countedCash.trim() || closing}
                  className="w-full rounded bg-red-600 py-4 text-lg font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {closing ? 'Closing...' : 'Close Shift'}
                </button>
              </form>
            </div>
          </div>
        )}

        <div className="mt-8">
          <h2 className="mb-3 text-lg font-bold">Shift History</h2>
          {historyLoading && <div className="text-slate-500">Loading history...</div>}
          {historyError && <div className="font-semibold text-red-600">{historyError}</div>}
          {!historyLoading && !historyError && (
            <table className="w-full border-2 border-slate-200 text-left">
              <thead className="bg-slate-100 text-sm uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Opened</th>
                  <th className="px-3 py-2">Closed</th>
                  <th className="px-3 py-2">Opened By</th>
                  <th className="px-3 py-2 text-right">Opening (Rs.)</th>
                  <th className="px-3 py-2 text-right">Expected (Rs.)</th>
                  <th className="px-3 py-2 text-right">Counted (Rs.)</th>
                  <th className="px-3 py-2 text-right">Variance (Rs.)</th>
                </tr>
              </thead>
              <tbody>
                {history.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-3 py-10 text-center text-slate-400">
                      No closed shifts yet.
                    </td>
                  </tr>
                )}
                {history.map((s) => {
                  const v = variance(s);
                  return (
                    <tr key={s.id} className="border-t border-slate-100">
                      <td className="px-3 py-3">{new Date(s.createdAt).toLocaleString('en-IN')}</td>
                      <td className="px-3 py-3">
                        {s.closedAt ? new Date(s.closedAt).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="px-3 py-3">{s.openedByUser?.name || s.openedByUser?.phone || '—'}</td>
                      <td className="px-3 py-3 text-right font-mono">{formatMoney(s.openingCash)}</td>
                      <td className="px-3 py-3 text-right font-mono">
                        {s.expectedCash != null ? formatMoney(s.expectedCash) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {s.closingCash != null ? formatMoney(s.closingCash) : '—'}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-mono font-bold ${
                          v == null ? '' : v === 0 ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {v == null ? '—' : `${v > 0 ? '+' : ''}${formatMoney(v)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {closeResult && <ShiftSummaryModal shift={closeResult} onClose={() => setCloseResult(null)} />}
    </div>
  );
}

function ShiftSummaryModal({ shift, onClose }: { shift: ShiftRecord; onClose: () => void }) {
  const expected = shift.expectedCash ?? 0;
  const counted = shift.closingCash ?? 0;
  const diff = counted - expected;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b-2 border-slate-200 px-5 py-3">
          <div className="text-lg font-bold">Shift Closed</div>
          <button
            onClick={onClose}
            className="rounded px-2 py-1 text-xl font-bold text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4">
          <div
            id="shift-summary-print-area"
            className="mx-auto w-[80mm] bg-white p-3 font-mono text-[12px] leading-snug text-black shadow"
          >
            <div className="text-center text-sm font-bold">SHIFT SUMMARY</div>
            <div className="my-2 border-t border-dashed border-black" />
            <div className="flex justify-between">
              <span>Opened:</span>
              <span>{new Date(shift.createdAt).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span>Closed:</span>
              <span>{shift.closedAt ? new Date(shift.closedAt).toLocaleString('en-IN') : '—'}</span>
            </div>
            <div className="flex justify-between">
              <span>Opened by:</span>
              <span>{shift.openedByUser?.name || shift.openedByUser?.phone || '—'}</span>
            </div>
            <div className="my-2 border-t border-dashed border-black" />
            <div className="flex justify-between">
              <span>Opening cash</span>
              <span>Rs. {formatMoney(shift.openingCash)}</span>
            </div>
            {shift.paymentBreakdown && shift.paymentBreakdown.length > 0 && (
              <>
                <div className="my-2 border-t border-dashed border-black" />
                <div className="font-bold">Sales breakdown</div>
                {shift.paymentBreakdown.map((r) => (
                  <div key={r.method} className="flex justify-between">
                    <span>
                      {PAYMENT_METHOD_LABELS[r.method] ?? r.method} ({r.count})
                    </span>
                    <span>Rs. {formatMoney(r.amount)}</span>
                  </div>
                ))}
              </>
            )}
            <div className="my-2 border-t border-dashed border-black" />
            <div className="flex justify-between">
              <span>Expected cash</span>
              <span>Rs. {formatMoney(expected)}</span>
            </div>
            <div className="flex justify-between">
              <span>Counted cash</span>
              <span>Rs. {formatMoney(counted)}</span>
            </div>
            {shift.notes && (
              <div className="flex justify-between">
                <span>Notes:</span>
                <span className="text-right">{shift.notes}</span>
              </div>
            )}
            <div className="my-2 border-t-2 border-black" />
            <div
              className={`flex justify-between text-sm font-bold ${
                diff === 0 ? 'text-green-700' : 'text-red-700'
              }`}
            >
              <span>Variance</span>
              <span>
                {diff > 0 ? '+' : ''}Rs. {formatMoney(diff)}
                {diff === 0 ? ' (exact)' : diff > 0 ? ' (over)' : ' (short)'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2 border-t-2 border-slate-200 px-5 py-3">
          <button
            onClick={onClose}
            className="flex-1 rounded border-2 border-slate-300 py-3 text-base font-semibold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>
          <button
            onClick={() => window.print()}
            className="flex-1 rounded bg-brand py-3 text-base font-bold text-white hover:bg-brand-dark"
          >
            Print Summary
          </button>
        </div>
      </div>
    </div>
  );
}
