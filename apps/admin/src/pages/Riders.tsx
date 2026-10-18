import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { useMainStore } from '../lib/useStore';
import { Rider, RiderDetail } from '../lib/types';
import { formatDate, formatPaise } from '../lib/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  Modal,
  PageHeader,
  Spinner,
} from '../components/ui';

export default function Riders() {
  const { store } = useMainStore();
  const [riders, setRiders] = useState<Rider[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [query, setQuery] = useState('');

  const filteredRiders = useMemo(() => {
    if (!riders) return riders;
    const q = query.trim().toLowerCase();
    if (!q) return riders;
    return riders.filter(
      (r) =>
        (r.user.name ?? '').toLowerCase().includes(q) ||
        r.user.phone.includes(q) ||
        (r.vehicle ?? '').toLowerCase().includes(q),
    );
  }, [riders, query]);

  const [selectedRiderId, setSelectedRiderId] = useState<string | null>(null);
  const [detail, setDetail] = useState<RiderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  async function openRider(riderId: string) {
    setSelectedRiderId(riderId);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await api.get<RiderDetail>(`/riders/${riderId}`);
      setDetail(res.data);
    } catch (err) {
      setDetailError(apiErrorMessage(err, 'Failed to load rider details'));
    } finally {
      setDetailLoading(false);
    }
  }

  async function load() {
    if (!store) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Rider[]>('/riders', { params: { storeId: store.id } });
      setRiders(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load riders'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id]);

  async function createRider() {
    if (!store) return;
    const digits = phone.trim();
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setFormError('Enter a valid 10-digit phone number');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/riders', {
        phone: digits,
        storeId: store.id,
        name: name.trim() || undefined,
        vehicle: vehicle || undefined,
      });
      setFormOpen(false);
      setName('');
      setPhone('');
      setVehicle('');
      load();
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Failed to add rider'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Riders"
        subtitle="Delivery fleet for this store"
        actions={<Button onClick={() => setFormOpen(true)}>+ Add Rider</Button>}
      />

      <div className="mb-4 max-w-sm">
        <Input
          placeholder="Search by name, phone or vehicle…"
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
        ) : !riders || riders.length === 0 ? (
          <EmptyState message="No riders yet." />
        ) : !filteredRiders || filteredRiders.length === 0 ? (
          <EmptyState message="No riders match your search." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredRiders.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => openRider(r.id)}
                    className="cursor-pointer border-b border-gray-50 last:border-0 hover:bg-gray-50"
                  >
                    <td className="px-4 py-3 font-medium text-gray-800">{r.user.name || '—'}</td>
                    <td className="px-4 py-3 text-gray-600">{r.user.phone}</td>
                    <td className="px-4 py-3 text-gray-500">{r.vehicle || '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={r.isOnline ? 'ACTIVE' : 'INACTIVE'}>
                        {r.isOnline ? 'Online' : 'Offline'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Add Rider">
        <div className="space-y-4">
          {formError && <ErrorBanner message={formError} />}
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            The rider needs to log in once in the Delivery app first (phone number + the OTP code
            they receive) so their account exists. Then enter the same phone number here.
          </p>
          <Input
            label="Name"
            placeholder="e.g. Ravi Kumar"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Phone number"
            placeholder="9876543210"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          />
          <Input label="Vehicle (optional)" placeholder="e.g. Hero Electric Moped" value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={createRider} disabled={saving}>
              {saving ? 'Adding…' : 'Add rider'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!selectedRiderId}
        onClose={() => setSelectedRiderId(null)}
        title={detail ? detail.rider.user.name || detail.rider.user.phone : 'Rider details'}
        wide
      >
        {detailLoading ? (
          <div className="flex h-32 items-center justify-center">
            <Spinner />
          </div>
        ) : detailError ? (
          <ErrorBanner message={detailError} />
        ) : detail ? (
          <div className="space-y-5">
            <div>
              <div className="text-sm text-gray-600">{detail.rider.user.phone}</div>
              <div className="text-xs text-gray-400">
                Riding since {formatDate(detail.rider.user.createdAt)}
                {detail.rider.vehicle ? ` · ${detail.rider.vehicle}` : ''}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <StatTile label="Assigned" value={detail.stats.totalAssigned} />
              <StatTile label="Delivered" value={detail.stats.totalDelivered} />
              <StatTile label="Cancelled" value={detail.stats.totalCancelled} />
              <StatTile label="Collected" value={formatPaise(detail.stats.totalCollected)} />
            </div>

            <div>
              <div className="mb-2 text-sm font-semibold text-gray-700">Order history</div>
              {detail.deliveries.length === 0 ? (
                <EmptyState message="No deliveries assigned yet." />
              ) : (
                <div className="max-h-80 overflow-y-auto rounded-lg border border-gray-100">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-gray-50 text-xs uppercase text-gray-400">
                      <tr>
                        <th className="px-3 py-2">Order</th>
                        <th className="px-3 py-2">Customer</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                        <th className="px-3 py-2">Placed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.deliveries.map((d) => (
                        <tr key={d.id} className="border-t border-gray-50">
                          <td className="px-3 py-2 font-medium text-gray-800">{d.order.number}</td>
                          <td className="px-3 py-2 text-gray-600">
                            {d.order.customer?.name || d.order.customer?.phone || '—'}
                          </td>
                          <td className="px-3 py-2">
                            <Badge tone={d.order.status}>{d.order.status}</Badge>
                          </td>
                          <td className="px-3 py-2 text-right text-gray-700">
                            {formatPaise(d.order.total)}
                          </td>
                          <td className="px-3 py-2 text-gray-500">{formatDate(d.order.placedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
      <div className="text-lg font-semibold text-gray-800">{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}
