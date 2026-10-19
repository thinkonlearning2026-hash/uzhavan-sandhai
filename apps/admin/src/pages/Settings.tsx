import React, { useEffect, useRef, useState } from 'react';
import { api, apiErrorMessage, SERVER_ORIGIN } from '../lib/api';
import { setMainStore, Store, useMainStore } from '../lib/useStore';
import { HeroBanner } from '../lib/types';
import { Button, Card, ErrorBanner, Input, PageHeader, Spinner } from '../components/ui';
import { DeliveryZoneMap, GeoPoint } from '../components/DeliveryZoneMap';

interface FormState {
  name: string;
  address: string;
  phone: string;
  gstin: string;
  fssaiNumber: string;
  lat: string;
  lng: string;
  serviceRadiusKm: string;
  isOpen: boolean;
  freeDeliveryAboveAmount: string; // rupees in the UI
  flatDeliveryFee: string; // rupees in the UI
}

function toForm(store: Store): FormState {
  return {
    name: store.name ?? '',
    address: store.address ?? '',
    phone: store.phone ?? '',
    gstin: store.gstin ?? '',
    fssaiNumber: store.fssaiNumber ?? '',
    lat: String(store.lat ?? ''),
    lng: String(store.lng ?? ''),
    serviceRadiusKm: String(store.serviceRadiusKm ?? ''),
    isOpen: store.isOpen,
    freeDeliveryAboveAmount:
      store.freeDeliveryAboveAmount != null ? String(store.freeDeliveryAboveAmount / 100) : '',
    flatDeliveryFee: store.flatDeliveryFee != null ? String(store.flatDeliveryFee / 100) : '',
  };
}

