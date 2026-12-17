import { useEffect, useMemo, useRef } from 'react';
import { formatMoney, formatQty } from '../lib/money';
import { tamilItemName, tamilStoreName, TAMIL_PAYMENT_LABELS } from '../lib/tamil';
import type { Order } from '../lib/types';
import { useStore } from '../lib/store';
import { getPrinterSettings } from '../lib/printerSettings';

interface Props {
  order: Order;
  onClose: () => void;
}

export default function ReceiptPreview({ order, onClose }: Props) {
  const { store } = useStore();

  // Inside the Electron app this skips the OS print dialog entirely and
  // goes straight to the default printer — a cashier can't stop to pick
  // printer settings on every sale. In a plain browser tab (window.pos is
  // only ever set by Electron's preload) there's no way around that
  // dialog, so it falls back to it — same for Electron if silent
  // printing itself fails for any reason, e.g. no printer configured yet.
  // Guarded so a double-tap of Enter (or a held key) can't print twice,
  // and the preview closes itself once the print job has been sent so
  // the cashier is straight back to the next bill.
  const printing = useRef(false);
  async function printReceipt() {
    if (printing.current) return;
    printing.current = true;
    try {
      if (window.pos?.printReceipt) {
        const { printerName } = getPrinterSettings();
        const result = await window.pos.printReceipt(printerName ?? undefined);
        if (!result.success) window.print();
      } else {
        window.print();
      }
    } finally {
      onClose();
    }
  }

  // Esc to close, Enter to print — the two things a cashier does with
  // this screen, without reaching for the mouse between bills.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) printReceipt();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const gstBreakup = useMemo(() => {
    const byRate = new Map<string, { rate: number; taxable: number; tax: number }>();
    for (const item of order.items) {
      const rate = typeof item.gstPercent === 'string' ? parseFloat(item.gstPercent) : item.gstPercent;
      const key = rate.toString();
      // lineTotal is treated as tax-inclusive in this v1 (server computes it
      // straight from variant.price * qty, with tax recorded separately as
      // 0) — we show it as a reference breakdown only.
      const taxable = item.lineTotal / (1 + rate / 100);
      const tax = item.lineTotal - taxable;
      const existing = byRate.get(key);
      if (existing) {
        existing.taxable += taxable;
        existing.tax += tax;
      } else {
        byRate.set(key, { rate, taxable, tax });
      }
    }
    return Array.from(byRate.values()).sort((a, b) => a.rate - b.rate);
  }, [order.items]);

  const placedDate = new Date(order.placedAt);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b-2 border-slate-200 px-5 py-3">
          <div>
            <div className="text-lg font-bold">Receipt Preview</div>
            <div className="text-xs text-slate-500">80mm thermal paper</div>
          </div>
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
            id="receipt-print-area"
            style={{ fontFamily: "'Nirmala UI', Latha, 'Noto Sans Tamil', sans-serif" }}
            className="mx-auto w-[66mm] bg-white px-1.5 pt-3 pb-16 text-[11px] leading-relaxed text-black shadow"
          >
            <div className="space-y-1 text-center">
              <div className="text-sm font-bold">{tamilStoreName(store?.name)}</div>
              <div>{store?.address || 'Shop address placeholder'}</div>
              {store?.gstin && <div>GSTIN: {store.gstin}</div>}
              {store?.phone && <div>Ph: {store.phone}</div>}
            </div>

            <div className="my-3 border-t border-dashed border-black" />

            <div className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
              <span>பில் எண்:</span>
              <span className="font-bold">{order.number}</span>
            </div>
            <div className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
              <span>தேதி:</span>
              <span>
                {placedDate.toLocaleDateString('en-IN')} {placedDate.toLocaleTimeString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
              <span>பணம் செலுத்தும் முறை:</span>
              <span>{TAMIL_PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod}</span>
            </div>
            {order.customer && (
              <div className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
                <span>வாடிக்கையாளர்:</span>
                <span>
                  {order.customer.name ? `${order.customer.name} · ` : ''}
                  {order.customer.phone}
                </span>
              </div>
            )}
            {order.customer?.address && (
              <div className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
                <span>முகவரி:</span>
                <span className="text-right">{order.customer.address}</span>
              </div>
            )}

            <div className="my-3 border-t border-dashed border-black" />

            <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-1.5 text-[10px] font-bold">
              <span>பொருள்</span>
              <span className="text-right">அளவு</span>
              <span className="text-right">விலை</span>
              <span className="text-right">தொகை</span>
            </div>
            <div className="my-2 border-t border-dashed border-black" />
            {order.items.map((item) => (
              <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-1.5 border-b border-dotted border-slate-400 py-1.5">
                <span className="break-words">{tamilItemName(item.nameSnapshot)}</span>
                <span className="text-right text-[10px]">{formatQty(item.qty)}</span>
                <span className="text-right text-[10px]">{formatMoney(item.unitPrice)}</span>
                <span className="text-right text-[10px]">{formatMoney(item.lineTotal)}</span>
              </div>
            ))}

            <div className="my-3 border-t border-dashed border-black" />

            <div className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
              <span>துணைத்தொகை</span>
              <span>ரூ. {formatMoney(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
                <span>தள்ளுபடி</span>
                <span>-ரூ. {formatMoney(order.discount)}</span>
              </div>
            )}
            {order.deliveryFee > 0 && (
              <div className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
                <span>டெலிவரி கட்டணம்</span>
                <span>ரூ. {formatMoney(order.deliveryFee)}</span>
              </div>
            )}

            {gstBreakup.length > 0 && gstBreakup.some((g) => g.rate > 0) && (
              <>
                <div className="my-3 border-t border-dashed border-black" />
                <div className="font-bold">ஜிஎஸ்டி விவரம்</div>
                {gstBreakup.map((g) => (
                  <div key={g.rate} className="flex justify-between gap-2 [&>span:last-child]:min-w-0 [&>span:last-child]:break-words [&>span:last-child]:text-right">
                    <span>
                      {g.rate}% — ரூ. {g.taxable.toFixed(2)} மீது
                    </span>
                    <span>ரூ. {g.tax.toFixed(2)}</span>
                  </div>
                ))}
              </>
            )}

            <div className="my-3 border-t-2 border-black" />

            <div className="flex justify-between gap-2 text-sm font-bold">
              <span>மொத்தம்</span>
              <span>ரூ. {formatMoney(order.total)}</span>
            </div>

            <div className="my-3 border-t border-dashed border-black" />
            <div className="text-center">நன்றி! மீண்டும் வருக!</div>
            <div style={{ height: '20mm' }} />
          </div>
        </div>

        <div className="flex gap-2 border-t-2 border-slate-200 px-5 py-3">
          <button
            onClick={onClose}
            className="flex-1 rounded border-2 border-slate-300 py-3 text-base font-semibold text-slate-700 hover:bg-slate-100"
          >
            Close <span className="text-xs font-normal opacity-70">[Esc]</span>
          </button>
          <button
            onClick={printReceipt}
            className="flex-1 rounded bg-brand py-3 text-base font-bold text-white hover:bg-brand-dark"
          >
            Print <span className="text-xs font-normal opacity-70">[Enter]</span>
          </button>
        </div>
      </div>
    </div>
  );
}
