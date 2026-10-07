import { useState } from 'react';

// Purely local, device-level preferences (printer width, auto-print, etc).
// There is no settings API on the backend yet, and these genuinely are
// per-counter-PC preferences in real POS software — but nothing here is
// persisted anywhere beyond this browser tab's state, and no shift/cash
// tracking is implemented.
export default function Settings() {
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>('80mm');
  const [autoPrint, setAutoPrint] = useState(true);
  const [openDrawer, setOpenDrawer] = useState(true);

  return (
    <div className="flex h-full flex-col">
      <header className="border-b-2 border-slate-200 px-6 py-4">
        <h1 className="text-xl font-bold">Counter POS Settings</h1>
        <p className="text-sm text-slate-500">Printer, scanner and billing preferences</p>
      </header>

      <div className="flex-1 overflow-auto p-6">
        <div className="mb-4 max-w-2xl rounded-lg border-2 border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
          <strong>Coming soon — not yet connected.</strong> There is no settings API yet. The controls
          below are local-only UI (not persisted to the server, and reset on refresh) so the layout can
          be reviewed; shift tracking and manager PIN are out of scope until the backend supports them.
        </div>

        <div className="grid max-w-2xl gap-4">
          <section className="rounded border-2 border-slate-200 p-4">
            <h2 className="mb-3 font-bold">Printer</h2>
            <div className="mb-3">
              <div className="mb-1 text-sm font-semibold text-slate-700">Paper roll width</div>
              <div className="flex gap-2">
                {(['80mm', '58mm'] as const).map((w) => (
                  <button
                    key={w}
                    onClick={() => setPaperWidth(w)}
                    className={`rounded border-2 px-4 py-2 font-semibold ${
                      paperWidth === w ? 'border-brand bg-brand text-white' : 'border-slate-300'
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
                checked={autoPrint}
                onChange={(e) => setAutoPrint(e.target.checked)}
                className="h-4 w-4"
              />
              <span className="text-sm">Auto-print receipt after Save &amp; Print</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={openDrawer}
                onChange={(e) => setOpenDrawer(e.target.checked)}
                className="h-4 w-4"
              />
              <span className="text-sm">Open cash drawer automatically (requires drawer hardware)</span>
            </label>
          </section>

          <section className="rounded border-2 border-slate-200 p-4 text-slate-400">
            <h2 className="mb-1 font-bold text-slate-500">Store &amp; GST details</h2>
            <p className="text-sm">Managed centrally once the admin Settings API exists.</p>
          </section>

          <section className="rounded border-2 border-slate-200 p-4 text-slate-400">
            <h2 className="mb-1 font-bold text-slate-500">Shift &amp; cash drawer tracking</h2>
            <p className="text-sm">Not yet built — no shift API on the backend.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