export default function Settings() {
  const { store, loading: storeLoading } = useMainStore();
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [banners, setBanners] = useState<HeroBanner[] | null>(null);
  const [bannersError, setBannersError] = useState<string | null>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const bannerFileInputRef = useRef<HTMLInputElement>(null);

  const [zonePoints, setZonePoints] = useState<GeoPoint[]>([]);
  const [zoneSaving, setZoneSaving] = useState(false);
  const [zoneSaved, setZoneSaved] = useState(false);
  const [zoneError, setZoneError] = useState<string | null>(null);

  useEffect(() => {
    if (store && !form) {
      setForm(toForm(store));
      setZonePoints(store.deliveryZone ?? []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  async function saveZone() {
    if (!store) return;
    if (zonePoints.length > 0 && zonePoints.length < 3) {
      setZoneError('Add at least 3 points to form an area, or clear it to use the radius instead');
      return;
    }
    setZoneSaving(true);
    setZoneError(null);
    setZoneSaved(false);
    try {
      const res = await api.patch<Store>(`/stores/${store.id}`, {
        deliveryZone: zonePoints.length >= 3 ? zonePoints : null,
      });
      setMainStore(res.data);
      setZonePoints(res.data.deliveryZone ?? []);
      setZoneSaved(true);
      setTimeout(() => setZoneSaved(false), 2500);
    } catch (err) {
      setZoneError(apiErrorMessage(err, 'Failed to save delivery area'));
    } finally {
      setZoneSaving(false);
    }
  }

  async function loadBanners() {
    if (!store) return;
    try {
      const res = await api.get<HeroBanner[]>('/banners', { params: { storeId: store.id } });
      setBanners(res.data);
    } catch (err) {
      setBannersError(apiErrorMessage(err, 'Failed to load home banner slides'));
    }
  }

  useEffect(() => {
    loadBanners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id]);

  async function handleBannerUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !store) return;
    setUploadingBanner(true);
    setBannersError(null);
    try {
      const data = new FormData();
      data.append('file', file);
      const uploadRes = await api.post<{ url: string }>('/uploads/image', data);
      await api.post('/banners', { storeId: store.id, imageUrl: uploadRes.data.url });
      await loadBanners();
    } catch (err) {
      setBannersError(apiErrorMessage(err, 'Failed to upload slide'));
    } finally {
      setUploadingBanner(false);
    }
  }

  async function toggleBannerActive(b: HeroBanner) {
    try {
      await api.patch(`/banners/${b.id}`, { isActive: !b.isActive });
      loadBanners();
    } catch (err) {
      setBannersError(apiErrorMessage(err, 'Failed to update slide'));
    }
  }

  async function deleteBanner(b: HeroBanner) {
    try {
      await api.delete(`/banners/${b.id}`);
      loadBanners();
    } catch (err) {
      setBannersError(apiErrorMessage(err, 'Failed to delete slide'));
    }
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function save() {
    if (!store || !form) return;
    if (!form.name.trim()) {
      setError('Store name is required');
      return;
    }
    if (!form.address.trim()) {
      setError('Address is required');
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await api.patch<Store>(`/stores/${store.id}`, {
        name: form.name.trim(),
        address: form.address.trim(),
        phone: form.phone.trim() || undefined,
        gstin: form.gstin.trim() || undefined,
        fssaiNumber: form.fssaiNumber.trim() || undefined,
        lat: form.lat ? Number(form.lat) : undefined,
        lng: form.lng ? Number(form.lng) : undefined,
        serviceRadiusKm: form.serviceRadiusKm ? Number(form.serviceRadiusKm) : undefined,
        isOpen: form.isOpen,
        freeDeliveryAboveAmount: form.freeDeliveryAboveAmount
          ? Math.round(Number(form.freeDeliveryAboveAmount) * 100)
          : 0,
        flatDeliveryFee: form.flatDeliveryFee ? Math.round(Number(form.flatDeliveryFee) * 100) : 0,
      });
      setMainStore(res.data);
      setForm(toForm(res.data));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save settings'));
    } finally {
      setSaving(false);
    }
  }

  if (storeLoading || !form) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Settings" subtitle="Store profile and delivery configuration" />

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <div className="max-w-2xl space-y-6">
        <Card className="p-6">
          <h2 className="mb-4 text-base font-semibold text-gray-800">Store profile</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Store name" value={form.name} onChange={(e) => update('name', e.target.value)} />
            <Input label="Phone" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
            <div className="sm:col-span-2">
              <Input label="Address" value={form.address} onChange={(e) => update('address', e.target.value)} />
            </div>
            <Input label="GSTIN" value={form.gstin} onChange={(e) => update('gstin', e.target.value)} />
            <Input
              label="FSSAI number"
              value={form.fssaiNumber}
              onChange={(e) => update('fssaiNumber', e.target.value)}
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 text-base font-semibold text-gray-800">Location &amp; availability</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Latitude"
              type="number"
              step="any"
              value={form.lat}
              onChange={(e) => update('lat', e.target.value)}
            />
            <Input
              label="Longitude"
              type="number"
              step="any"
              value={form.lng}
              onChange={(e) => update('lng', e.target.value)}
            />
            <Input
              label="Service radius (km)"
              type="number"
              step="any"
              value={form.serviceRadiusKm}
              onChange={(e) => update('serviceRadiusKm', e.target.value)}
            />
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={form.isOpen}
                  onChange={(e) => update('isOpen', e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
                />
                Store is open for orders
              </label>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-1 text-base font-semibold text-gray-800">Delivery area</h2>
          <p className="mb-4 text-xs text-gray-400">
            Trace the actual area you deliver to — click on the map to place points around its
            edge. Orders outside this boundary are rejected even if they're within the radius
            above. Leave it empty to just use the radius.
          </p>
          {zoneError && (
            <div className="mb-3">
              <ErrorBanner message={zoneError} />
            </div>
          )}
          <DeliveryZoneMap
            centerLat={Number(form.lat) || store!.lat}
            centerLng={Number(form.lng) || store!.lng}
            radiusKm={Number(form.serviceRadiusKm) || store!.serviceRadiusKm}
            points={zonePoints}
            onChange={setZonePoints}
          />
          <div className="mt-3 flex items-center justify-end gap-3">
            {zoneSaved && <span className="text-sm text-brand-600">Saved ✓</span>}
            <Button onClick={saveZone} disabled={zoneSaving}>
              {zoneSaving ? 'Saving…' : 'Save delivery area'}
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-1 text-base font-semibold text-gray-800">Delivery fee</h2>
          <p className="mb-4 text-xs text-gray-400">
            Orders at or above the free-delivery threshold ship free; orders below it are charged the
            flat fee.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Free delivery above (₹)"
              type="number"
              step="0.01"
              placeholder="e.g. 500"
              value={form.freeDeliveryAboveAmount}
              onChange={(e) => update('freeDeliveryAboveAmount', e.target.value)}
            />
            <Input
              label="Flat delivery fee (₹)"
              type="number"
              step="0.01"
              placeholder="e.g. 30"
              value={form.flatDeliveryFee}
              onChange={(e) => update('flatDeliveryFee', e.target.value)}
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-1 text-base font-semibold text-gray-800">Home banner</h2>
          <p className="mb-4 text-xs text-gray-400">
            Photos shown as a rotating carousel at the top of the customer app's home screen. Add
            one or several — with several, customers swipe between them.
          </p>

          {bannersError && (
            <div className="mb-3">
              <ErrorBanner message={bannersError} />
            </div>
          )}

          {banners === null ? (
            <div className="flex h-16 items-center justify-center">
              <Spinner />
            </div>
          ) : (
            <div className="mb-4 space-y-3">
              {banners.length === 0 && (
                <p className="text-sm text-gray-400">No slides yet — add your first photo below.</p>
              )}
              {banners.map((b) => (
                <div key={b.id} className="flex items-center gap-3 rounded-lg border border-gray-100 p-2">
                  <img
                    src={`${SERVER_ORIGIN}${b.imageUrl}`}
                    alt=""
                    className="h-14 w-24 rounded object-cover"
                  />
                  <div className="flex-1 text-xs text-gray-400">Order: {b.sortOrder}</div>
                  <Button
                    variant="secondary"
                    className="px-3 py-1.5 text-xs"
                    onClick={() => toggleBannerActive(b)}
                  >
                    {b.isActive ? 'Hide' : 'Show'}
                  </Button>
                  <Button
                    variant="danger"
                    className="px-3 py-1.5 text-xs"
                    onClick={() => deleteBanner(b)}
                  >
                    Delete
                  </Button>
                </div>
              ))}
            </div>
          )}

          <input
            ref={bannerFileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={handleBannerUpload}
          />
          <Button
            variant="secondary"
            disabled={uploadingBanner}
            onClick={() => bannerFileInputRef.current?.click()}
          >
            {uploadingBanner ? 'Uploading…' : '+ Add a slide'}
          </Button>
        </Card>

        <div className="flex items-center justify-end gap-3">
          {saved && <span className="text-sm text-brand-600">Saved ✓</span>}
          <Button onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </div>
    </div>
  );
}
