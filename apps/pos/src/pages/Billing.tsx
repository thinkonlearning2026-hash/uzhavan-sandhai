import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { searchCatalog } from '../lib/catalog';
import { formatMoney } from '../lib/money';
import { displayName } from '../lib/names';
import { useStore } from '../lib/store';
import { useScale } from '../lib/scale';
import type { CreatePosOrderResponse, Order, PaymentMethod, SearchableItem } from '../lib/types';
import ReceiptPreview from '../components/ReceiptPreview';

interface BillLine {
  key: string; // variantId
  product: SearchableItem['product'];
  variant: SearchableItem['variant'];
  // Weighed lines (vegetables/fruits) are entered as a weight in kg, not a
  // pack count — qty below is derived from it. Packaged lines (fixed sizes
  // like milk's 1L/500ml, which can't be changed) use qty directly, same
  // as before.
  weightKg?: number;
  qty: number;
}

// A bill set aside mid-sale (e.g. the customer forgot their wallet) so the
// cashier can serve the next person and come back to it later. Kept in
// localStorage, not just React state, so it survives an accidental reload
// of this screen too.
interface ParkedBill {
  id: string;
  parkedAt: string;
  lines: BillLine[];
  customerPhone: string;
  customerName: string;
  customerAddress: string;
  payment: PaymentMethod;
  agreed?: AgreedAmount | null; // absent on bills parked by older versions
}

// The price settled on with a customer who bargained. Tied to the bill total
// it was agreed against, so adding or changing an item afterwards drops it
// instead of quietly giving the new item away for free.
interface AgreedAmount {
  text: string; // rupees, as typed
  forSubtotal: number; // paise
}

const PARKED_BILLS_KEY = 'pos.parkedBills';

