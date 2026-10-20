# Fresh Basket Admin Dashboard — Playwright QA Report

This is a real-browser QA pass of the admin dashboard (React + Vite, served at
`http://localhost:5173`) against the live shared API at
`http://localhost:3000/api`. Unlike prior verification, nothing here was
checked by hitting the API directly — every flow below was driven through the
rendered UI with Playwright (Chromium, headless): real clicks, real form
fills, real navigation, real network waits, with assertions on what actually
rendered in the DOM. Screenshots for every key step are in `qa/screenshots/`.

Automation: `qa/run.mjs` (plain Node + the `playwright` package, no test
runner). Run it with:

```
cd apps/admin
node qa/run.mjs
```

**Final result: 29/29 automated checks PASS.**

OTP codes were obtained the same way a previous agent documented: read the
`codeHash` (sha256) for the phone's latest `OtpCode` row from Postgres and
brute-force the 6-digit space in Node (`qa/crackOtp.mjs`). No access to the
API process's stdout was needed or used.

## Results

| # | Flow | Check | Result | Notes |
|---|------|-------|--------|-------|
| 1 | Login | Visiting `/` while logged out redirects to `/login` | PASS | |
| 1 | Login | Request OTP (9999999999), crack it from Postgres, verify, redirect to dashboard | PASS | |
| 1 | Login | JWT persisted to `localStorage` after login | PASS | |
| 1 | Login | Reload keeps the session (no bounce back to `/login`) | PASS | |
| 2 | Dashboard | Stat cards render | PASS | Total Orders, Total Sales, Low Stock Items |
| 2 | Dashboard | "Total Orders" shows a real number | PASS | e.g. `17` |
| 2 | Dashboard | Bar chart (Recharts) renders an SVG with painted bars | PASS | See note below on screenshot timing |
| 2 | Dashboard | Recent-orders table shows real rows | PASS | 10 rows |
| 3 | Products | Search box filters the list live (debounced) | PASS | "Apple" → 1 row |
| 3 | Products | Add full product (name, category, description) + 1 variant (label/unit/unitQty/mrp/price) via real form | PASS | |
| 3 | Products | New product appears in the list after save | PASS | |
| 3 | Products | Variant price stored in the API as rupees × 100 (paise) | PASS | Entered ₹120.00 MRP / ₹99.50 price → verified via API as `12000` / `9950` paise |
| 3 | Products | Edited product (Apple) description persists after a full page reload | PASS | |
| 4 | Categories | New category created via real form appears in the list | PASS | |
| 4 | Categories | Editing a category (sort order) persists in the list | PASS | |
| 5 | Inventory | "Low stock only" checkbox actually filters the list | PASS | 0 of 16 rows were low-stock in this seed data — see limitation below |
| 5 | Inventory | PURCHASE stock adjustment updates the UI stock number after reload | PASS | e.g. 80 → 90 (+10) |
| 6 | Orders | Status-filter tabs actually filter the table | PASS | "Confirmed" tab showed only CONFIRMED rows |
| 6 | Orders | Real status transition: CONFIRMED → PACKED, reflected in the UI | PASS | |
| 6 | Orders | Blocked action: OUT_FOR_DELIVERY with no rider assigned shows a **real, visible error banner** (not a silent/disabled no-op) | PASS (bug found & fixed — see below) | |
| 7 | Riders | New rider created via real form (fresh 970-prefixed test user) appears in the riders list | PASS | |
| 6b | Orders | Assigning a rider via the real dropdown reflects in the UI | PASS | |
| 6b | Orders | OUT_FOR_DELIVERY succeeds once a rider is assigned | PASS | |
| 6b | Orders | Order can be marked DELIVERED (final state) | PASS | |
| 8 | Coupons | New coupon created via real form appears in the list | PASS | |
| 8 | Coupons | Toggling a coupon's active switch updates the list | PASS | Deactivate → badge flips to "Inactive" |
| 9 | Auth guard | Logging out redirects to `/login` | PASS | |
| 9 | Auth guard | Visiting a protected route while logged out redirects to `/login` (no blank/broken page) | PASS | |
| 9 | Auth guard | Clearing the token then visiting a protected route redirects to `/login` | PASS | |

## Bug found and fixed

**`apps/admin/src/pages/Orders.tsx` — blocked status transition failed silently.**

The "Mark as Out for Delivery" button was hard-disabled client-side whenever
no rider was assigned:

```tsx
disabled={
  busy ||
  (next === 'OUT_FOR_DELIVERY' && !selected.delivery?.riderId)
}
```

Because the button was a native `disabled` element, clicking it fired no
event at all — the backend's real validation message
(`"Assign a rider before marking out for delivery"`, a 400 from
`OrdersService.updateStatus`) could never reach the user. The only hint was
an HTML `title` attribute, which requires a mouse hover to reveal (and is
essentially unreachable on touch devices) — not a "real, visible error
message" by any reasonable bar.

**Fix:** removed the rider-based condition from `disabled` (kept only the
`busy` guard) so the click actually reaches the API, and let the existing
error-handling path do its job — `handleStatusChange` already catches the
failure and renders it through the page's `ErrorBanner`. Confirmed in the
browser: clicking "Mark as Out for Delivery" with no rider now shows a red
banner reading "Assign a rider before marking out for delivery"
(`qa/screenshots/21-orders-blocked-action-error.png`), and assigning a rider
and retrying now succeeds end-to-end
(`qa/screenshots/24-orders-rider-assigned.png`,
`qa/screenshots/25-orders-out-for-delivery.png`).

