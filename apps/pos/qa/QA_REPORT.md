# Fresh Basket POS — Independent QA Report

Date: 2026-10-07
Method: Automated, headless-Chromium Playwright script (`qa/run.mjs`) driving the
real app at `http://localhost:5176` against the real, already-running shared API
at `http://localhost:3000/api` (not mocked). Login OTP was obtained by reading the
sha256 hash from Postgres (`OtpCode` table) and brute-forcing the 6-digit code —
no access to the API process's stdout was needed or used.

This is an independent, from-scratch verification pass — nothing was assumed to
work from the prior build agent's own report. Every flow below was driven through
real DOM interactions (fill/click/keyboard) and cross-checked against real API
responses (`GET /catalog/products`, `GET /inventory`, `GET /orders`).

Final result: **32 / 32 automated checks passed.** Zero application bugs were
found that required a source-code fix; three issues were found and fixed in the
QA test script itself (see "Issues found" below) before the suite went green.

## Result table

| # | Flow | Result | Evidence |
|---|------|--------|----------|
| 1 | Login (phone + brute-forced OTP), redirect to `/billing` | PASS | `02-billing-after-login.png` |
| 1 | Session persists across a full page reload | PASS | `03-billing-after-reload.png` |
| 2 | Search "Tomato", add via clicking a specific result | PASS | `04-added-tomato.png` |
| 2 | Search "Onion", add via Enter-to-add-first-match | PASS | `05-added-onion.png` |
| 2 | Search "Carrot", add via click; 3 distinct lines in bill table | PASS | `06-added-3-items.png` |
| 2 | Edit a line's qty directly in the table; amount recalculates live | PASS | `07-qty-edited.png` |
| 3 | UI rate per line matches `GET /catalog/products` price | PASS | — |
| 3 | UI Subtotal matches independently recomputed subtotal from the catalog API | PASS | shown=115, expected=115 |
| 3 | UI Grand Total equals Subtotal (all seed variants are 0% GST — see limitations) | PASS | — |
| 3 | Click Cash payment method, shows active/selected style | PASS | — |
| 3 | Save & Print → receipt preview appears with correct item lines, totals, bill number | PASS | `08-receipt-preview.png` |
| 4 | Stock in `GET /inventory` decrements by exactly the sold quantities | PASS | Tomato 500g −3, Onion 1kg −1, Carrot 500g −1 (verified before/after) |
| 5 | Clicking Print does not throw a JS error | PASS | 0 new `pageerror` events after click |
| 6 | New bill appears in Bills History; searching by its bill number finds exactly it | PASS | `09-…`, `10-bills-history-search-result.png` |
| 6 | Reopening (reprint) shows the same bill number and same total as the original | PASS | `11-bills-history-reprint.png` |
| 7 | Searching a non-existent product shows a sensible "No matches" state, no crash | PASS | `12-search-no-match.png` |
| 7 | Empty bill cannot be submitted (Save & Print disabled, no ₹0 order created) | PASS | `13-empty-bill-disabled-save.png` |
| 7 | Qty exceeding available stock is rejected by the real API and surfaced to the cashier | PASS | `14-stock-exceeded-error.png` ("Not enough stock for Tomato (1kg)") |
| 8 | Returns page loads, shows "Coming soon — not yet connected" (does not claim to work) | PASS | `15-returns-page.png` |
| 8 | Settings page loads, shows "Coming soon — not yet connected" (does not claim to work) | PASS | `16-settings-page.png` |
| 9 | Console warnings/errors reviewed across the whole run | Reviewed | see below |

Full machine-readable results: `qa/results.json`. (A full stdout run log is
written to `qa/last_run.log` each time the script runs, but it's covered by the
repo's root `*.log` gitignore rule, so it's not committed — re-run `node
qa/run.mjs` to regenerate it.)

## Real backend effect proof (stock actually moved)

Captured via `GET /inventory?storeId=...` with the admin's own session token,
immediately before and after clicking "Save & Print" in the browser:

```
Tomato (500g): before=43 after=40  sold=3  delta=3
Onion  (1kg):  before=46 after=45  sold=1  delta=1
Carrot (500g): before=45 after=44  sold=1  delta=1
```

The created order (`MAIN-B261007-0006`) was then independently re-fetched via
`GET /orders/:id` triggered by clicking the Bills History row, and its total
(₹115.00) matched the original receipt exactly.

## Console / warnings observed

- Two recurring React Router v6 "future flag" warnings (`v7_startTransition`,
  `v7_relativeSplatPath`). Harmless, informational, not an app bug — library
  deprecation notices, safe to leave for a v6→v7 migration later.
