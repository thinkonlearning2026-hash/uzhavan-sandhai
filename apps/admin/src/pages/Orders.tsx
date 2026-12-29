import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { useMainStore } from '../lib/useStore';
import { Order, OrderStatus, Rider } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from '../components/ui';
import { formatDate, formatPaise } from '../lib/format';

const TABS: { label: string; value: OrderStatus | 'ALL' }[] = [
  { label: 'All', value: 'ALL' },
  { label: 'Placed', value: 'PLACED' },
  { label: 'Confirmed', value: 'CONFIRMED' },
  { label: 'Packed', value: 'PACKED' },
  { label: 'Out for Delivery', value: 'OUT_FOR_DELIVERY' },
  { label: 'Delivered', value: 'DELIVERED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: 'Placed',
  CONFIRMED: 'Confirmed',
  PACKED: 'Packed',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

const NEW_ORDER_POLL_MS = 15000;

// A two-tone "ding-dong" so a new online order doesn't get missed while
// staff are packing something else — synthesized with Web Audio instead
// of a bundled audio file, since it's a tiny app and this needs no asset.
function playNewOrderSound() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [880, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.25, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  } catch {
    // Browser blocked audio (no user interaction yet) or no Web Audio
    // support — not worth surfacing an error for a notification sound.
  }
}

export default function Orders() {
  const { store } = useMainStore();
  const [tab, setTab] = useState<OrderStatus | 'ALL'>('ALL');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');

  const filteredOrders = useMemo(() => {
    if (!orders) return orders;
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.number.toLowerCase().includes(q) ||
        (o.customer?.name ?? '').toLowerCase().includes(q) ||
        (o.customer?.phone ?? '').includes(q),
    );
  }, [orders, query]);

  async function load() {
    if (!store) return;
    setLoading(true);
    setError(null);
    try {
      const params: any = { storeId: store.id };
      if (tab !== 'ALL') params.status = tab;
      const [ordersRes, ridersRes] = await Promise.all([
        api.get<Order[]>('/orders', { params }),
        api.get<Rider[]>('/riders', { params: { storeId: store.id } }),
      ]);
      setOrders(ordersRes.data);
      setRiders(ridersRes.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load orders'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id, tab]);

  // Watches for new online orders in the background (independent of
  // whichever status tab is currently open) and plays a sound the moment
  // one shows up, so staff get an audible cue to go check and pack it
  // instead of needing to keep refreshing the page themselves.
  // Tracked by placedAt rather than status — a COD order starts life
  // already CONFIRMED (skipping PLACED entirely, see orders.service.ts),
  // so watching for status === 'PLACED' would miss most real orders.
  // "Newer than the last one we saw" catches every online order exactly
  // once, regardless of which status it's created into.
  const lastSeenPlacedAtRef = useRef<string | null>(null);
  useEffect(() => {
    if (!store) return;
    let active = true;
    async function poll() {
      try {
        const res = await api.get<Order[]>('/orders', { params: { storeId: store!.id } });
        if (!active) return;
        const online = res.data.filter((o) => o.source === 'ONLINE');
        if (online.length === 0) return;
        const latest = online.reduce((max, o) => (o.placedAt > max ? o.placedAt : max), online[0].placedAt);
        if (lastSeenPlacedAtRef.current && latest > lastSeenPlacedAtRef.current) {
          playNewOrderSound();
        }
        if (!lastSeenPlacedAtRef.current || latest > lastSeenPlacedAtRef.current) {
          lastSeenPlacedAtRef.current = latest;
        }
      } catch {
        // A failed background poll isn't worth surfacing as a page error.
      }
    }
    poll();
    const interval = setInterval(poll, NEW_ORDER_POLL_MS);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [store?.id]);

  async function refreshSelected(id: string) {
    const res = await api.get<Order>(`/orders/${id}`);
    setSelected(res.data);
  }

  async function handleStatusChange(order: Order, status: OrderStatus) {
    setActionError(null);
    setBusy(true);
    try {
      await api.patch(`/orders/${order.id}/status`, { status });
      await refreshSelected(order.id);
      await load();
    } catch (err) {
      setActionError(apiErrorMessage(err, 'Could not update status'));
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignRider(order: Order, riderId: string) {
    if (!riderId) return;
    setActionError(null);
    setBusy(true);
    try {
      await api.patch(`/orders/${order.id}/assign-rider`, { riderId });
      await refreshSelected(order.id);
      await load();
    } catch (err) {
      setActionError(apiErrorMessage(err, 'Could not assign rider'));
    } finally {
      setBusy(false);
    }
  }

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of orders ?? []) counts[o.status] = (counts[o.status] ?? 0) + 1;
    return counts;
  }, [orders]);

  return (
    <div>
      <PageHeader title="Orders" subtitle="Manage order status and rider assignment" />

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
              tab === t.value
                ? 'bg-brand-600 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {t.label}
            {t.value !== 'ALL' && tabCounts[t.value] ? (
              <span className="ml-1.5 opacity-80">({tabCounts[t.value]})</span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="mb-4 max-w-sm">
        <Input
          placeholder="Search by order number, customer name or phone…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : !orders || orders.length === 0 ? (
          <EmptyState message="No orders found for this filter." />
        ) : !filteredOrders || filteredOrders.length === 0 ? (
          <EmptyState message="No orders match your search." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Placed</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60">
                    <td className="px-4 py-3 font-medium text-gray-800">{o.number}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {o.customer?.name || o.customer?.phone || '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{o.items.length} items</td>
                    <td className="px-4 py-3 text-gray-500">{formatDate(o.placedAt)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={o.paymentStatus}>{o.paymentMethod}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={o.status}>{STATUS_LABEL[o.status]}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-gray-800">
                      {formatPaise(o.total)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => {
                          setActionError(null);
                          refreshSelected(o.id);
                        }}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Order ${selected.number}` : ''}
        wide
      >
        {selected && (
          <div className="space-y-5">
            {actionError && <ErrorBanner message={actionError} />}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone={selected.status}>{STATUS_LABEL[selected.status]}</Badge>
              <div className="text-sm text-gray-500">{formatDate(selected.placedAt)}</div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase text-gray-400">Customer</h3>
                <p className="text-sm text-gray-700">
                  {selected.customer?.name || '—'} · {selected.customer?.phone || '—'}
                </p>
              </div>
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase text-gray-400">Payment</h3>
                <p className="text-sm text-gray-700">
                  {selected.paymentMethod} ·{' '}
                  <Badge tone={selected.paymentStatus}>{selected.paymentStatus}</Badge>
                </p>
              </div>
            </div>

            {selected.address && (
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase text-gray-400">
                  Delivery address
                </h3>
                <p className="text-sm text-gray-700">
                  {selected.address.line1}
                  {selected.address.line2 ? `, ${selected.address.line2}` : ''}
                  {selected.address.landmark ? ` (${selected.address.landmark})` : ''}
                  , {selected.address.city} - {selected.address.pincode}
                </p>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase text-gray-400">Items</h3>
              <div className="overflow-hidden rounded-lg border border-gray-100">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-xs uppercase text-gray-400">
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2 text-right">Qty</th>
                      <th className="px-3 py-2 text-right">Unit Price</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.items.map((item) => (
                      <tr key={item.id} className="border-t border-gray-50">
                        <td className="px-3 py-2">{item.nameSnapshot}</td>
                        <td className="px-3 py-2 text-right">{item.qty}</td>
                        <td className="px-3 py-2 text-right">{formatPaise(item.unitPrice)}</td>
                        <td className="px-3 py-2 text-right">{formatPaise(item.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 ml-auto max-w-xs space-y-1 text-sm">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span>
                  <span>{formatPaise(selected.subtotal)}</span>
                </div>
                {selected.discount > 0 && (
                  <div className="flex justify-between text-gray-500">
                    <span>Discount</span>
                    <span>-{formatPaise(selected.discount, true)}</span>
                  </div>
                )}
                {selected.negotiatedDiscount > 0 && (
                  <div className="text-right text-xs text-gray-500">
                    {formatPaise(selected.negotiatedDiscount, true)} of it bargained at the counter
                  </div>
                )}
                <div className="flex justify-between text-gray-500">
                  <span>Delivery fee</span>
                  <span>{formatPaise(selected.deliveryFee)}</span>
                </div>
                <div className="flex justify-between border-t border-gray-100 pt-1 font-semibold text-gray-800">
                  <span>Total</span>
                  <span>{formatPaise(selected.total)}</span>
                </div>
              </div>
            </div>

            {selected.source === 'ONLINE' && (
              <div className="rounded-lg border border-gray-100 bg-gray-50 p-4">
                <h3 className="mb-2 text-xs font-semibold uppercase text-gray-400">
                  Rider assignment
                </h3>
                {selected.delivery?.rider ? (
                  <p className="text-sm text-gray-700">
                    Assigned to{' '}
                    <span className="font-medium">
                      {selected.delivery.rider.user.name || selected.delivery.rider.user.phone}
                    </span>
                  </p>
                ) : (
                  <p className="mb-2 text-sm text-gray-500">No rider assigned yet.</p>
                )}
                {['CONFIRMED', 'PACKED'].includes(selected.status) && (
                  <Select
                    defaultValue=""
                    disabled={busy}
                    onChange={(e) => handleAssignRider(selected, e.target.value)}
                  >
                    <option value="" disabled>
                      {selected.delivery?.rider ? 'Reassign rider…' : 'Assign a rider…'}
                    </option>
                    {riders.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.user.name || r.user.phone} {r.isOnline ? '(online)' : '(offline)'}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
              {NEXT_STATUS[selected.status].map((next) => (
                <Button
                  key={next}
                  variant={next === 'CANCELLED' ? 'danger' : 'primary'}
                  disabled={busy}
                  onClick={() => handleStatusChange(selected, next)}
                  title={
                    next === 'OUT_FOR_DELIVERY' && !selected.delivery?.riderId
                      ? 'Assign a rider first'
                      : undefined
                  }
                >
                  Mark as {STATUS_LABEL[next]}
                </Button>
              ))}
              {NEXT_STATUS[selected.status].length === 0 && (
                <p className="text-sm text-gray-400">This order is in a final state.</p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