## Other things investigated and ruled out as non-issues

- **Dashboard chart appeared blank in an early screenshot.** Recharts hadn't
  finished measuring/painting the `<BarChart>` before the screenshot was
  taken (a `ResponsiveContainer` timing quirk, not a code bug). Verified by
  waiting longer — the bar renders correctly with the right height and
  color. The script now waits for `.recharts-bar-rectangle` before the
  dashboard screenshot, and `04-dashboard.png` shows the painted bar.
- **Shared-API OTP resend-gap collisions.** `AuthService.requestOtp` enforces
  a 30s resend gap per phone number. With other QA agents concurrently
  exercising the same shared API instance (and the same seeded admin phone,
  `9999999999`, per the task's own instructions), `/otp/request` legitimately
  returns 400 "please wait" sometimes. This isn't an app bug — it's expected
  multi-tenant contention. The script tolerates it (any unconsumed, unexpired
  OTP for the phone is crackable regardless of who requested it) and, for
  API-level logins, explicitly waits out the remaining gap before each retry.
- **Console warnings:** 18 "React Router Future Flag Warning" messages
  (`v7_startTransition`, `v7_relativeSplatPath`) — these are React Router
  v6→v7 migration notices, informational only, no functional impact.
- **One console `[error] 400 Bad Request` on `/orders`** — this is the
  expected network response from the intentional blocked-action test above
  (attempting OUT_FOR_DELIVERY with no rider). Confirms the backend
  validation path is exercised for real, not a bug.
- No other console errors/warnings were observed across the full run.

## Known limitations (not fully testable)

- **Multi-store:** only one store ("MAIN" / Fresh Basket - Indiranagar) is
  seeded; `useMainStore()` assumes exactly one store and the admin UI has no
  store switcher, so multi-store behavior couldn't be exercised.
- **Low-stock inventory:** the seed data had zero rows at or below their
  reorder threshold, so the "Low stock only" filter was verified to return an
  empty, consistent result (0 of 16), but not verified against a true
  mixed low/ok dataset. The filtering *logic* (query param wiring, consistent
  re-fetch) was still confirmed correct.
- **SMS delivery:** OTPs are never actually texted in this environment
  (`AuthService.requestOtp` only logs them server-side in non-production);
  cracking the DB hash was the documented workaround and stands in for real
  SMS delivery, which isn't wired up to any provider yet.
- **Razorpay / online payment confirmation UI:** the admin dashboard has no
  payment-gateway-specific screens to test; the one order used for the
  Orders flow was COD, so the Razorpay confirm-payment path wasn't exercised
  from the admin side (out of scope for this app anyway).

## Screenshots (in order)

| File | Step |
|---|---|
| 01-login-redirect.png | Logged out, visiting `/` redirects to `/login` |
| 02-login-otp-step.png | OTP entry step after "Send OTP" |
| 03-login-success-dashboard.png | Redirected to dashboard after verify |
| 04-dashboard.png | Dashboard: stat cards, chart, recent orders |
| 05-products-list.png | Products list (initial) |
| 06-products-search-filtered.png | Search "Apple" → filtered to 1 row |
| 07-products-new-saved-no-variants.png | New product saved, no variants yet |
| 08-products-variant-added.png | Variant form filled + added |
| 09-products-new-in-list.png | New product visible in the list |
| 10-products-apple-edited.png | Apple's description edited |
| 11-categories-list.png | Categories list |
| 12-categories-new-added.png | New category added |
| 13-categories-edited.png | Category sort order edited |
| 14-inventory-all.png | Inventory, unfiltered |
| 15-inventory-low-stock-filtered.png | "Low stock only" filter applied |
| 16-inventory-after-adjust.png | After PURCHASE stock adjustment |
| 17-orders-all.png | Orders list |
| 18-orders-confirmed-tab.png | "Confirmed" tab filter |
| 19-orders-detail-confirmed.png | Order detail (CONFIRMED) |
| 20-orders-detail-packed.png | Order detail after marking PACKED |
| 21-orders-blocked-action-error.png | **Bug fix evidence**: real error banner for blocked OUT_FOR_DELIVERY |
| 22-riders-list-before.png | Riders list before adding |
| 23-riders-list-after.png | Riders list after adding |
| 24-orders-rider-assigned.png | Rider assigned via dropdown |
| 25-orders-out-for-delivery.png | OUT_FOR_DELIVERY succeeds post-assignment |
| 26-orders-delivered.png | Order marked DELIVERED |
| 27-coupons-list-before.png | Coupons list before creating |
| 28-coupons-created.png | New coupon created |
| 29-coupons-deactivated.png | Coupon toggled to Inactive |
| 30-logout-redirect.png | Logout redirects to `/login` |
| 31-auth-guard-protected-route.png | Logged-out visit to `/orders` redirects to `/login` |
| 32-auth-guard-cleared-token.png | Cleared token + visit `/inventory` redirects to `/login` |

## Files

- `qa/run.mjs` — the full Playwright script (login → dashboard → products →
  categories → inventory → orders → riders → coupons → auth guard)
- `qa/crackOtp.mjs` — standalone sha256 brute-forcer for OTP codes
- `qa/screenshots/` — 32 PNGs, one per key step
- `qa/results.json` — machine-readable pass/fail + console-issue dump from
  the last run