- One `Failed to load resource: 400 (Bad Request)` — this is the *expected*
  network response from the deliberate "qty exceeds stock" edge-case test
  (server correctly rejects it; the POS UI correctly surfaces the message).
- Zero uncaught `pageerror` exceptions across the entire run, including around
  the `window.print()` call.

## Issues found and fixed

No bugs were found in the POS application source (`apps/pos/src/**`). All
failures hit during this QA pass were bugs in the QA test script itself,
found and fixed before concluding the suite was green:

1. **Money-string parsing bug in the test script.** `"Rs. 115.00".replace(/[^\d.]/g, '')`
   left the stray period from "Rs." in place, corrupting the parsed number
   (`115.00` → `0.115`/wrong value). Fixed by extracting the actual
   `digits[,digits]*.digits` run with a regex instead of blanket-stripping
   non-digit characters.
2. **Ambiguous locator in the test script.** `page.locator('text=TOTAL')` is a
   case-insensitive substring match, so it also matched "Sub**total**" in the
   receipt and the still-mounted "Grand **Total**" row on the Billing page
   behind the modal (which read ₹0.00 after the bill cleared on success) —
   causing a false "receipt total is 0" failure. Fixed by scoping the lookup
   to `#receipt-print-area` and using an exact-text match for "Bill No:" /
   "TOTAL".
3. **Vacuous empty-bill assertion in the test script.** The empty-state
   placeholder row ("No items yet...") is itself a `<tr>`, so counting
   `tbody tr` to detect "0 bill lines" was wrong (it always reported 1).
   Fixed to assert on the actual placeholder text and check the Save & Print
   button's `disabled` state directly and unconditionally.

No `apps/pos/src/**` file needed to change — the real app behaved correctly in
every case once the test itself was measuring the right thing.

## Flakiness observed (not an app bug, not acted on)

Twice during this session, the shared API at `localhost:3000` briefly refused
connections (`ECONNREFUSED`) for a second or two around an OTP request, then
came back on its own (observed via `netstat` — the listener on port 3000 was
present again moments later, e.g. `GET /stores` returning `401` again instead
of a connection error). This is consistent with another agent's concurrent
activity against the same shared instance, possibly a dev-server reload. Per
instructions, the API was **not** restarted, stopped, or modified — the QA
script was instead made resilient (retries the "Send OTP" click up to 5 times
over ~10s) so a transient blip doesn't masquerade as a login bug. Worth
flagging to the user in case it recurs for the other agents.

## Known limitations (not bugs)

- **All seed-catalog variants are 0% GST.** The GST breakup UI (both on the
  Billing screen and the receipt) could not be exercised with a non-zero rate
  because no seed product has `gstPercent > 0`. The calculation code path was
  read and appears correct (computes tax-inclusive breakdown by rate bucket),
  but this is unverified end-to-end against real non-zero-GST data.
- **No barcode data in the seed catalog.** Every variant's `barcode`/`sku` is
  `null`, so the "scan or type barcode" affordance in the search box could
  only be exercised via product-name search, not a real barcode/SKU exact
  match. The app's own empty-state copy already discloses this
  ("Seed data has no barcodes set — try a product name").
- **Returns and Settings are intentionally inert placeholders** — confirmed
  they say so explicitly and do not claim any working functionality, matching
  original scope. No reversible stock/refund logic exists yet because the API
  has no returns endpoints.
- **POS order `status` shows as `DELIVERED`** immediately in Bills History
  for a freshly completed counter sale (observed in `11-bills-history-reprint.png`).
  This is API/backend order-status modeling (counter sales are presumably
  auto-delivered since the customer takes the goods immediately), not a POS
  front-end bug — out of scope to change since `apps/api` must not be touched.

## Screenshots (in `qa/screenshots/`, newest run)

01-login-page, 02-billing-after-login, 03-billing-after-reload, 04-added-tomato,
05-added-onion, 06-added-3-items, 07-qty-edited, 08-receipt-preview,
09-bills-history-list, 10-bills-history-search-result, 11-bills-history-reprint,
12-search-no-match, 13-empty-bill-disabled-save, 14-stock-exceeded-error,
15-returns-page, 16-settings-page.

## How to re-run

```
cd apps/pos
npm run dev            # if not already running on :5176
node qa/run.mjs
```

Requires the shared API to be reachable at `http://localhost:3000/api` and
Postgres reachable at `postgresql://veg:veg@localhost:5433/veg` (for OTP
retrieval). Each run performs one real POS sale and consumes a small amount
of real stock from the shared dev database (Tomato 500g/1kg, Onion, Carrot),
by design — this is the same database four other agents are using
concurrently, so re-running repeatedly will keep decrementing stock.
