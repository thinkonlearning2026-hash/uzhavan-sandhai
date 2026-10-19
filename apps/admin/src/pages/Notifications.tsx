import React, { useEffect, useRef, useState } from 'react';
import { api, apiErrorMessage, SERVER_ORIGIN } from '../lib/api';
import { Broadcast, BroadcastAudience, Category } from '../lib/types';
import { useMainStore } from '../lib/useStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  PageHeader,
  Select,
  Spinner,
  Textarea,
} from '../components/ui';

const AUDIENCE_OPTIONS: { value: BroadcastAudience; label: string; hint: string }[] = [
  { value: 'ALL', label: 'All customers', hint: 'Everyone with notifications enabled' },
  { value: 'REPEAT', label: 'Repeat customers', hint: 'Has ordered from us before' },
  { value: 'WINBACK', label: 'Win-back', hint: "Haven't ordered in 30+ days" },
  { value: 'CATEGORY', label: 'By category purchased', hint: 'Bought from a specific category before' },
];

function audienceLabel(a: BroadcastAudience) {
  return AUDIENCE_OPTIONS.find((o) => o.value === a)?.label ?? a;
}

function ComposeForm({ storeId, onSent }: { storeId: string; onSent: () => void }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [audience, setAudience] = useState<BroadcastAudience>('ALL');
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [reach, setReach] = useState<number | null>(null);
  const [reachLoading, setReachLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.get<Category[]>('/catalog/categories').then((res) => {
      setCategories(res.data);
      if (res.data[0]) setCategoryId((c) => c || res.data[0].id);
    });
  }, []);

  useEffect(() => {
    if (audience === 'CATEGORY' && !categoryId) {
      setReach(null);
      return;
    }
    setReachLoading(true);
    const params: Record<string, string> = { storeId, audience };
    if (audience === 'CATEGORY') params.categoryId = categoryId;
    api
      .get<{ count: number }>('/broadcasts/audience-count', { params })
      .then((res) => setReach(res.data.count))
      .catch(() => setReach(null))
      .finally(() => setReachLoading(false));
  }, [storeId, audience, categoryId]);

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
      setImageUrl(res.data.url);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to upload image'));
    } finally {
      setUploading(false);
    }
  }

  async function send() {
    if (!title.trim() || !body.trim()) {
      setError('Title and message are required');
      return;
    }
    if (audience === 'CATEGORY' && !categoryId) {
      setError('Pick a category');
      return;
    }
    setSending(true);
    setError(null);
    try {
      await api.post('/broadcasts', {
        storeId,
        title: title.trim(),
        body: body.trim(),
        imageUrl: imageUrl || undefined,
        audience,
        categoryId: audience === 'CATEGORY' ? categoryId : undefined,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
      });
      setTitle('');
      setBody('');
      setImageUrl('');
      setScheduledAt('');
      onSent();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to send notification'));
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-sm font-semibold text-gray-800">Compose notification</h2>
      {error && <ErrorBanner message={error} />}

      <Input label="Title" placeholder="e.g. Weekend Sale!" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Textarea
        label="Message"
        placeholder="e.g. Flat 20% off on all fruits, today only."
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
      />

      <div>
        <span className="mb-1 block text-sm font-medium text-gray-700">Image (optional)</span>
        <div className="flex items-center gap-3">
          {imageUrl ? (
            <img
              src={`${SERVER_ORIGIN}${imageUrl}`}
              alt="Notification preview"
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
              {uploading ? 'Uploading…' : imageUrl ? 'Change photo' : 'Add a photo'}
            </Button>
            {imageUrl && (
              <button
                type="button"
                className="ml-2 text-xs text-gray-400 hover:text-red-500"
                onClick={() => setImageUrl('')}
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      <div>
        <span className="mb-1 block text-sm font-medium text-gray-700">Send to</span>
        <div className="grid grid-cols-2 gap-2">
          {AUDIENCE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setAudience(opt.value)}
              className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                audience === opt.value
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <div className="font-medium">{opt.label}</div>
              <div className="text-xs text-gray-400">{opt.hint}</div>
            </button>
          ))}
        </div>
      </div>

      {audience === 'CATEGORY' && (
        <Select label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}

      <div className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
        {reachLoading ? 'Calculating reach…' : reach === null ? '—' : `Reaches ~${reach} ${reach === 1 ? 'person' : 'people'}`}
      </div>

      <Input
        label="Schedule for later (optional)"
        type="datetime-local"
        value={scheduledAt}
        onChange={(e) => setScheduledAt(e.target.value)}
      />

      <div className="flex justify-end">
        <Button onClick={send} disabled={sending || uploading}>
          {sending ? 'Sending…' : scheduledAt ? 'Schedule' : 'Send now'}
        </Button>
      </div>
    </Card>
  );
}

export default function Notifications() {
  const { store } = useMainStore();
  const [broadcasts, setBroadcasts] = useState<Broadcast[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(storeId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<Broadcast[]>('/broadcasts', { params: { storeId } });
      setBroadcasts(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load notifications'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (store) load(store.id);
  }, [store?.id]);

  if (!store) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Notifications" subtitle="Send offers and updates as push notifications to customers" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ComposeForm storeId={store.id} onSent={() => load(store.id)} />

        <div>
          <h2 className="mb-2 text-sm font-semibold text-gray-800">History</h2>
          {error && (
            <div className="mb-3">
              <ErrorBanner message={error} />
            </div>
          )}
          <Card className="overflow-hidden">
            {loading ? (
              <div className="flex h-48 items-center justify-center">
                <Spinner />
              </div>
            ) : !broadcasts || broadcasts.length === 0 ? (
              <EmptyState message="No notifications sent yet." />
            ) : (
              <div className="divide-y divide-gray-50">
                {broadcasts.map((b) => (
                  <div key={b.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-gray-800">{b.title}</div>
                        <div className="truncate text-xs text-gray-500">{b.body}</div>
                      </div>
                      <Badge tone={b.status}>{b.status === 'SENT' ? 'Sent' : b.status === 'PENDING' ? 'Scheduled' : 'Failed'}</Badge>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-400">
                      <span>
                        {audienceLabel(b.audience)}
                        {b.category ? ` · ${b.category.name}` : ''}
                      </span>
                      {b.status === 'SENT' && <span>{b.recipientCount} recipient{b.recipientCount === 1 ? '' : 's'}</span>}
                      <span>
                        {b.status === 'PENDING' && b.scheduledAt
                          ? `Scheduled for ${new Date(b.scheduledAt).toLocaleString('en-IN')}`
                          : b.sentAt
                            ? new Date(b.sentAt).toLocaleString('en-IN')
                            : new Date(b.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
