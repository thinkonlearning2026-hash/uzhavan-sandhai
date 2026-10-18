import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, apiErrorMessage, SERVER_ORIGIN } from '../lib/api';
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

function CouponForm({
  coupon,
  onClose,
  onSaved,
}: {
  coupon: Coupon | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    code: coupon?.code ?? '',
    type: (coupon?.flatOff ? 'FLAT' : 'PERCENT') as DiscountType,
    percentOff: coupon?.percentOff ? String(coupon.percentOff) : '10',
    flatOff: coupon?.flatOff ? String(coupon.flatOff / 100) : '',
    maxDiscount: coupon?.maxDiscount ? String(coupon.maxDiscount / 100) : '',
    minOrder: coupon?.minOrder ? String(coupon.minOrder / 100) : '',
    validFrom: coupon ? coupon.validFrom.slice(0, 10) : today,
    validTo: coupon ? coupon.validTo.slice(0, 10) : today,
    usageLimit: coupon?.usageLimit ? String(coupon.usageLimit) : '',
    bannerImageUrl: coupon?.bannerImageUrl ?? '',
    bannerTitle: coupon?.bannerTitle ?? '',
    bannerSubtitle: coupon?.bannerSubtitle ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const data = new FormData();
      data.append('file', file);
      const res = await api.post<{ url: string }>('/uploads/image', data);
      setForm((f) => ({ ...f, bannerImageUrl: res.data.url }));
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to upload image'));
    } finally {
      setUploading(false);
    }
  }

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
      const bannerFields = {
        bannerImageUrl: form.bannerImageUrl || undefined,
        bannerTitle: form.bannerTitle.trim() || undefined,
        bannerSubtitle: form.bannerSubtitle.trim() || undefined,
      };
      if (coupon) {
        await api.patch(`/coupons/${coupon.id}`, {
          minOrder: form.minOrder ? Math.round(Number(form.minOrder) * 100) : undefined,
          validTo: new Date(form.validTo).toISOString(),
          usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
          ...bannerFields,
        });
      } else {
        await api.post('/coupons', {
          code: form.code.trim(),
          percentOff: form.type === 'PERCENT' && form.percentOff ? Number(form.percentOff) : undefined,
          flatOff: form.type === 'FLAT' && form.flatOff ? Math.round(Number(form.flatOff) * 100) : undefined,
          maxDiscount: form.maxDiscount ? Math.round(Number(form.maxDiscount) * 100) : undefined,
          minOrder: form.minOrder ? Math.round(Number(form.minOrder) * 100) : undefined,
          validFrom: new Date(form.validFrom).toISOString(),
          validTo: new Date(form.validTo).toISOString(),
          usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
          ...bannerFields,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, `Failed to ${coupon ? 'update' : 'create'} coupon`));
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
        disabled={!!coupon}
        onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
      />

      {!coupon && (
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
      )}

      <div className="grid grid-cols-2 gap-3">
        {!coupon &&
          (form.type === 'PERCENT' ? (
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
          ))}
        <Input
          label="Max discount (₹, optional)"
          type="number"
          disabled={!!coupon}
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
          disabled={!!coupon}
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

      <div className="border-t border-gray-100 pt-4">
        <h3 className="mb-1 text-sm font-semibold text-gray-800">Launch banner</h3>
        <p className="mb-3 text-xs text-gray-400">
          Shown as a popup when a customer opens the app, while this coupon is active. Leave blank
          to fall back to an auto-generated description of the discount.
        </p>

        <div className="mb-3 flex items-center gap-3">
          {form.bannerImageUrl ? (
            <img
              src={`${SERVER_ORIGIN}${form.bannerImageUrl}`}
              alt="Banner preview"
              className="h-16 w-28 rounded-lg border border-gray-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-28 items-center justify-center rounded-lg border border-dashed border-gray-300 text-xs text-gray-400">
              No photo
            </div>
          )}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={handleImagePick}
            />
            <Button
              type="button"
              variant="secondary"
              className="px-3 py-1.5 text-xs"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? 'Uploading…' : form.bannerImageUrl ? 'Change photo' : 'Add a photo'}
            </Button>
            {form.bannerImageUrl && (
              <button
                type="button"
                className="ml-2 text-xs text-gray-400 hover:text-red-500"
                onClick={() => setForm((f) => ({ ...f, bannerImageUrl: '' }))}
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <Input
            label="Banner title (optional)"
            placeholder="e.g. Diwali Dhamaka Sale!"
            value={form.bannerTitle}
            onChange={(e) => setForm({ ...form, bannerTitle: e.target.value })}
          />
          <Input
            label="Banner subtitle (optional)"
            placeholder="e.g. Flat 20% off on your first order"
            value={form.bannerSubtitle}
            onChange={(e) => setForm({ ...form, bannerSubtitle: e.target.value })}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={saving || uploading}>
          {saving ? 'Saving…' : coupon ? 'Save changes' : 'Create coupon'}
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
  const [editing, setEditing] = useState<Coupon | null>(null);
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
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + Create Coupon
          </Button>
        }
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
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="secondary"
                          className="px-3 py-1.5 text-xs"
                          onClick={() => {
                            setEditing(c);
                            setFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => toggleActive(c)}>
                          {c.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.code}` : 'Create Coupon'}
      >
        <CouponForm coupon={editing} onClose={() => setFormOpen(false)} onSaved={load} />
      </Modal>
    </div>
  );
}
