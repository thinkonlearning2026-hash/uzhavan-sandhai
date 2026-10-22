import { useEffect, useState } from 'react';
import { formatMoney } from '../lib/money';
import { useStore } from '../lib/store';
import { getPrinterSettings, savePrinterSettings } from '../lib/printerSettings';

// Printer/scanner preferences are purely local, device-level settings —
// genuinely per-counter-PC in real POS software, not persisted to the
// server. Shop details below, by contrast, are real and come from
// GET /stores; they're read-only here because they're managed centrally
// by the admin app.
export default function Settings() {
  const { store, loading: storeLoading, error: storeError } = useStore();

  const [settings, setSettings] = useState(getPrinterSettings);
  const [printers, setPrinters] = useState<{ name: string; displayName: string; isDefault: boolean }[]>([]);
  const [printersError, setPrintersError] = useState<string | null>(null);

  useEffect(() => {
    savePrinterSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!window.pos?.listPrinters) return; // plain browser tab, no Electron
    window.pos
      .listPrinters()
      .then(setPrinters)
      .catch(() => setPrintersError('Could not read the list of installed printers.'));
  }, []);

  function update<K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) {
    setSettings((s) => ({ ...s, [key]: value }));
  }

  return (
    <div className="flex h-full flex-col">
      <header className="border-b-2 border-slate-200 px-6 py-4">
        <h1 className="text-xl font-bold">Counter POS Settings</h1>
        <p className="text-sm text-slate-500">Printer, scanner and billing preferences</p>
      </header>

      <div className="flex-1 overflow-auto p-6">
        <div className="grid max-w-2xl gap-4">
          <section className="rounded border-2 border-slate-200 p-4">
            <h2 className="mb-3 font-bold">Printer</h2>
            <p className="mb-3 text-xs text-slate-400">
              Local to this counter PC — saved on this computer only.
            </p>

            <div className="mb-3">
              <div className="mb-1 text-sm font-semibold text-slate-700">Printer</div>
              {!window.pos?.listPrinters ? (
                <p className="text-sm text-slate-400">
                  Printer selection is only available in the desktop app, not a browser tab.
                </p>
              ) : printersError ? (
                <p className="text-sm font-semibold text-red-600">{printersError}</p>
              ) : printers.length === 0 ? (
                <p className="text-sm text-slate-400">No printers found. Check it's plugged in and installed in Windows.</p>
              ) : (
                <select
                  value={settings.printerName ?? ''}
                  onChange={(e) => update('printerName', e.target.value || null)}
                  className="w-full rounded border-2 border-slate-300 px-3 py-2 font-semibold"
                >
                  <option value="">System default</option>
                  {printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.displayName}
                      {p.isDefault ? ' (default)' : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="mb-3">
              <div className="mb-1 text-sm font-semibold text-slate-700">Paper roll width</div>
              <div className="flex gap-2">
                {(['80mm', '58mm'] as const).map((w) => (
                  <button
                    key={w}
                    onClick={() => update('paperWidth', w)}
                    className={`rounded border-2 px-4 py-2 font-semibold ${
                      settings.paperWidth === w ? 'border-brand bg-brand text-white' : 'border-slate-300'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
            <label className="mb-2 flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoPrint}
                onChange={(e) => update('autoPrint', e.target.checked)}
                className="h-4 w-4"
              />
              <span className="text-sm">Auto-print receipt after Save &amp; Print</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.openDrawer}
                onChange={(e) => update('openDrawer', e.target.checked)}
                className="h-4 w-4"
              />
              <span className="text-sm">Open cash drawer automatically (requires drawer hardware)</span>
            </label>
          </section>

          <section className="rounded border-2 border-slate-200 p-4">
            <h2 className="mb-1 font-bold">Shop details</h2>
            <p className="mb-3 text-xs text-slate-400">
              Managed by the admin — contact your manager to change these.
            </p>

            {storeLoading && <div className="text-sm text-slate-500">Loading...</div>}
            {storeError && <div className="text-sm font-semibold text-red-600">{storeError}</div>}

            {!storeLoading && !storeError && store && (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Store name</span>
                  <span className="text-right font-semibold">{store.name}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Address</span>
                  <span className="text-right font-semibold">{store.address || '—'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">GSTIN</span>
                  <span className="text-right font-semibold">{store.gstin || 'Not set'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">FSSAI number</span>
                  <span className="text-right font-semibold">{store.fssaiNumber || 'Not set'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Phone</span>
                  <span className="text-right font-semibold">{store.phone || 'Not set'}</span>
                </div>
                <div className="my-2 border-t border-dashed border-slate-300" />
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Delivery fee rule</span>
                  <span className="text-right font-semibold">
                    {store.freeDeliveryAboveAmount != null && store.flatDeliveryFee != null
                      ? `Free above Rs. ${formatMoney(store.freeDeliveryAboveAmount)}, else Rs. ${formatMoney(
                          store.flatDeliveryFee,
                        )} flat`
                      : 'Not available'}
                  </span>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
