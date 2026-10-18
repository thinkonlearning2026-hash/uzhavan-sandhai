import React, { useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { selectStore, Store, useStores } from '../lib/useStore';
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

function CreateStoreForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => Promise<Store[]>;
}) {
  const [form, setForm] = useState({
    name: '',
    code: '',
    address: '',
    lat: '',
    lng: '',
    serviceRadiusKm: '5',
    phone: '',
    gstin: '',
    fssaiNumber: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!form.name.trim() || !form.code.trim() || !form.address.trim()) {
      setError('Name, a short code, and address are required');
      return;
    }
    if (!form.lat || !form.lng) {
      setError('Latitude and longitude are required — this is how customer addresses get matched to this store');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api.post<Store>('/stores', {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        address: form.address.trim(),
        lat: Number(form.lat),
        lng: Number(form.lng),
        serviceRadiusKm: form.serviceRadiusKm ? Number(form.serviceRadiusKm) : undefined,
        phone: form.phone.trim() || undefined,
        gstin: form.gstin.trim() || undefined,
        fssaiNumber: form.fssaiNumber.trim() || undefined,
      });
      // Refresh the cached store list BEFORE selecting the new store — it
      // isn't in `cachedStores` yet, so selectStore() would silently no-op
      // if called first (fixed after hitting this exact race in testing).
      await onCreated();
      selectStore(res.data.id);
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to create store'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <ErrorBanner message={error} />}
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Store name"
          placeholder="e.g. Ulavan Santhai - Koramangala"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Input
          label="Short code"
          placeholder="e.g. KOR"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
        />
      </div>
      <Input
        label="Address"
        value={form.address}
        onChange={(e) => setForm({ ...form, address: e.target.value })}
      />
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Latitude"
          type="number"
          step="any"
          placeholder="e.g. 12.9352"
          value={form.lat}
          onChange={(e) => setForm({ ...form, lat: e.target.value })}
        />
        <Input
          label="Longitude"
          type="number"
          step="any"
          placeholder="e.g. 77.6245"
          value={form.lng}
          onChange={(e) => setForm({ ...form, lng: e.target.value })}
        />
      </div>
      <p className="-mt-2 text-xs text-gray-400">
        Tip: look up the address on Google Maps, right-click the pin, and copy the coordinates shown.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Service radius (km)"
          type="number"
          step="any"
          value={form.serviceRadiusKm}
          onChange={(e) => setForm({ ...form, serviceRadiusKm: e.target.value })}
        />
        <Input
          label="Phone (optional)"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        <Input
          label="GSTIN (optional)"
          value={form.gstin}
          onChange={(e) => setForm({ ...form, gstin: e.target.value })}
        />
        <Input
          label="FSSAI number (optional)"
          value={form.fssaiNumber}
          onChange={(e) => setForm({ ...form, fssaiNumber: e.target.value })}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={saving}>
          {saving ? 'Creating…' : 'Create store'}
        </Button>
      </div>
    </div>
  );
}

export default function Stores() {
  const { stores, loading, reload } = useStores();
  const [formOpen, setFormOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stores.filter((s) => {
      if (statusFilter === 'OPEN' && !s.isOpen) return false;
      if (statusFilter === 'CLOSED' && s.isOpen) return false;
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q)
      );
    });
  }, [stores, query, statusFilter]);

  return (
    <div>
      <PageHeader
        title="Stores"
        subtitle="Every shop location — switch between them from the header"
        actions={<Button onClick={() => setFormOpen(true)}>+ Add Store</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="max-w-sm flex-1">
          <Input
            placeholder="Search by name, code or address…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          {(['ALL', 'OPEN', 'CLOSED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                statusFilter === s
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {s === 'ALL' ? 'All' : s === 'OPEN' ? 'Open' : 'Closed'}
            </button>
          ))}
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState message="No stores match your search/filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3">Service radius</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-3 font-medium text-gray-800">{s.name}</td>
                    <td className="px-4 py-3 text-gray-500">{s.code}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-gray-500">{s.address}</td>
                    <td className="px-4 py-3 text-gray-500">{s.serviceRadiusKm} km</td>
                    <td className="px-4 py-3">
                      <Badge tone={s.isOpen ? 'ACTIVE' : 'INACTIVE'}>
                        {s.isOpen ? 'Open' : 'Closed'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => selectStore(s.id)}
                      >
                        Manage this store
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Add a new store">
        <CreateStoreForm onClose={() => setFormOpen(false)} onCreated={reload} />
      </Modal>
    </div>
  );
}
