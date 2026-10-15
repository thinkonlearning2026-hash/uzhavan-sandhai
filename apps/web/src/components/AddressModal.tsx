import { useState } from 'react';
import { X, LocateFixed } from 'lucide-react';
import { useAddresses, AddressInput } from '../context/AddressContext';
import { api } from '../lib/api';
import { ServiceableResult } from '../lib/types';

// Dindigul coordinates near the shop's own address — used as a sensible
// default since there's no map picker wired up in this web checkout yet.
// The user can still edit lat/lng manually.
const DEFAULT_LAT = 10.3558;
const DEFAULT_LNG = 77.9835;

export function AddressModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: (addressId: string) => void;
}) {
  const { createAddress } = useAddresses();
  const [form, setForm] = useState<AddressInput>({
    label: 'Home',
    line1: '',
    line2: '',
    landmark: '',
    city: 'Dindigul',
    pincode: '',
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG,
    isDefault: true,
  });
  const [checking, setChecking] = useState(false);
  const [serviceability, setServiceability] = useState<ServiceableResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const [locateMessage, setLocateMessage] = useState('');

  if (!open) return null;

  // Without this, lat/lng just sit at the default above (the shop's own
  // location) unless someone manually edits the raw number boxes below —
  // which a real customer never does. That would make every address look
  // like it's right next to the store: the delivery-area check would
  // always pass, and a rider's live distance/ETA would be measured against
  // the wrong destination. The browser's own location API needs no key.
  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocateMessage("Your browser doesn't support location — set the pin manually below.");
      return;
    }
    setLocating(true);
    setLocateMessage('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, lat: pos.coords.latitude, lng: pos.coords.longitude }));
        setLocateMessage('Location detected — check the address fields below.');
        setLocating(false);
      },
      () => {
        setLocateMessage('Could not get your location — set the pin manually below, or just save as-is.');
        setLocating(false);
      },
      { timeout: 10000 },
    );
  }

  async function checkServiceable() {
    setChecking(true);
    setServiceability(null);
    try {
      const result = await api.get<ServiceableResult>(
        `/stores/serviceable?lat=${form.lat}&lng=${form.lng}`,
        false,
      );
      setServiceability(result);
    } catch {
      setServiceability({ serviceable: false });
    } finally {
      setChecking(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!form.line1 || !form.city || !form.pincode) {
      setError('Please fill address line, city and pincode.');
      return;
    }
    setSaving(true);
    try {
      const created = await createAddress(form);
      onSaved?.(created.id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not save address');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl max-h-[92vh] overflow-y-auto shadow-soft">
        <div className="sticky top-0 bg-white px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-gray-900">Add delivery address</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-3">
          <div className="flex gap-2">
            {['Home', 'Work', 'Other'].map((l) => (
              <button
                type="button"
                key={l}
                onClick={() => setForm((f) => ({ ...f, label: l }))}
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  form.label === l
                    ? 'border-primary bg-primary-light text-primary-dark'
                    : 'border-gray-200 text-gray-500'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={useCurrentLocation}
            disabled={locating}
            className="flex items-center justify-center gap-2 h-11 rounded-xl border border-primary bg-primary-light text-primary-dark text-sm font-bold disabled:opacity-60"
          >
            <LocateFixed size={16} />
            {locating ? 'Detecting…' : 'Use my current location'}
          </button>
          {locateMessage && <p className="text-xs text-gray-500 -mt-1">{locateMessage}</p>}

          <input
            className="input"
            placeholder="Flat / House no., Building name *"
            value={form.line1}
            onChange={(e) => setForm((f) => ({ ...f, line1: e.target.value }))}
            required
          />
          <input
            className="input"
            placeholder="Area / Street (optional)"
            value={form.line2}
            onChange={(e) => setForm((f) => ({ ...f, line2: e.target.value }))}
          />
          <input
            className="input"
            placeholder="Landmark (optional)"
            value={form.landmark}
            onChange={(e) => setForm((f) => ({ ...f, landmark: e.target.value }))}
          />
          <div className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="City *"
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              required
            />
            <input
              className="input w-32"
              placeholder="Pincode *"
              value={form.pincode}
              onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))}
              required
            />
          </div>

          <div className="bg-offwhite rounded-xl p-3 mt-1">
            <p className="text-xs text-gray-500 mb-2">
              No map picker is wired up in this web checkout yet, so set the location pin manually
              (defaults to our Dindigul store area — edit to test out-of-range addresses).
            </p>
            <div className="flex gap-2">
              <input
                type="number"
                step="0.0001"
                className="input flex-1"
                placeholder="Latitude"
                value={form.lat ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, lat: Number(e.target.value) }))}
              />
              <input
                type="number"
                step="0.0001"
                className="input flex-1"
                placeholder="Longitude"
                value={form.lng ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, lng: Number(e.target.value) }))}
              />
              <button
                type="button"
                onClick={checkServiceable}
                disabled={checking}
                className="px-3 rounded-xl border border-primary text-primary text-xs font-bold whitespace-nowrap"
              >
                {checking ? '...' : 'Check'}
              </button>
            </div>
            {serviceability && (
              <p
                className={`text-xs mt-2 font-semibold ${
                  serviceability.serviceable ? 'text-primary-dark' : 'text-red-500'
                }`}
              >
                {serviceability.serviceable
                  ? `We deliver here — ${serviceability.distanceKm?.toFixed(1)} km from ${serviceability.store?.name}.`
                  : "We don't deliver to this location yet."}
              </p>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-600 mt-1">
            <input
              type="checkbox"
              checked={!!form.isDefault}
              onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
            />
            Set as default address
          </label>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="mt-2 h-12 rounded-xl bg-primary text-white font-bold shadow-sm active:scale-[0.99] transition-transform disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save address'}
          </button>
        </form>
      </div>
    </div>
  );
}
