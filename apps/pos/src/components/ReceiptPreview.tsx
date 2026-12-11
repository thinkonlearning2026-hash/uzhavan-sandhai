import { useEffect, useMemo, useRef } from 'react';
import { formatMoney, formatQty } from '../lib/money';
import { displayNameSnapshot } from '../lib/names';
import type { Order } from '../lib/types';
import { useStore } from '../lib/store';
import { getPrinterSettings } from '../lib/printerSettings';

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Cash',
  UPI_COUNTER: 'UPI',
  CARD_COUNTER: 'Card',
  RAZORPAY: 'Online (Razorpay)',
  COD: 'Cash on Delivery',
};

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
            className="mx-auto w-[72mm] bg-white px-2 pt-3 pb-16 font-mono text-[11px] leading-snug text-black shadow"
          >
            <div className="text-center">
              <div className="text-sm font-bold">{store?.name || 'Ulavan Santhai'}</div>
              <div>{store?.address || 'Shop address placeholder'}</div>
              {store?.gstin && <div>GSTIN: {store.gstin}</div>}
              {store?.phone && <div>Ph: {store.phone}</div>}
            </div>

            <div className="my-2 border-t border-dashed border-black" />

            <div className="flex justify-between">
              <span>Bill No:</span>
              <span className="font-bold">{order.number}</span>
            </div>
            <div className="flex justify-between">
              <span>Date:</span>
              <span>
                {placedDate.toLocaleDateString('en-IN')} {placedDate.toLocaleTimeString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Payment:</span>
              <span>{PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod}</span>
            </div>
            {order.customer && (
              <div className="flex justify-between">
                <span>Customer:</span>
                <span>
                  {order.customer.name ? `${order.customer.name} · ` : ''}
                  {order.customer.phone}
                </span>
              </div>
            )}
            {order.customer?.address && (
              <div className="flex justify-between">
                <span>Address:</span>
                <span className="text-right">{order.customer.address}</span>
              </div>
            )}

            <div className="my-2 border-t border-dashed border-black" />

            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-1 font-bold">
              <span>Item</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Rate</span>
              <span className="text-right">Amt</span>
            </div>
            <div className="my-1 border-t border-dashed border-black" />
            {order.items.map((item) => (
              <div key={item.id} className="grid grid-cols-[1fr_auto_auto_auto] gap-x-1">
                <span className="truncate">{displayNameSnapshot(item.nameSnapshot)}</span>
                <span className="text-right">{formatQty(item.qty)}</span>
                <span className="text-right">{formatMoney(item.unitPrice)}</span>
                <span className="text-right">{formatMoney(item.lineTotal)}</span>
              </div>
            ))}

            <div className="my-2 border-t border-dashed border-black" />

            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>Rs. {formatMoney(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between">
                <span>Discount</span>
                <span>-Rs. {formatMoney(order.discount)}</span>
              </div>
            )}
            {order.deliveryFee > 0 && (
              <div className="flex justify-between">
                <span>Delivery fee</span>
                <span>Rs. {formatMoney(order.deliveryFee)}</span>
              </div>
            )}

            {gstBreakup.length > 0 && gstBreakup.some((g) => g.rate > 0) && (
              <>
                <div className="my-2 border-t border-dashed border-black" />
                <div className="font-bold">GST breakup</div>
                {gstBreakup.map((g) => (
                  <div key={g.rate} className="flex justify-between">
                    <span>
                      {g.rate}% on Rs. {g.taxable.toFixed(2)}
                    </span>
                    <span>Rs. {g.tax.toFixed(2)}</span>
                  </div>
                ))}
              </>
            )}

            <div className="my-2 border-t-2 border-black" />

            <div className="flex justify-between text-sm font-bold">
              <span>TOTAL</span>
              <span>Rs. {formatMoney(order.total)}</span>
            </div>

            <div className="my-2 border-t border-dashed border-black" />
            <div className="text-center">Thank you for shopping with us!</div>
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
