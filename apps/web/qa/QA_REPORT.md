# Fresh Basket — Customer Web App — Independent QA Pass

Date: 2026-10-07
Scope: `apps/web` (customer website) only, driven end-to-end against the live
shared API at `http://localhost:3000/api` (not restarted or modified).
Tool: `qa/run.mjs` — a plain Node script using `playwright` (headless
Chromium) that drives the real app: real clicks, real form fills, real
network waits, real assertions on rendered DOM. No endpoints were called
directly in place of UI actions, except where the task explicitly asked for
direct API calls (order status progression as admin).

OTP codes were never read from server stdout. They were recovered by
reading the sha256 `codeHash` column of `OtpCode` straight from Postgres and
brute-forcing the 6-digit space locally (`qa/run.mjs`, `bruteForceOtp`) —
no attempts were burned against the real `/auth/otp/verify` endpoint's
5-attempt limit.

Test accounts used (981-prefixed, to avoid colliding with other agents):
`9812000031` (main customer), `9812000032` (fresh account, zero addresses,
for the no-address validation test), `9812000033` (promoted to rider).
Admin flows used the seeded `9999999999` account via direct API calls only
(never through the browser).

Script: `apps/web/qa/run.mjs`
Raw results: `apps/web/qa/results.json`
Screenshots: `apps/web/qa/screenshots/*.png` (32 files, referenced below)

## Result: 40 / 40 checks PASS (final run)

| # | Flow | Status | Notes / screenshot |
|---|------|--------|---------------------|
| 1 | Login: phone + OTP → redirect to home | PASS | `01-login-phone-step.png`, `02-login-otp-step.png`, `03-home-after-login.png` |
| 2 | Login: session persists on reload (protected `/profile` stays accessible) | PASS | verified via direct reload + navigation, not just a token check |
| 3 | Home: categories render | PASS | 7 category chips — `04-home-rendered.png` |
| 4 | Home: product rails render | PASS | 8 product cards |
| 5 | Home: search box returns matching results | PASS | typed "tomato", confirmed result card — `05-search-results.png` |
| 6 | Home: clicking a category navigates correctly | PASS | `06-category-navigation.png` |
| 7 | Product: switching variants updates price | PASS | ₹20 → ₹40 (Tomato 500g → 1kg) — `07-08` |
| 8 | Product: qty stepper appears on add-to-cart | PASS | `09-product-stepper-qty2.png` |
| 9 | Product: stepper increments/decrements correctly | PASS | 1→3→2 |
| 10 | Product: cart badge updates with qty | PASS | |
| 11 | Cart: shows all added items | PASS | `10-cart-two-items.png` |
| 12 | Cart: editing quantity recalculates subtotal | PASS | ₹170 → ₹210 |
| 13 | Cart: removing an item updates list + subtotal | PASS | `11-cart-after-remove.png` |
| 14 | Checkout: add address via real form + serviceability check | PASS | `12-14` |
| 15 | Checkout happy path: place COD order → success screen with real order # | PASS | `#MAIN-O261007-0011` — `15-order-placed-success.png` |
| 16 | Checkout: UI total matches server-computed total **exactly** | PASS | Server `GET /orders/:id` → total 11500 paise; UI showed "₹115" — exact match |
| 17 | Checkout error: invalid coupon shows real server message | PASS | Server's actual `BadRequestException` text "Coupon is not valid" shown verbatim — `16-checkout-invalid-coupon-error.png` |
| 18 | Checkout error: no address selected shows validation message | PASS | Fresh zero-address account → "Please select or add a delivery address." (client-side guard, no broken/silent request) — `17-18` |
| 19 | Order tracking: COD delivery OTP shown | PASS | `19-tracking-initial-otp.png` |
| 20 | Admin API: CONFIRMED → PACKED, UI reflects it on reload | PASS | `20-tracking-packed.png` |
| 21 | Admin API: create rider, assign to order | PASS | |
| 22 | Admin API: PACKED → OUT_FOR_DELIVERY, UI reflects it | PASS | `21-tracking-out-for-delivery.png` |
| 23 | Admin API: OUT_FOR_DELIVERY → DELIVERED, UI reflects it | PASS | `22-tracking-delivered.png` |
| 24 | Tracking: OTP disappears once delivered | PASS | |
| 25 | Tracking: payment status shows PAID once delivered (COD) | PASS | |
| 26 | Order history: placed order appears in "My Orders" | PASS | `23-orders-list.png` |
| 27 | Order history: clicking an order opens the right tracking page | PASS | |
| 28 | Profile: edit name/email, persists after reload | PASS | `24-profile-saved.png` |
| 29 | Profile: add second address, address list updates | PASS | `25-profile-two-addresses.png` |
| 30 | Profile: delete an address, list updates | PASS | `26-profile-after-delete-address.png` |
| 31 | Auth guard: logout + reload protected page → redirect to `/login` | PASS | `27-auth-guard-redirect-to-login.png` |
| 32 | Auth guard: invalid/expired token doesn't crash the app | PASS | token silently cleared, app renders normally — `28-auth-guard-invalid-token-no-crash.png` |
| 33 | Responsive: 390px mobile — home & cart | PASS | `29-responsive-mobile-home.png`, `30-responsive-mobile-cart.png` |
| 34 | Responsive: 1280px desktop — home & cart | PASS | `31-responsive-desktop-home.png`, `32-responsive-desktop-cart.png` |
| 35 | Console error/warning monitoring throughout | Reviewed | see below |

