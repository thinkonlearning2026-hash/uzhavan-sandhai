import React, { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { useMainStore } from '../lib/useStore';
import { Rider } from '../lib/types';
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
  const [userId, setUserId] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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
    if (!userId.trim()) {
      setFormError('User ID is required');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/riders', { userId: userId.trim(), storeId: store.id, vehicle: vehicle || undefined });
      setFormOpen(false);
      setUserId('');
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
                {riders.map((r) => (
                  <tr key={r.id} className="border-b border-gray-50 last:border-0">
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
            The rider must have logged in at least once via OTP on their phone number first (to
            create their user account) before they can be promoted to a rider here. Ask them to
            log in once on the customer app, then paste their user ID below.
          </p>
          <Input label="User ID" placeholder="e.g. cl9ab..." value={userId} onChange={(e) => setUserId(e.target.value)} />
          <Input label="Vehicle (optional)" placeholder="e.g. Hero Electric Moped" value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={createRider} disabled={saving}>
              {saving ? 'Adding…' : 'Add rider'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
