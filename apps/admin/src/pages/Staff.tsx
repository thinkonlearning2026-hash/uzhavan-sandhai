import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useMainStore } from '../lib/useStore';
import { StaffMember, StaffRole } from '../lib/types';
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
import { formatDateOnly, formatPaise } from '../lib/format';

interface StaffActivityRow {
  staffId: string;
  name: string | null;
  phone: string;
  orders: number;
  amount: number;
}

type ActivityRange = 'today' | 'week';

export default function Staff() {
  const { store } = useMainStore();
  const { user } = useAuth();
  const [posCode, setPosCode] = useState<{ phone: string; code: string } | null>(null);
  const [makingCode, setMakingCode] = useState(false);
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('STAFF');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [activityRange, setActivityRange] = useState<ActivityRange>('today');
  const [activity, setActivity] = useState<StaffActivityRow[] | null>(null);
  const [activityLoading, setActivityLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | StaffRole>('ALL');

  const filteredStaff = useMemo(() => {
    if (!staff) return staff;
    const q = query.trim().toLowerCase();
    return staff.filter((m) => {
      if (roleFilter !== 'ALL' && m.role !== roleFilter) return false;
      return (m.name ?? '').toLowerCase().includes(q) || m.phone.includes(q);
    });
  }, [staff, query, roleFilter]);

  async function load() {
    if (!store) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<StaffMember[]>('/staff', { params: { storeId: store.id } });
      setStaff(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load staff'));
    } finally {
      setLoading(false);
    }
  }

  async function loadActivity() {
    if (!store) return;
    setActivityLoading(true);
    try {
      const days = activityRange === 'today' ? 1 : 7;
      const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
      const res = await api.get<{ staff: StaffActivityRow[] }>('/reports/by-staff', {
        params: { storeId: store.id, from },
      });
      setActivity(res.data.staff);
    } catch {
      setActivity(null);
    } finally {
      setActivityLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id]);

  useEffect(() => {
    loadActivity();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id, activityRange]);

  async function createStaff() {
    if (!store) return;
    const digits = phone.trim();
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setFormError('Enter a valid 10-digit phone number');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/staff', { phone: digits, name: name.trim() || undefined, role, storeId: store.id });
      setFormOpen(false);
      setPhone('');
      setName('');
      setRole('STAFF');
      load();
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Failed to add staff'));
    } finally {
      setSaving(false);
    }
  }

  async function makePosCode(id: string) {
    setMakingCode(true);
    setError(null);
    try {
      const res = await api.post<{ phone: string; code: string }>(`/staff/${id}/login-code`);
      setPosCode(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to make a login code'));
    } finally {
      setMakingCode(false);
    }
  }

  async function toggleActive(member: StaffMember) {
    setTogglingId(member.id);
    setError(null);
    try {
      await api.patch(`/staff/${member.id}`, { isActive: !member.isActive });
      load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to update staff member'));
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Staff"
        subtitle="Counter and back-office accounts for this store"
        actions={
          <div className="flex gap-2">
            {user && (
              <Button variant="secondary" disabled={makingCode} onClick={() => makePosCode(user.id)}>
                My POS login code
              </Button>
            )}
            <Button onClick={() => setFormOpen(true)}>+ Add Staff</Button>
          </div>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <Card className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-800">Counter activity</h3>
            <p className="text-xs text-gray-400">Billing activity per staff member (POS sales only)</p>
          </div>
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1 text-xs">
            <button
              className={`rounded-md px-2.5 py-1 font-medium ${activityRange === 'today' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500'}`}
              onClick={() => setActivityRange('today')}
            >
              Today
            </button>
            <button
              className={`rounded-md px-2.5 py-1 font-medium ${activityRange === 'week' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500'}`}
              onClick={() => setActivityRange('week')}
            >
              Last 7 days
            </button>
          </div>
        </div>
        {activityLoading ? (
          <div className="flex h-16 items-center justify-center">
            <Spinner />
          </div>
        ) : !activity || activity.length === 0 ? (
          <p className="py-3 text-sm text-gray-400">No billing activity in this range yet.</p>
        ) : (
          <div className="divide-y divide-gray-50">
            {activity.map((row) => (
              <div key={row.staffId} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="text-sm font-medium text-gray-800">{row.name || row.phone}</div>
                  <div className="text-xs text-gray-400">{row.orders} order{row.orders === 1 ? '' : 's'}</div>
                </div>
                <div className="text-sm font-semibold text-gray-800">{formatPaise(row.amount)}</div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="max-w-sm flex-1">
          <Input
            placeholder="Search by name or phone…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          {(['ALL', 'STAFF', 'BILLING'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                roleFilter === r
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {r === 'ALL' ? 'All' : r === 'STAFF' ? 'Staff' : 'Billing'}
            </button>
          ))}
        </div>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : !staff || staff.length === 0 ? (
          <EmptyState message="No staff accounts yet." />
        ) : !filteredStaff || filteredStaff.length === 0 ? (
          <EmptyState message="No staff match your search/filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filteredStaff.map((m) => (
                  <tr key={m.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-3 font-medium text-gray-800">{m.name || '—'}</td>
                    <td className="px-4 py-3 text-gray-600">{m.phone}</td>
                    <td className="px-4 py-3">
                      <Badge>{m.role === 'BILLING' ? 'Billing' : 'Staff'}</Badge>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{formatDateOnly(m.createdAt)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={m.isActive ? 'ACTIVE' : 'INACTIVE'}>
                        {m.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {m.isActive && (
                        <Button
                          variant="secondary"
                          className="mr-2 px-3 py-1.5 text-xs"
                          disabled={makingCode}
                          onClick={() => makePosCode(m.id)}
                        >
                          POS login code
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        className="px-3 py-1.5 text-xs"
                        disabled={togglingId === m.id}
                        onClick={() => toggleActive(m)}
                      >
                        {togglingId === m.id ? 'Updating…' : m.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={!!posCode} onClose={() => setPosCode(null)} title="POS login code">
        <p className="text-sm text-gray-600">
          In the POS, enter the phone number <b>{posCode?.phone}</b> and then this code:
        </p>
        <p className="my-5 text-center text-4xl font-bold tracking-[0.3em] text-gray-900">
          {posCode?.code}
        </p>
        <p className="text-xs text-gray-500">
          It works once, for 15 minutes. Give it only to this person. They stay logged in for 30 days.
        </p>
      </Modal>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Add Staff">
        <div className="space-y-4">
          {formError && <ErrorBanner message={formError} />}
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            The person needs to log in once (phone number + OTP) on any Ulavan Santhai app first, so
            their account exists. Then enter the same phone number here to promote them.
          </p>
          <Input
            label="Phone number"
            placeholder="9876543210"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          />
          <Input
            label="Name (optional)"
            placeholder="e.g. Ramesh Kumar"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            <option value="STAFF">Staff</option>
            <option value="BILLING">Billing</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={createStaff} disabled={saving}>
              {saving ? 'Adding…' : 'Add staff'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