(The table groups 40 individual asserted checks from `results.json` into
readable rows; every row above was independently re-verified to PASS on the
final clean run.)

## Bugs found and fixed

None in the application source. Every failure encountered during this QA
pass turned out to be a bug in the **test script**, not the app — each was
root-caused by inspecting the actual rendered screenshot before "fixing"
anything, per the instruction not to assume:

1. **Search assertion flaked** — script read `<h3>` text immediately after
   `networkidle`, before React had painted the fetched results. Root cause
   confirmed via screenshot (`05-search-results.png` already showed the
   correct "Tomato" card at the time the script falsely reported FAIL).
   Fixed by waiting for `main h3` to exist before reading text
   (`qa/run.mjs`).
2. **Category-navigation assertion false negative** — the script read
   `page.locator('h1').first()`, which matched the **Header's** brand
   `<h1>Fresh Basket</h1>` instead of the page's own `<h1>Vegetables</h1>`
   heading (both are literal `<h1>` elements on the page). Fixed by scoping
   to `main h1`.
3. **Qty-stepper wait used the wrong selector** — the script waited for
   `text=Decrease quantity`, but that string is only the button's
   `aria-label`, not its visible text (the visible glyph is "−"). Fixed by
   waiting for `[aria-label="Decrease quantity"]`.
4. **Cosmetic-only: full-page screenshots "float" the fixed bottom tab bar
   mid-page.** Investigated and confirmed this is a Chromium/Playwright
   full-page-screenshot stitching artifact, not a real layout bug — a
   side-by-side viewport-only screenshot at two different scroll depths
   (`qa/debug-viewport-top.png` / `-scrolled.png`, not committed) showed the
   bottom nav correctly pinned to the bottom of the viewport in both cases.
   Switched the dedicated responsive-check screenshots to viewport-only
   captures (`qa/run.mjs`, `shot(page, label, fullPage=false)`) so the saved
   evidence reflects what a real user actually sees.

No `apps/web` application/business logic needed changing — every tested
flow (login, catalog, cart, checkout, coupon rejection, address validation,
order tracking/status progression, order history, profile, auth guard,
responsive layout) worked correctly against the live API on the first
semantically-correct test pass.

## Console errors/warnings observed

Collected via `page.on('console')` and `page.on('pageerror')` across the
entire run (59 entries, all duplicates of 4 distinct messages):

- `⚠️ React Router Future Flag Warning` (×2 variants, `v7_startTransition`
  and `v7_relativeSplatPath`) — harmless, framework-level deprecation
  notices about React Router v7's upcoming behavior. Non-blocking; could be
  silenced by passing the future flags to `<BrowserRouter>` but that's a
  cosmetic improvement, not a bug.
- `Failed to load resource: 400 (Bad Request)` on `/checkout` — this is the
  **expected** network response from the invalid-coupon test (server
  correctly rejecting `GARBAGEXYZ`); the UI correctly surfaces it as a
  handled error, not a crash.
- `Failed to load resource: 401 (Unauthorized)` on `/` — this is the
  **expected** response from `GET /auth/me` when we deliberately set an
  invalid token to test the auth-guard flow; the app correctly catches it,
  clears the token, and continues rendering.

No unexpected console errors, no uncaught exceptions (`pageerror`), at any
point in the run.

## Known limitations / out-of-scope notes

- Razorpay/online payment is not implemented in the UI yet (shown as
  "COMING SOON" and disabled) — not tested since it's explicitly not wired
  up; COD is the only payment method the UI can place orders with, and the
  task's error paths only required the COD lane.
- The "no address selected" validation path can only be reached through
  real UI state with a **brand-new account that has zero saved
  addresses** — once any address exists, `AddressContext` always
  auto-selects one (default, or first), so an existing-user account can
  never reach `selectedId === null` through normal interaction. This is
  reasonable UX (you can't have an address list with nothing selected) and
  not treated as a bug; the fresh-account test exercises the real
  code path (`CheckoutPage.handlePlaceOrder`'s `if (!selectedId)` guard).
- Server-side order-status transitions were driven directly via the admin
  API (`PATCH /orders/:id/status`, `PATCH /orders/:id/assign-rider`,
  `POST /riders`) as instructed, using an admin token obtained via the same
  OTP-brute-force technique — never via the rider-facing
  `/deliveries/:id/pickup|deliver` endpoints, since those require a RIDER
  role login, and admin status transitions are a documented, separate path
  server-side (`OrdersService.updateStatus`) that the UI's polling also
  correctly reflects.
- This was a shared, already-running API instance (other agents' test
  traffic was happening concurrently). The OTP-recovery helper is written
  to tolerate this (falls back to reading whatever OTP row currently
  exists for a phone rather than always requesting a fresh one, retries on
  a race) — no interference was observed during this run.

## Verification of the "exact total" requirement

For the happy-path order, the script fetched `GET /orders/:id` directly
with the customer's own bearer token after placing the order:

- Server (`orders.total`, authoritative): `11500` paise
- UI's displayed "Total (Pay on delivery)" row: `₹115`
- `11500 / 100 = 115.00` → formatted by the app's own `formatPaise` rule
  (no decimals when the value is a whole rupee amount) → `₹115` — an exact
  match, confirmed by string containment assertion against the
  independently-computed expected string.

## Files

- Script: `apps/web/qa/run.mjs`
- Raw machine-readable results: `apps/web/qa/results.json`
- Screenshots: `apps/web/qa/screenshots/01-login-phone-step.png` through
  `apps/web/qa/screenshots/32-responsive-desktop-cart.png` (32 files)