function loadParkedBills(): ParkedBill[] {
  try {
    const raw = localStorage.getItem(PARKED_BILLS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

const PHONE_REGEX = /^[6-9]\d{9}$/;

const PAYMENT_OPTIONS: { label: string; value: PaymentMethod; key: string }[] = [
  { label: 'Cash', value: 'CASH', key: 'F7' },
  { label: 'UPI', value: 'UPI_COUNTER', key: 'F8' },
  { label: 'Card', value: 'CARD_COUNTER', key: 'F9' },
];

// How many pack-units of the line's variant the entered weight/qty works
// out to — this is what actually gets billed and sent to the backend. For
// a weighed line, e.g. 0.75kg against a "1kg" anchor variant, this is 0.75.
function effectiveQty(line: BillLine): number {
  if (line.weightKg !== undefined) {
    return line.weightKg / Number(line.variant.unitQty);
  }
  return line.qty;
}

function lineAmount(line: BillLine): number {
  return Math.round(line.variant.price * effectiveQty(line));
}

function perKgRate(variant: SearchableItem['variant']): number {
  return variant.price / Number(variant.unitQty);
}

export default function Billing() {
  const { store, loading: storeLoading, error: storeError } = useStore();
  const scale = useScale();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchableItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searching, setSearching] = useState(false);
  const [lines, setLines] = useState<BillLine[]>([]);
  const [payment, setPayment] = useState<PaymentMethod>('CASH');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  // Cash handed over by the customer (rupees, as typed) — only used to work
  // out the change to give back; the server never sees it.
  const [cashGiven, setCashGiven] = useState('');
  const [agreed, setAgreed] = useState<AgreedAmount | null>(null);

  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  // Tracks whether the typed number matched someone already in the
  // system, purely to show the cashier a "Welcome back" hint — it
  // doesn't gate anything, a new number just becomes a new customer.
  const [existingCustomer, setExistingCustomer] = useState(false);

  const [parkedBills, setParkedBills] = useState<ParkedBill[]>(loadParkedBills);
  const [parkedOpen, setParkedOpen] = useState(false);
  const [favorites, setFavorites] = useState<SearchableItem[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const customerPhoneRef = useRef<HTMLInputElement>(null);
  const cashGivenRef = useRef<HTMLInputElement>(null);
  const agreedRef = useRef<HTMLInputElement>(null);
  const customerNameRef = useRef<HTMLInputElement>(null);
  const customerAddressRef = useRef<HTMLTextAreaElement>(null);
  const debounceRef = useRef<number | undefined>(undefined);
  const customerLookupRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    localStorage.setItem(PARKED_BILLS_KEY, JSON.stringify(parkedBills));
  }, [parkedBills]);

  // Best-sellers for one-tap add — only worth fetching once the store is
  // known, and only needs to refresh on mount (sales patterns don't shift
  // minute to minute).
  useEffect(() => {
    if (!store) return;
    api
      .get<(SearchableItem['variant'] & { product: SearchableItem['product'] })[]>(
        `/catalog/favorites?storeId=${store.id}`,
      )
      .then((rows) => setFavorites(rows.map((v) => ({ variant: v, product: v.product }))))
      .catch(() => setFavorites([]));
  }, [store]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Refocus the search box whenever the receipt preview closes, or a sale
  // completes, so the cashier can go straight into the next bill.
  useEffect(() => {
    if (!completedOrder) inputRef.current?.focus();
  }, [completedOrder]);

  useEffect(() => {
    if (!store) return;
    window.clearTimeout(debounceRef.current);
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSelectedIndex(0);
      return;
    }
    setSearching(true);
    debounceRef.current = window.setTimeout(async () => {
      try {
        const items = await searchCatalog(q, store.id);
        setResults(items);
        setSelectedIndex(0);
      } catch (err) {
        setResults([]);
        setSelectedIndex(0);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => window.clearTimeout(debounceRef.current);
  }, [query, store]);

  // Looks up the number as soon as it's a complete 10-digit phone, so a
  // repeat customer's name/address fill in on their own instead of the
  // cashier having to ask every single visit.
  useEffect(() => {
    window.clearTimeout(customerLookupRef.current);
    setExistingCustomer(false);
    if (!PHONE_REGEX.test(customerPhone)) return;
    customerLookupRef.current = window.setTimeout(async () => {
      try {
        const found = await api.get<{ name: string | null; phone: string; address: string | null } | null>(
          `/pos/customers/lookup?phone=${customerPhone}`,
        );
        if (found) {
          setExistingCustomer(true);
          // Only fills in what the cashier hasn't already typed — avoids
          // clobbering a fresh edit with the old saved value.
          if (found.name) setCustomerName((prev) => (prev.trim() ? prev : found.name!));
          if (found.address) setCustomerAddress((prev) => (prev.trim() ? prev : found.address!));
        }
      } catch {
        // Non-fatal — the cashier can still bill using freshly typed details.
      }
    }, 300);
    return () => window.clearTimeout(customerLookupRef.current);
  }, [customerPhone]);

  // Function-key shortcuts for a busy counter — the cashier shouldn't have
  // to reach for the mouse between every item and payment.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (completedOrder) return; // the receipt preview handles its own keys
      switch (e.key) {
        case 'F1':
          e.preventDefault();
          agreedRef.current?.focus();
          agreedRef.current?.select();
          break;
        case 'F2':
          e.preventDefault();
          customerPhoneRef.current?.focus();
          break;
        case 'F6':
          e.preventDefault();
          inputRef.current?.focus();
          break;
        case 'F3':
          e.preventDefault();
          cashGivenRef.current?.focus();
          cashGivenRef.current?.select();
          break;
        case 'F4':
          e.preventDefault();
          clearBill();
          break;
        case 'F7':
          e.preventDefault();
          setPayment('CASH');
          break;
        case 'F8':
          e.preventDefault();
          setPayment('UPI_COUNTER');
          break;
        case 'F9':
          e.preventDefault();
          setPayment('CARD_COUNTER');
          break;
        case 'F10':
          e.preventDefault();
          handleSaveAndPrint();
          break;
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function addItem(item: SearchableItem) {
    setLines((prev) => {
      const existing = prev.find((l) => l.key === item.variant.id);
      if (existing) {
        // A weighed line already on the bill — nothing to increment, the
        // cashier edits the weight box directly. Just leave it as is.
        if (item.variant.isWeighed) return prev;
        return prev.map((l) =>
          l.key === item.variant.id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      const line: BillLine = { key: item.variant.id, product: item.product, variant: item.variant, qty: 1 };
      // Starts at 0kg deliberately, not a default weight — an un-entered
      // weight should be obvious and block checkout, not silently bill a
      // guessed amount.
      if (item.variant.isWeighed) line.weightKg = 0;
      return [...prev, line];
    });
    setQuery('');
    setResults([]);
    setError(null);
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (results.length > 0) {
        addItem(results[Math.min(selectedIndex, results.length - 1)]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setSelectedIndex((i) => Math.max(i - 1, 0));
      }
    } else if (e.key === 'Escape') {
      setQuery('');
      setResults([]);
    }
  }

  function updateQty(key: string, qty: number) {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, qty: Math.max(0.001, qty) } : l)),
    );
  }

  function updateWeight(key: string, kg: number) {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, weightKg: Math.max(0, kg) } : l)),
    );
  }

  function removeLine(key: string) {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }

  function clearBill() {
    setCashGiven('');
    setAgreed(null);
    setLines([]);
    setError(null);
    setCustomerPhone('');
    setCustomerName('');
    setCustomerAddress('');
    setExistingCustomer(false);
  }

  function parkBill() {
    if (lines.length === 0) return;
    const parked: ParkedBill = {
      id: `${Date.now()}`,
      parkedAt: new Date().toISOString(),
      lines,
      customerPhone,
      customerName,
      customerAddress,
      payment,
      agreed,
    };
    setParkedBills((prev) => [...prev, parked]);
    setCashGiven('');
    setAgreed(null);
    setLines([]);
    setCustomerPhone('');
    setCustomerName('');
    setCustomerAddress('');
    setExistingCustomer(false);
    setPayment('CASH');
    setError(null);
  }

  function resumeParkedBill(id: string) {
    const bill = parkedBills.find((b) => b.id === id);
    if (!bill) return;
    if (lines.length > 0 && !window.confirm('This replaces the bill you’re currently working on. Continue?')) {
      return;
    }
    setLines(bill.lines);
    setCustomerPhone(bill.customerPhone);
    setCustomerName(bill.customerName);
    setCustomerAddress(bill.customerAddress);
    setPayment(bill.payment);
    setCashGiven('');
    setAgreed(bill.agreed ?? null);
    setParkedBills((prev) => prev.filter((b) => b.id !== id));
    setParkedOpen(false);
    setError(null);
  }

  function discardParkedBill(id: string) {
    if (!window.confirm('Discard this parked bill? This can’t be undone.')) return;
    setParkedBills((prev) => prev.filter((b) => b.id !== id));
  }

  const subtotal = useMemo(() => lines.reduce((sum, l) => sum + lineAmount(l), 0), [lines]);

  // What the customer actually pays: the agreed amount if they bargained,
  // otherwise the full bill.
  const agreedStale = agreed !== null && agreed.text.trim() !== '' && agreed.forSubtotal !== subtotal;
  const agreedText = agreed && !agreedStale ? agreed.text : '';
  const agreedPaise = agreedText.trim() === '' ? null : Math.round(parseFloat(agreedText) * 100);
  const agreedInvalid =
    agreedPaise !== null && !(Number.isFinite(agreedPaise) && agreedPaise > 0 && agreedPaise <= subtotal);
  const total = agreedPaise !== null && !agreedInvalid ? agreedPaise : subtotal;
  const reduced = subtotal - total;

  function setAgreedPaise(paise: number) {
    setAgreed({ text: String(paise / 100), forSubtotal: subtotal });
  }

  const givenPaise = cashGiven.trim() === '' ? null : Math.round(parseFloat(cashGiven) * 100);
  const cashEntered = payment === 'CASH' && givenPaise !== null && Number.isFinite(givenPaise);
  const changePaise = cashEntered ? givenPaise! - total : 0;
  const cashShort = cashEntered && changePaise < 0;

  const unweighedLine = lines.find((l) => l.weightKg !== undefined && l.weightKg <= 0);

  const phoneValid = PHONE_REGEX.test(customerPhone);
  const nameValid = customerName.trim().length > 0;
  const addressValid = customerAddress.trim().length > 0;
  const customerValid = phoneValid && nameValid && addressValid;

  async function handleSaveAndPrint() {
    if (!store || lines.length === 0 || saving) return;
    if (unweighedLine) {
      setError(`Enter a weight for ${displayName(unweighedLine.product.name)} before saving.`);
      return;
    }
    if (!phoneValid) {
      setError('Enter the customer’s 10-digit mobile number before saving the bill.');
      customerPhoneRef.current?.focus();
      return;
    }
    if (!nameValid) {
      setError('Enter the customer’s name before saving the bill.');
      return;
    }
    if (!addressValid) {
      setError('Enter the customer’s address before saving the bill.');
      return;
    }
    if (agreedInvalid) {
      setError(`The agreed amount must be between Rs. 0.01 and Rs. ${formatMoney(subtotal)}.`);
      agreedRef.current?.focus();
      return;
    }
    if (cashShort) {
      setError(`Cash given is Rs. ${formatMoney(-changePaise)} short of the total.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api.post<CreatePosOrderResponse>('/pos/orders', {
        storeId: store.id,
        paymentMethod: payment,
        items: lines.map((l) => ({ variantId: l.variant.id, qty: effectiveQty(l) })),
        customerPhone,
        customerName: customerName.trim(),
        customerAddress: customerAddress.trim(),
        ...(reduced > 0 && { finalAmount: total }),
      });
      // A server that hasn't been updated yet ignores the agreed amount and
      // bills in full — the cashier has to know before taking the money.
      if (reduced > 0 && res.order.total !== total) {
        window.alert(
          `This bill was saved at Rs. ${formatMoney(res.order.total)}, not the agreed Rs. ${formatMoney(total)}. The server needs updating before agreed amounts can be used.`,
        );
      }
      setCashGiven('');
      setAgreed(null);
      setCompletedOrder(res.order);
      setLines([]);
      setCustomerPhone('');
      setCustomerName('');
      setCustomerAddress('');
      setExistingCustomer(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the bill. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (storeLoading) {
    return <div className="flex h-full items-center justify-center text-slate-500">Loading store...</div>;
  }
  if (storeError || !store) {
    return (
      <div className="flex h-full items-center justify-center text-red-600">
        {storeError ?? 'No store available.'}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b-2 border-slate-200 px-6 py-4">
        <div>
          <h1 className="text-xl font-bold">Billing</h1>
          <p className="text-sm text-slate-500">{store.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              onClick={() => setParkedOpen((o) => !o)}
              disabled={parkedBills.length === 0}
              className="rounded border-2 border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Parked Bills {parkedBills.length > 0 ? `(${parkedBills.length})` : ''}
            </button>
            {parkedOpen && parkedBills.length > 0 && (
              <div className="absolute right-0 z-20 mt-1 max-h-96 w-80 overflow-auto rounded border-2 border-slate-200 bg-white shadow-lg">
                {parkedBills.map((b) => (
                  <div key={b.id} className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <div className="font-semibold">
                        {b.customerName || b.customerPhone || 'Walk-in'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {b.lines.length} item{b.lines.length === 1 ? '' : 's'} ·{' '}
                        {new Date(b.parkedAt).toLocaleTimeString('en-IN')}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => resumeParkedBill(b.id)}
                        className="rounded bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-dark"
                      >
                        Resume
                      </button>
                      <button
                        onClick={() => discardParkedBill(b.id)}
                        className="rounded px-2 py-1.5 text-xs font-bold text-red-500 hover:bg-red-50"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={parkBill}
            disabled={lines.length === 0}
            className="rounded border-2 border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Park Bill
          </button>
          <button
            onClick={clearBill}
            disabled={lines.length === 0}
            className="rounded border-2 border-red-300 px-4 py-2 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
          >
            Clear Bill
            <span className="ml-2 text-xs font-normal opacity-70">[F4]</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 gap-4 overflow-hidden p-4">
        {/* Left: search + items table */}
        <div className="flex min-w-0 flex-[2] flex-col">
          <div className="relative mb-3">
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="[F6] Scan or type item name / barcode / SKU — ↑↓ to pick, Enter to add..."
              className="w-full rounded border-2 border-brand px-4 py-4 text-lg focus:outline-none focus:ring-2 focus:ring-brand"
            />
            {query && (
              <div className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded border-2 border-slate-200 bg-white shadow-lg">
                {searching && <div className="p-3 text-sm text-slate-500">Searching...</div>}
                {!searching && results.length === 0 && (
                  <div className="p-3 text-sm text-slate-500">
                    No matches. Try part of the product name.
                  </div>
                )}
                {results.map((item, idx) => (
                  <button
                    key={item.variant.id}
                    onClick={() => addItem(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`flex w-full items-center justify-between border-b border-slate-100 px-4 py-3 text-left hover:bg-brand-light ${
                      idx === selectedIndex ? 'bg-brand-light/50' : ''
                    }`}
                  >
                    <span>
                      <span className="font-semibold">{displayName(item.product.name)}</span>{' '}
                      <span className="text-sm text-slate-500">
                        {item.variant.isWeighed ? '(weigh to order)' : `(${item.variant.label})`}
                      </span>
                      {idx === selectedIndex && (
                        <span className="ml-2 rounded bg-brand px-1.5 py-0.5 text-xs font-bold text-white">
                          Enter
                        </span>
                      )}
                    </span>
                    <span className="font-mono font-semibold">
                      {item.variant.isWeighed
                        ? `Rs. ${formatMoney(perKgRate(item.variant))}/kg`
                        : `Rs. ${formatMoney(item.variant.price)}`}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {favorites.length > 0 && (
            <div className="mb-3 grid grid-cols-4 gap-2">
              {favorites.map((item) => (
                <button
                  key={item.variant.id}
                  onClick={() => addItem(item)}
                  className="rounded border-2 border-slate-200 bg-white px-2 py-2 text-left hover:border-brand hover:bg-brand-light"
                >
                  <div className="truncate text-xs font-semibold">{displayName(item.product.name)}</div>
                  <div className="font-mono text-xs text-slate-500">
                    {item.variant.isWeighed
                      ? `Rs. ${formatMoney(perKgRate(item.variant))}/kg`
                      : `Rs. ${formatMoney(item.variant.price)}`}
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 overflow-auto rounded border-2 border-slate-200">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-slate-100 text-sm uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2">Qty</th>
                  <th className="px-3 py-2">Rate (Rs.)</th>
                  <th className="px-3 py-2 text-right">Amount (Rs.)</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-10 text-center text-slate-400">
                      No items yet. Scan or search above to start a bill.
                    </td>
                  </tr>
                )}
                {lines.map((line) => {
                  const isUnweighed = line.weightKg !== undefined && line.weightKg <= 0;
                  return (
                  <tr key={line.key} className="border-t border-slate-100">
                    <td className="px-3 py-2">
                      <div className="font-semibold">{displayName(line.product.name)}</div>
                      <div className="text-xs text-slate-500">
                        {line.weightKg !== undefined
                          ? `${effectiveQty(line).toFixed(3)} ${line.variant.unit.toLowerCase()} total`
                          : line.variant.label}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      {line.weightKg !== undefined ? (
                        <div className="flex items-center justify-end gap-1">
                          {scale.connected && scale.weightKg != null && (
                            <button
                              type="button"
                              title={scale.stable ? 'Use the scale\'s current reading' : 'Reading is still settling'}
                              onClick={() => updateWeight(line.key, scale.weightKg!)}
                              className={`rounded border-2 px-2 py-1 text-xs font-semibold ${
                                scale.stable
                                  ? 'border-brand text-brand hover:bg-brand hover:text-white'
                                  : 'border-amber-400 text-amber-600'
                              }`}
                            >
                              {Math.round(scale.weightKg * 1000)}g
                            </button>
                          )}
                          <input
                            type="number"
                            step={0.001}
                            min={0}
                            autoFocus={isUnweighed}
                            value={line.weightKg}
                            onChange={(e) => updateWeight(line.key, parseFloat(e.target.value) || 0)}
                            onKeyDown={(e) => {
                              // One Enter grabs the live scale reading (no
                              // need to reach for the mouse mid-queue) and
                              // jumps back to search — a second Enter there
                              // adds the next item, same as before.
                              if (e.key !== 'Enter') return;
                              e.preventDefault();
                              if (scale.connected && scale.weightKg != null) {
                                updateWeight(line.key, scale.weightKg);
                              }
                              inputRef.current?.focus();
                            }}
                            className={`w-24 rounded border-2 px-2 py-1 text-right focus:border-brand focus:outline-none ${
                              isUnweighed ? 'border-red-400 bg-red-50' : 'border-slate-300'
                            }`}
                          />
                          <span className="text-xs text-slate-500">kg</span>
                        </div>
                      ) : (
                        <input
                          type="number"
                          step={1}
                          min={0.001}
                          value={line.qty}
                          onChange={(e) => updateQty(line.key, parseFloat(e.target.value) || 0)}
                          className="w-24 rounded border-2 border-slate-300 px-2 py-1 text-right focus:border-brand focus:outline-none"
                        />
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {line.weightKg !== undefined
                        ? `${formatMoney(perKgRate(line.variant))}/kg`
                        : formatMoney(line.variant.price)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {formatMoney(lineAmount(line))}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => removeLine(line.key)}
                        className="rounded px-2 py-1 font-bold text-red-500 hover:bg-red-50"
                        aria-label={`Remove ${line.product.name}`}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: totals + payment */}
        <div className="flex w-96 shrink-0 flex-col overflow-hidden rounded border-2 border-slate-200 bg-slate-50 p-4">
          {/* Scrolls when the content is taller than the screen; the Save button below stays pinned. */}
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="mb-4 rounded border-2 border-slate-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">
                Customer details <span className="font-normal text-slate-400">[F2]</span>
              </span>
              {existingCustomer && (
                <span className="rounded bg-brand-light px-2 py-0.5 text-xs font-bold text-brand-dark">
                  Welcome back
                </span>
              )}
            </div>
            <input
              ref={customerPhoneRef}
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="Mobile number"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  customerNameRef.current?.focus();
                }
              }}
              className={`mb-2 w-full rounded border-2 px-3 py-2 focus:outline-none ${
                customerPhone && !phoneValid ? 'border-red-400' : 'border-slate-300 focus:border-brand'
              }`}
            />
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer name"
              ref={customerNameRef}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  customerAddressRef.current?.focus();
                }
              }}
              className="mb-2 w-full rounded border-2 border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            />
            <textarea
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              placeholder="Customer address"
              ref={customerAddressRef}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  inputRef.current?.focus();
                }
              }}
              rows={2}
              className="w-full resize-none rounded border-2 border-slate-300 px-3 py-2 focus:border-brand focus:outline-none"
            />
          </div>

          {lines.length > 0 && (
            <div className="mb-4 rounded border-2 border-slate-200 bg-white p-3">
              <label htmlFor="agreed-amount" className="mb-1 block text-sm font-semibold text-slate-700">
                Agreed amount (Rs.) <span className="font-normal text-slate-400">[F1] if customer bargains</span>
              </label>
              <input
                id="agreed-amount"
                ref={agreedRef}
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={agreedText}
                onChange={(e) => setAgreed({ text: e.target.value, forSubtotal: subtotal })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
                placeholder={(subtotal / 100).toFixed(2)}
                className={`w-full rounded border-2 px-3 py-2 text-right font-mono text-lg focus:outline-none ${
                  agreedInvalid ? 'border-red-400 bg-red-50' : 'border-slate-300 focus:border-brand'
                }`}
              />
              <div className="mt-2 flex flex-wrap gap-1">
                {[1, 5, 10].map((step) => {
                  const rounded = Math.floor(subtotal / (step * 100)) * step * 100;
                  return (
                    <button
                      key={step}
                      type="button"
                      disabled={rounded <= 0 || rounded === subtotal}
                      onClick={() => setAgreedPaise(rounded)}
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40"
                    >
                      Round to {step}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={!agreed}
                  onClick={() => setAgreed(null)}
                  className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40"
                >
                  Full amount
                </button>
              </div>
              {agreedInvalid && (
                <p className="mt-2 text-xs font-semibold text-red-700">
                  Enter an amount up to Rs. {formatMoney(subtotal)}.
                </p>
              )}
              {agreedStale && (
                <p className="mt-2 text-xs font-semibold text-amber-700">
                  The bill changed after Rs. {agreed!.text} was agreed. Enter the new agreed amount.
                </p>
              )}
            </div>
          )}

          {reduced > 0 && (
            <div className="mb-1 space-y-1 text-sm text-slate-600">
              <div className="flex justify-between">
                <span>Bill amount</span>
                <span className="font-mono">Rs. {formatMoney(subtotal)}</span>
              </div>
              <div className="flex justify-between font-semibold text-amber-700">
                <span>Reduced by</span>
                <span className="font-mono">- Rs. {formatMoney(reduced)}</span>
              </div>
            </div>
          )}
          <div className="flex justify-between text-2xl font-bold text-brand-dark">
            <span>Grand Total</span>
            <span className="font-mono">Rs. {formatMoney(total)}</span>
          </div>
          <p className="mb-4 text-xs text-slate-400">
            Estimate — the confirmed total is shown on the receipt after Save &amp; Print.
          </p>

          <div className="mb-2 text-sm font-semibold text-slate-700">Payment method</div>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {PAYMENT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setPayment(opt.value)}
                className={`rounded border-2 py-3 font-bold ${
                  payment === opt.value
                    ? 'border-brand bg-brand text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {opt.label}
                <div className="text-xs font-normal opacity-70">[{opt.key}]</div>
              </button>
            ))}
          </div>

          {payment === 'CASH' && lines.length > 0 && (
            <div className="mb-4 rounded border-2 border-slate-200 bg-white p-3">
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Cash given by customer (Rs.) <span className="font-normal text-slate-400">[F3]</span>
              </label>
              <input
                ref={cashGivenRef}
                onKeyDown={(e) => {
                  // Enter = done typing: leave the box (the change stays on
                  // screen). F3 or a click brings the cursor back to edit it.
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={cashGiven}
                onChange={(e) => setCashGiven(e.target.value)}
                placeholder="0.00"
                className="w-full rounded border-2 border-slate-300 px-3 py-2 text-right font-mono text-lg focus:border-brand focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setCashGiven((total / 100).toFixed(2))}
                  className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-100"
                >
                  Exact
                </button>
                {[50, 100, 200, 500, 2000].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCashGiven(String(n))}
                    className="rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-100"
                  >
                    {n}
                  </button>
                ))}
              </div>
              {cashEntered && (
                <div
                  className={`mt-3 flex items-center justify-between rounded px-3 py-2 text-lg font-bold ${
                    cashShort ? 'bg-red-50 text-red-700' : 'bg-brand-light text-brand-dark'
                  }`}
                >
                  <span>{cashShort ? 'Still to collect' : 'Return to customer'}</span>
                  <span className="font-mono">Rs. {formatMoney(Math.abs(changePaise))}</span>
                </div>
              )}
            </div>
          )}

          </div>

          {error && (
            <div className="mt-3 mb-0 rounded border-2 border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            onClick={handleSaveAndPrint}
            disabled={lines.length === 0 || saving || !!unweighedLine || !customerValid || cashShort || agreedInvalid}
            className="mt-3 w-full shrink-0 rounded bg-brand py-4 text-lg font-bold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {saving ? 'Saving...' : `Save & Print — Rs. ${formatMoney(total)} [F10]`}
          </button>
        </div>
      </div>

      {completedOrder && (
        <ReceiptPreview order={completedOrder} onClose={() => setCompletedOrder(null)} />
      )}
    </div>
  );
}
