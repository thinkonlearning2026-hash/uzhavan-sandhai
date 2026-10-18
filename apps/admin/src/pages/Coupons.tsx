import React, { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { Coupon } from '../lib/types';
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
import { formatDateOnly, formatPaise } from '../lib/format';

type DiscountType = 'PERCENT' | 'FLAT';

function CouponForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    code: '',
    type: 'PERCENT' as DiscountType,
    percentOff: '10',
    flatOff: '',
    maxDiscount: '',
    minOrder: '',
    validFrom: today,
    validTo: today,
    usageLimit: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!form.code.trim()) {
      setError('Coupon code is required');
      return;
    }
    if (!form.validFrom || !form.validTo) {
      setError('Valid from/to dates are required');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post('/coupons', {
        code: form.code.trim(),
        percentOff: form.type === 'PERCENT' && form.percentOff ? Number(form.percentOff) : undefined,
        flatOff: form.type === 'FLAT' && form.flatOff ? Math.round(Number(form.flatOff) * 100) : undefined,
        maxDiscount: form.maxDiscount ? Math.round(Number(form.maxDiscount) * 100) : undefined,
        minOrder: form.minOrder ? Math.round(Number(form.minOrder) * 100) : undefined,
        validFrom: new Date(form.validFrom).toISOString(),
        validTo: new Date(form.validTo).toISOString(),
        usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to create coupon'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <ErrorBanner message={error} />}
      <Input
        label="Coupon code"
        placeholder="e.g. FRESH20"
        value={form.code}
        onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
      />

      <div>
        <span className="mb-1 block text-sm font-medium text-gray-700">Discount type</span>
        <div className="flex gap-4 text-sm text-gray-700">
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              checked={form.type === 'PERCENT'}
              onChange={() => setForm({ ...form, type: 'PERCENT' })}
            />
            Percentage off
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="radio"
              checked={form.type === 'FLAT'}
              onChange={() => setForm({ ...form, type: 'FLAT' })}
            />
            Flat amount off
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {form.type === 'PERCENT' ? (
          <Input
            label="Percent off (%)"
            type="number"
            value={form.percentOff}
            onChange={(e) => setForm({ ...form, percentOff: e.target.value })}
          />
        ) : (
          <Input
            label="Flat off (₹)"
            type="number"
            value={form.flatOff}
            onChange={(e) => setForm({ ...form, flatOff: e.target.value })}
          />
        )}
        <Input
          label="Max discount (₹, optional)"
          type="number"
          value={form.maxDiscount}
          onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
        />
        <Input
          label="Min order value (₹, optional)"
          type="number"
          value={form.minOrder}
          onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
        />
        <Input
          label="Usage limit (optional)"
          type="number"
          value={form.usageLimit}
          onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
        />
        <Input
          label="Valid from"
          type="date"
          value={form.validFrom}
          onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
        />
        <Input
          label="Valid to"
          type="date"
          value={form.validTo}
          onChange={(e) => setForm({ ...form, validTo: e.target.value })}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={saving}>
          {saving ? 'Creating…' : 'Create coupon'}
        </Button>
      </div>
    </div>
  );
}

export default function Coupons() {
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const filtered = useMemo(() => {
    if (!coupons) return coupons;
    return coupons.filter((c) => {
      if (statusFilter === 'ACTIVE' && !c.isActive) return false;
      if (statusFilter === 'INACTIVE' && c.isActive) return false;
      return c.code.toLowerCase().includes(query.trim().toLowerCase());
    });
  }, [coupons, query, statusFilter]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Coupon[]>('/coupons');
      setCoupons(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load coupons'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleActive(c: Coupon) {
    try {
      await api.patch(`/coupons/${c.id}`, { isActive: !c.isActive });
      load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to update coupon'));
    }
  }

  return (
    <div>
      <PageHeader
        title="Coupons"
        subtitle="Discount codes available at checkout"
        actions={<Button onClick={() => setFormOpen(true)}>+ Create Coupon</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="max-w-sm flex-1">
          <Input
            placeholder="Search by code…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                statusFilter === s
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {s === 'ALL' ? 'All' : s === 'ACTIVE' ? 'Active' : 'Inactive'}
            </button>
          ))}
        </div>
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
        ) : !coupons || coupons.length === 0 ? (
          <EmptyState message="No coupons yet." />
        ) : !filtered || filtered.length === 0 ? (
          <EmptyState message="No coupons match your search/filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs uppercase text-gray-400">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Min order</th>
                  <th className="px-4 py-3">Validity</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-3 font-medium text-gray-800">{c.code}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {c.percentOff ? `${c.percentOff}% off` : c.flatOff ? `${formatPaise(c.flatOff)} off` : '—'}
                      {c.maxDiscount ? ` (max ${formatPaise(c.maxDiscount)})` : ''}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{formatPaise(c.minOrder)}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {formatDateOnly(c.validFrom)} – {formatDateOnly(c.validTo)}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={c.isActive ? 'ACTIVE' : 'INACTIVE'}>
                        {c.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => toggleActive(c)}>
                        {c.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Create Coupon">
        <CouponForm onClose={() => setFormOpen(false)} onSaved={load} />
      </Modal>
    </div>
  );
}
