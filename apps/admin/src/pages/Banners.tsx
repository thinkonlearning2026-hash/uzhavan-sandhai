import React, { useEffect, useRef, useState } from 'react';
import { api, apiErrorMessage, SERVER_ORIGIN } from '../lib/api';
import { HeroBanner } from '../lib/types';
import { useMainStore } from '../lib/useStore';
import { Button, Card, ErrorBanner, Input, Modal, PageHeader, Spinner } from '../components/ui';

const COLOR_PRESETS = ['#16A34A', '#15803D', '#F97316', '#0EA5E9', '#DC2626', '#7C3AED'];

type Kind = 'photo' | 'text';

interface FormState {
  kind: Kind;
  imageUrl: string;
  title: string;
  subtitle: string;
  bgColor: string;
}

const EMPTY_FORM: FormState = { kind: 'photo', imageUrl: '', title: '', subtitle: '', bgColor: COLOR_PRESETS[0] };

function toForm(b: HeroBanner): FormState {
  return {
    kind: b.imageUrl ? 'photo' : 'text',
    imageUrl: b.imageUrl ?? '',
    title: b.title ?? '',
    subtitle: b.subtitle ?? '',
    bgColor: b.bgColor ?? COLOR_PRESETS[0],
  };
}

function BannerForm({
  storeId,
  banner,
  onClose,
  onSaved,
}: {
  storeId: string;
  banner: HeroBanner | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormState>(banner ? toForm(banner) : EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const data = new FormData();
      data.append('file', file);
      const res = await api.post<{ url: string }>('/uploads/image', data);
      update('imageUrl', res.data.url);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to upload photo'));
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (form.kind === 'photo' && !form.imageUrl) {
      setError('Upload a photo, or switch to "Text design" instead');
      return;
    }
    if (form.kind === 'text' && !form.title.trim()) {
      setError('A text design needs at least a title');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload =
        form.kind === 'photo'
          ? { imageUrl: form.imageUrl, title: null, subtitle: null, bgColor: null }
          : {
              imageUrl: null,
              title: form.title.trim(),
              subtitle: form.subtitle.trim() || null,
              bgColor: form.bgColor,
            };
      if (banner) {
        await api.patch(`/banners/${banner.id}`, payload);
      } else {
        await api.post('/banners', { storeId, ...payload });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, `Failed to ${banner ? 'update' : 'add'} slide`));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <ErrorBanner message={error} />}

      <div>
        <span className="mb-1 block text-sm font-medium text-gray-700">Slide type</span>
        <div className="flex gap-2">
          {(['photo', 'text'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => update('kind', k)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                form.kind === k
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {k === 'photo' ? 'Photo' : 'Text design'}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-gray-400">
          No photo on hand? Use a text design instead — just a title and a background color.
        </p>
      </div>

      {form.kind === 'photo' ? (
        <div>
          <span className="mb-1 block text-sm font-medium text-gray-700">Photo</span>
          <div className="flex items-center gap-3">
            {form.imageUrl ? (
              <img
                src={`${SERVER_ORIGIN}${form.imageUrl}`}
                alt=""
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
                onChange={handleUpload}
              />
              <Button
                type="button"
                variant="secondary"
                className="px-3 py-1.5 text-xs"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? 'Uploading…' : form.imageUrl ? 'Change photo' : 'Upload photo'}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Input
            label="Title"
            placeholder="e.g. Farm Fresh Harvest"
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
          />
          <Input
            label="Subtitle (optional)"
            placeholder="e.g. Sourced daily from local farms"
            value={form.subtitle}
            onChange={(e) => update('subtitle', e.target.value)}
          />
          <div>
            <span className="mb-1 block text-sm font-medium text-gray-700">Background color</span>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => update('bgColor', c)}
                  className={`h-8 w-8 rounded-full border-2 ${
                    form.bgColor === c ? 'border-gray-800' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={c}
                />
              ))}
              <input
                type="color"
                value={form.bgColor}
                onChange={(e) => update('bgColor', e.target.value)}
                className="h-8 w-8 cursor-pointer rounded border border-gray-200"
              />
            </div>
          </div>
          <div
            className="flex h-24 flex-col justify-center rounded-xl px-5 text-white"
            style={{ backgroundColor: form.bgColor }}
          >
            <div className="text-lg font-bold">{form.title || 'Title preview'}</div>
            {form.subtitle && <div className="text-sm text-white/80">{form.subtitle}</div>}
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={saving || uploading}>
          {saving ? 'Saving…' : banner ? 'Save changes' : 'Add slide'}
        </Button>
      </div>
    </div>
  );
}

export default function Banners() {
  const { store, loading: storeLoading } = useMainStore();
  const [banners, setBanners] = useState<HeroBanner[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HeroBanner | null>(null);

  async function load() {
    if (!store) return;
    setError(null);
    try {
      const res = await api.get<HeroBanner[]>('/banners', { params: { storeId: store.id } });
      setBanners(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load home banner slides'));
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id]);

  async function toggleActive(b: HeroBanner) {
    try {
      await api.patch(`/banners/${b.id}`, { isActive: !b.isActive });
      load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to update slide'));
    }
  }

  async function remove(b: HeroBanner) {
    try {
      await api.delete(`/banners/${b.id}`);
      load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to delete slide'));
    }
  }

  if (storeLoading || !store) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Home Banner"
        subtitle="The rotating slides at the top of the customer app's home screen and website"
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            + Add slide
          </Button>
        }
      />

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <Card className="overflow-hidden">
        {banners === null ? (
          <div className="flex h-48 items-center justify-center">
            <Spinner />
          </div>
        ) : banners.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-400">
            No slides yet — add a photo or a text design above.
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {banners.map((b) => (
              <div key={b.id} className="flex items-center gap-4 p-4">
                {b.imageUrl ? (
                  <img
                    src={`${SERVER_ORIGIN}${b.imageUrl}`}
                    alt=""
                    className="h-16 w-28 shrink-0 rounded-lg border border-gray-200 object-cover"
                  />
                ) : (
                  <div
                    className="flex h-16 w-28 shrink-0 flex-col justify-center rounded-lg px-3 text-white"
                    style={{ backgroundColor: b.bgColor ?? '#16A34A' }}
                  >
                    <div className="truncate text-sm font-bold">{b.title}</div>
                    {b.subtitle && <div className="truncate text-xs text-white/80">{b.subtitle}</div>}
                  </div>
                )}
                <div className="flex-1 text-xs text-gray-400">
                  {b.imageUrl ? 'Photo slide' : 'Text design'} · Order: {b.sortOrder}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="secondary"
                    className="px-3 py-1.5 text-xs"
                    onClick={() => {
                      setEditing(b);
                      setFormOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => toggleActive(b)}>
                    {b.isActive ? 'Hide' : 'Show'}
                  </Button>
                  <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => remove(b)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit slide' : 'Add slide'}>
        <BannerForm storeId={store.id} banner={editing} onClose={() => setFormOpen(false)} onSaved={load} />
      </Modal>
    </div>
  );
}
