import React, { useEffect, useRef, useState } from 'react';
import { api, apiErrorMessage, SERVER_ORIGIN } from '../lib/api';
import { Category, HeroBanner } from '../lib/types';
import { useMainStore } from '../lib/useStore';
import { Button, Card, ErrorBanner, Input, Modal, PageHeader, Select, Spinner } from '../components/ui';

type Placement = 'HERO' | 'TILE';
type LinkType = '' | 'CATEGORY' | 'PRODUCT' | 'SEARCH';

// Forest green / berry / sage match the storefront's design system, so a
// tile picked from these always looks at home next to the product cards.
const COLOR_PRESETS = ['#005127', '#782C39', '#CAEBCD', '#1B6B3A', '#B45309', '#2D322D'];

// Text on a light tile color has to be dark or it disappears — same rule
// the customer app and website apply when they draw the tile.
function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 160;
}

type Kind = 'photo' | 'text';

interface FormState {
  kind: Kind;
  imageUrl: string;
  title: string;
  subtitle: string;
  bgColor: string;
  tag: string;
  linkType: LinkType;
  linkValue: string;
}

const EMPTY_FORM: FormState = {
  kind: 'photo',
  imageUrl: '',
  title: '',
  subtitle: '',
  bgColor: COLOR_PRESETS[0],
  tag: '',
  linkType: '',
  linkValue: '',
};

function toForm(b: HeroBanner): FormState {
  return {
    kind: b.imageUrl ? 'photo' : 'text',
    imageUrl: b.imageUrl ?? '',
    title: b.title ?? '',
    subtitle: b.subtitle ?? '',
    bgColor: b.bgColor ?? COLOR_PRESETS[0],
    tag: b.tag ?? '',
    linkType: b.linkType ?? '',
    linkValue: b.linkValue ?? '',
  };
}

