import { formatMoney, formatQty } from '../lib/money';
import { displayNameSnapshot } from '../lib/names';
import type { ReturnRecord } from '../lib/types';
import { useStore } from '../lib/store';

const REFUND_MODE_LABELS: Record<string, string> = {
  CASH: 'Cash',
  UPI_COUNTER: 'UPI',
  CARD_COUNTER: 'Card',
};

interface Props {
  ret: ReturnRecord;
  // The original bill's invoice number. Pulled from the lookup result right
  // after a return is created (the create() response doesn't echo it back),
  // or from ret.order.number when reopened from history.
  originalOrderNumber: string;
  onClose: () => void;
}

export default function CreditNotePreview({ ret, originalOrderNumber, onClose }: Props) {
  const { store } = useStore();
  const createdDate = new Date(ret.createdAt);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b-2 border-slate-200 px-5 py-3">
          <div>
            <div className="text-lg font-bold">Credit Note Preview</div>
            <div className="text-xs text-slate-500">80mm thermal format</div>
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
            id="credit-note-print-area"
            className="mx-auto w-[80mm] bg-white p-3 font-mono text-[11px] leading-snug text-black shadow"
          >
            <div className="text-center">
              <div className="text-sm font-bold">{store?.name || 'Ulavan Santhai'}</div>
              <div>{store?.address || 'Shop address placeholder'}</div>
              {store?.gstin && <div>GSTIN: {store.gstin}</div>}
              {store?.phone && <div>Ph: {store.phone}</div>}
            </div>

            <div className="my-2 border-t border-dashed border-black" />

            <div className="text-center text-sm font-bold">CREDIT NOTE</div>

            <div className="my-2 border-t border-dashed border-black" />

            <div className="flex justify-between">
              <span>Credit Note No:</span>
              <span className="font-bold">{ret.number}</span>
            </div>
            <div className="flex justify-between">
              <span>Date:</span>
              <span>
                {createdDate.toLocaleDateString('en-IN')} {createdDate.toLocaleTimeString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Against Bill:</span>
              <span className="font-bold">{originalOrderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Reason:</span>
              <span className="text-right">{ret.reason}</span>
            </div>
            <div className="flex justify-between">
              <span>Refund Mode:</span>
              <span>{REFUND_MODE_LABELS[ret.refundMode] ?? ret.refundMode}</span>
            </div>

            <div className="my-2 border-t border-dashed border-black" />

            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-1 font-bold">
              <span>Item</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Rate</span>
              <span className="text-right">Amt</span>
            </div>
            <div className="my-1 border-t border-dashed border-black" />
            {ret.items.map((item) => (
              <div key={item.id} className="grid grid-cols-[1fr_auto_auto_auto] gap-x-1">
                <span className="truncate">{displayNameSnapshot(item.orderItem.nameSnapshot)}</span>
                <span className="text-right">{formatQty(item.qty)}</span>
                <span className="text-right">{formatMoney(Math.round(item.lineAmount / Number(item.qty)))}</span>
                <span className="text-right">{formatMoney(item.lineAmount)}</span>
              </div>
            ))}

            <div className="my-2 border-t-2 border-black" />

            <div className="flex justify-between text-sm font-bold">
              <span>REFUND TOTAL</span>
              <span>Rs. {formatMoney(ret.refundAmount)}</span>
            </div>

            <div className="my-2 border-t border-dashed border-black" />
            <div className="text-center">Goods once sold, returned as per store policy.</div>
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
            Print
          </button>
        </div>
      </div>
    </div>
  );
}
