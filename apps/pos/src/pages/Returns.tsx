export default function Returns() {
  return (
    <div className="flex h-full flex-col">
      <header className="border-b-2 border-slate-200 px-6 py-4">
        <h1 className="text-xl font-bold">Returns &amp; Credit Notes</h1>
        <p className="text-sm text-slate-500">Item returns and thermal credit-note printing</p>
      </header>

      <div className="flex flex-1 items-center justify-center p-8">
        <div className="max-w-lg rounded-lg border-2 border-amber-300 bg-amber-50 p-6 text-center">
          <div className="mb-2 text-3xl">🚧</div>
          <h2 className="mb-2 text-lg font-bold text-amber-800">Coming soon — not yet connected</h2>
          <p className="text-sm text-amber-700">
            The backend API does not yet have endpoints for returns, refunds, or credit notes.
            This screen is a visual placeholder only (see the <code>item_returns_thermal_credit_note</code>{' '}
            design reference) and is deliberately not wired to any business logic — reversing stock
            or issuing a refund here would silently diverge from the real stock/order data until a
            real Returns API exists.
          </p>
          <p className="mt-3 text-xs font-semibold text-amber-800">
            Developer note: build against a future <code>POST /orders/:id/return</code>-style endpoint
            once the API team adds one.
          </p>
        </div>
      </div>
    </div>
  );
}
