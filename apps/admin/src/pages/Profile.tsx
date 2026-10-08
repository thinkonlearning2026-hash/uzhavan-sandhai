import React, { useState } from 'react';
import { api, apiErrorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Button, Card, ErrorBanner, Input, PageHeader } from '../components/ui';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await api.patch('/auth/me', {
        name: name.trim() || undefined,
        email: email.trim() || undefined,
      });
      updateUser({ name: res.data.name, email: res.data.email });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="Profile" subtitle="Your account details" />

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <Card className="max-w-lg space-y-4 p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-xl font-semibold text-brand-700">
            {(user?.name || user?.phone || '?').slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="text-sm text-gray-400">Phone number</div>
            <div className="font-medium text-gray-800">+91 {user?.phone}</div>
          </div>
        </div>

        <div className="border-t border-gray-100 pt-4">
          <div className="mb-1 text-sm text-gray-400">Role</div>
          <div className="font-medium text-gray-800">{user?.role}</div>
        </div>

        <div className="space-y-3 border-t border-gray-100 pt-4">
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          <Input
            label="Email (optional)"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-gray-100 pt-4">
          {saved && <span className="text-sm text-brand-600">Saved ✓</span>}
          <Button onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