function BannerForm({
  storeId,
  placement,
  categories,
  banner,
  onClose,
  onSaved,
}: {
  storeId: string;
  placement: Placement;
  categories: Category[];
  banner: HeroBanner | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isTile = placement === 'TILE';
  const [form, setForm] = useState<FormState>(
    banner ? toForm(banner) : { ...EMPTY_FORM, kind: isTile ? 'text' : 'photo' },
  );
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
    if (form.linkType && !form.linkValue.trim()) {
      setError('Pick or type where this tile should open, or set "Opens" to nothing');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const content =
        form.kind === 'photo'
          ? { imageUrl: form.imageUrl, title: null, subtitle: null, bgColor: null }
          : {
              imageUrl: null,
              title: form.title.trim(),
              subtitle: form.subtitle.trim() || null,
              bgColor: form.bgColor,
            };
      const extras = {
        tag: isTile ? form.tag.trim() || null : null,
        linkType: form.linkType || null,
        linkValue: form.linkType ? form.linkValue.trim() : null,
      };
      if (banner) {
        await api.patch(`/banners/${banner.id}`, { ...content, ...extras });
      } else {
        // The create endpoint treats omitted fields as "not set" (it has
        // no nulls to clear), so only send the ones that have a value.
        const create: Record<string, unknown> = { storeId, placement };
        for (const [k, v] of Object.entries({ ...content, ...extras })) if (v) create[k] = v;
        await api.post('/banners', create);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err, `Failed to ${banner ? 'update' : 'add'} ${isTile ? 'tile' : 'slide'}`));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <ErrorBanner message={error} />}

      <div>
        <span className="mb-1 block text-sm font-medium text-gray-700">{isTile ? 'Tile type' : 'Slide type'}</span>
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
              {k === 'photo' ? 'Photo' : isTile ? 'Colour tile' : 'Text design'}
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
          {isTile && (
            <Input
              label="Small label (optional)"
              placeholder="e.g. FLASH DROP"
              value={form.tag}
              onChange={(e) => update('tag', e.target.value)}
            />
          )}
          <Input
            label="Title"
            placeholder={isTile ? 'e.g. UP TO 40% OFF' : 'e.g. Farm Fresh Harvest'}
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
            className={`flex flex-col justify-center rounded-xl px-5 ${isTile ? 'h-28 w-40' : 'h-24'} ${
              isLight(form.bgColor) ? 'text-gray-900' : 'text-white'
            }`}
            style={{ backgroundColor: form.bgColor }}
          >
            {isTile && form.tag && <div className="text-[10px] font-semibold uppercase">{form.tag}</div>}
            <div className="text-lg font-bold leading-tight">{form.title || 'Title preview'}</div>
            {form.subtitle && <div className="text-sm opacity-80">{form.subtitle}</div>}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <Select
          label="When tapped, opens"
          value={form.linkType}
          onChange={(e) => setForm((f) => ({ ...f, linkType: e.target.value as LinkType, linkValue: '' }))}
        >
          <option value="">Nothing</option>
          <option value="CATEGORY">A category</option>
          <option value="PRODUCT">A product</option>
          <option value="SEARCH">A search</option>
        </Select>
        {form.linkType === 'CATEGORY' && (
          <Select label="Category" value={form.linkValue} onChange={(e) => update('linkValue', e.target.value)}>
            <option value="">Choose…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
        {form.linkType === 'PRODUCT' && (
          <Input
            label="Product slug"
            placeholder="e.g. tomato (the last part of the product's page address)"
            value={form.linkValue}
            onChange={(e) => update('linkValue', e.target.value)}
          />
        )}
        {form.linkType === 'SEARCH' && (
          <Input
            label="Search for"
            placeholder="e.g. spinach"
            value={form.linkValue}
            onChange={(e) => update('linkValue', e.target.value)}
          />
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={saving || uploading}>
          {saving ? 'Saving…' : banner ? 'Save changes' : isTile ? 'Add tile' : 'Add slide'}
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
  const [placement, setPlacement] = useState<Placement>('HERO');
  const [categories, setCategories] = useState<Category[]>([]);
  const isTile = placement === 'TILE';

  useEffect(() => {
    api
      .get<Category[]>('/catalog/categories')
      .then((res) => setCategories(res.data))
      .catch(() => setCategories([]));
  }, []);

  async function load() {
    if (!store) return;
    setError(null);
    try {
      const res = await api.get<HeroBanner[]>('/banners', { params: { storeId: store.id, placement } });
      setBanners(res.data);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to load home banner slides'));
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id, placement]);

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
        subtitle={
          isTile
            ? "The small promo tiles mixed into the customer app's and website's home picks grid"
            : "The rotating slides at the top of the customer app's home screen and website"
        }
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            {isTile ? '+ Add tile' : '+ Add slide'}
          </Button>
        }
      />

      <div className="mb-4 flex gap-2">
        {(['HERO', 'TILE'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setBanners(null);
              setPlacement(p);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
              placement === p
                ? 'bg-brand-600 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {p === 'HERO' ? 'Hero slides' : 'Home tiles'}
          </button>
        ))}
      </div>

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
            {isTile ? 'No tiles yet — the home grid just shows products until you add one.' : 'No slides yet — add a photo or a text design above.'}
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
                    className={`flex h-16 w-28 shrink-0 flex-col justify-center rounded-lg px-3 ${
                      isLight(b.bgColor ?? '#005127') ? 'text-gray-900' : 'text-white'
                    }`}
                    style={{ backgroundColor: b.bgColor ?? '#005127' }}
                  >
                    {b.tag && <div className="truncate text-[9px] font-semibold uppercase">{b.tag}</div>}
                    <div className="truncate text-sm font-bold">{b.title}</div>
                    {b.subtitle && <div className="truncate text-xs opacity-80">{b.subtitle}</div>}
                  </div>
                )}
                <div className="flex-1 text-xs text-gray-400">
                  {b.imageUrl ? 'Photo' : isTile ? 'Colour tile' : 'Text design'} · Order: {b.sortOrder}
                  {b.linkType && ` · Opens ${b.linkType.toLowerCase()}`}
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

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? (isTile ? 'Edit tile' : 'Edit slide') : isTile ? 'Add tile' : 'Add slide'}>
        <BannerForm storeId={store.id} placement={placement} categories={categories} banner={editing} onClose={() => setFormOpen(false)} onSaved={load} />
      </Modal>
    </div>
  );
}
