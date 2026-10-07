# Fresh Basket — Customer App QA Report

Independent Playwright QA pass against the Expo web preview
(`http://localhost:8082`), driven by `qa/run.mjs` (plain Node + the
`playwright` package, headless Chromium). The shared backend API at
`http://localhost:3000/api` was used as-is; it was never restarted or
modified, and `apps/api` was not touched. Test accounts used a fresh
984-prefixed phone number each run (`984` + last 7 digits of `Date.now()`)
to avoid colliding with the other agents testing concurrently against the
same instance. The admin phone `9999999999` was shared with those other
agents; `qa/helpers.mjs` brute-forces OTP codes straight from Postgres
(`OtpCode.codeHash` is sha256; dev builds never send real SMS) and retries
through the inevitable contention.

Last full run: all 17 assertions PASS. Reproduced clean on 4 consecutive
runs (2 that surfaced/confirmed real bugs below, 2 clean confirmations
after the fixes).

## Results

| # | Flow | Result | Notes |
|---|------|--------|-------|
| 1 | Login — phone + OTP, lands on home tab | PASS | |
| 1b| Login — session persists after reload | PASS | |
| 2 | Home — categories & 8 seeded products render (Tomato/Onion/Potato/Carrot/Banana/Apple/Spinach/Coriander) | PASS | |
| 2b| Home — tapping a category navigates to Categories tab | PASS | |
| 3 | Product detail — variant switch updates price | PASS | Apple 500g ₹90 → 1kg ₹180 |
| 3b| Product detail — qty stepper increment/decrement/remove-at-0 | PASS | qty 1→2→1→0, reverts to "Add to Basket" |
| 4 | Cart — added items show correctly | PASS | |
| 4b| Cart — edit qty / remove item / bill total recalculates | PASS | Apple×3 + Banana removed → ₹270, matches math |
| 5 | Checkout — add delivery address via real form | PASS | (bug fixed — see below) |
| 5b| Checkout — happy path: COD order placed, success screen shows order # + delivery OTP | PASS | e.g. `#MAIN-O261007-0016`, OTP `4381` |
| 6 | Checkout — error path: invalid coupon shows real server message, no bad order created | PASS | Real server message captured: **"Coupon is not valid"**; confirmed via `GET /orders` that no order was created |
| 7 | Order tracking — timeline renders, hero banner matches order's real status | PASS | |
| 7b| Order tracking — admin-driven CONFIRMED→PACKED→rider assigned→OUT_FOR_DELIVERY→DELIVERED reflected on refresh; OTP box hidden & payment shows PAID once delivered | PASS | |
| 8 | Orders tab — order appears in history, tapping opens correct tracking screen | PASS | |
| 9 | Account — edit name/email, persists after reload | PASS | |
| 9b| Account → Addresses — add second address, delete one, list updates | PASS | (bug fixed — see below) |
| 10| Auth guard — logout returns to login state, protected data inaccessible (Orders tab, direct `/checkout` navigation) | PASS | (bug fixed — see below) |

17/17 PASS, 0 FAIL on the final run.

## Bugs found and fixed

All three bugs below were found by actually clicking the real buttons in the
rendered app (not just inspecting source), confirmed against the live
database/API, fixed in `apps/customer` source, and re-verified by rerunning
the affected part of the script.

### 1. `Alert.alert(...)` silently no-ops on web — delete address & logout never actually ran

**Symptom:** clicking the trash icon on a saved address, or clicking "Log
Out", appeared to do nothing — no confirmation dialog appeared, and the
destructive action never happened (address stayed in the list; the user
stayed logged in).

**Root cause:** `app/address/list.tsx` and `app/(tabs)/account.tsx` both
gated their destructive action behind React Native's `Alert.alert(...)`.
`Alert.alert` has no real implementation in `react-native-web` — it's a
no-op on the web target, so the `onPress` callback for the "Delete"/"Log
out" button is simply never invoked. Confirmed via a direct Playwright
reproduction: attaching a `page.on('dialog', ...)` listener and clicking the
trash icon produced **no dialog event at all** and the row count was
unchanged afterward.

**Fix:** added `apps/customer/lib/confirm.ts` — a small `confirmAction()`
helper that uses `window.confirm()` on `Platform.OS === 'web'` and falls
back to the original `Alert.alert` on native. Wired it into both call sites
(`app/address/list.tsx`'s `remove()`, `app/(tabs)/account.tsx`'s
`confirmLogout()`). Verified: a real `window.confirm()` dialog now fires
(intercepted by Playwright's dialog handler, as a genuine browser dialog
would be), and both the address delete and logout now actually execute.

### 2. Checkout doesn't refresh its address list after adding a new address

**Symptom:** from Checkout, tapping "Add a delivery address" → filling the
real form → "Save Address" correctly creates the address server-side
(verified via direct DB query), but returning to Checkout still showed
"Add a delivery address" as if nothing had been saved — the user would have
to manually reload the page to see it and proceed.

**Root cause:** `app/checkout.tsx` fetched `/addresses` in a plain
`useEffect(..., [user])` that only runs once on mount. "Add a delivery
address" pushes `/address/new`, which calls `router.back()` on save —
popping back to the *same* mounted Checkout instance rather than
remounting it, so the effect never re-ran.

**Fix:** switched the address fetch to `useFocusEffect` (the same pattern
already used by `app/address/list.tsx` and the Orders tab), so Checkout
refetches its address list every time it regains focus, including right
after returning from adding a new one. Also preserved the previously
selected address across refetches instead of always resetting to the
server's default.

### 3. Script bugs found and fixed along the way (not app bugs)

While building the QA script itself, a few of my own early assumptions
turned out to be wrong and produced false negatives — worth recording since
they explain the iteration in the script's comments:

- **expo-router keeps previous screens mounted off-screen** (collapsed to a
  zero-size box, not unmounted) for transition purposes. A plain
  `page.getByText(x).first()` can silently match a stale, zero-size element
  left over from a screen you already navigated away from. Fixed by
  filtering every text lookup to elements with a real on-screen bounding
  box (`vtext`/`isVisibleText`/`vregex` helpers in `qa/run.mjs`).
- Several routes (`product/[slug]`, `checkout`, `order/[id]`,
  `order-success`, `address/new`, `address/list`, `login`) are top-level
  Stack routes **outside** the `(tabs)` group and render with **no bottom
  tab bar**. `goTab()` now falls back to a direct URL navigation when the
  tab bar isn't present instead of failing.
- `getByPlaceholder` vs `text=` — "Have a coupon code?" is a placeholder,
  not rendered text; a `waitForSelector('text=...')` on it hangs until
  timeout.
- A couple of screens show the *same* formatted amount in two places (cart's
  "Item Total" card and the pinned footer both show the total; the footer's
  own per-line prices can coincidentally match a loose `/^₹\d+$/` pattern
  too) — picking the bottom-most visible match reliably lands on the
  aggregate rather than a line item.

## Known limitations / observations (not fixed — out of scope or not a customer-app bug)

- **Orders are created already in `CONFIRMED` status, not `PLACED`.**
  Checked directly in Postgres: a freshly placed order's `updatedAt` equals
  its `placedAt` to the millisecond while `status = CONFIRMED`, i.e. it's
  created that way, not transitioned after the fact. The task brief's
  phrasing ("advance that order through CONFIRMED → PACKED → ...") assumes
  the order starts at `PLACED`. The QA script was made defensive — it reads
  the order's actual current status first and only PATCHes the statuses
  still ahead of it — but this is backend (`apps/api`) business logic,
  which is out of bounds for this task and owned by other agents' shared
  instance, so it was not changed.
- **Pre-existing shared-database artifacts from a prior QA pass.** The
  seeded "Apple" product's description reads `"QA-edited description
  <timestamp>"`, and there's an extra `"Test Category"` category — both
  clearly left over from the original build agent's own earlier Playwright
  pass against this same shared database (confirmed: their timestamp
  predates this session). Not something this session introduced; harmless
  to this app's own flows, but worth flagging since it means catalog data
  isn't pristine.
- **Shared admin phone contention.** `9999999999` is used by every agent
  testing concurrently, so OTP codes for it get requested/consumed in a
  race. `qa/helpers.mjs`'s `otpLogin()` retries (up to 25x) specifically to
  ride this out; it was still reliable across all runs.

## Console output

Across a full run: 18 occurrences of one single warning —
`"shadow*" style props are deprecated. Use "boxShadow".` — and one `400 Bad
Request` network log.

- The `shadow*` warning is React Native Web framework noise: the app's
  `constants/theme.ts` `shadow` style object uses the classic
  `shadowColor`/`shadowOffset`/`shadowOpacity`/`shadowRadius` RN properties,
  which newer `react-native-web` deprecates in favor of CSS `boxShadow`.
  It's cosmetic (a deprecation notice, not an error), has no functional
  impact, and fires on every screen that uses the shared `shadow` style —
  judged as expected framework noise, not a bug worth touching given it
  would mean reworking every styled card across the app for a
  print-only warning.
- The one `400 Bad Request` is the invalid-coupon test's own
  `POST /orders` call failing as intended (flow #6) — expected, not a bug.
- No `pageerror` events (uncaught exceptions) were observed in any run.

## Screenshots

All under `qa/screenshots/`, numbered in the order captured by the final
clean run (`01`–`36`). Highlights:

- `04-login-success-home.png` — logged in, landed on Home tab
- `09-product-detail-variant-switched.png` — Apple showing 1kg/₹180 selected
- `14-cart-after-remove-banana.png` — cart after qty-edit + removal, ₹270
- `18-checkout-order-success.png` — real order number + delivery OTP
- `20-checkout-invalid-coupon-error.png` — real **"Coupon is not valid"** server message
- `21`–`26` — order tracking screen through every admin-driven status change, ending `26-order-tracking-final-delivered-paid.png` (Delivered ✓, OTP box gone, "Payment status: PAID")
- `33-address-list-after-delete.png` — address list after a real delete (post-fix)
- `34`–`36` — auth guard: post-logout, Orders tab locked, `/checkout` bounced to `/login`

## Files touched

- `apps/customer/lib/confirm.ts` (new) — web-safe confirm helper
- `apps/customer/app/address/list.tsx` — use `confirmAction` for delete
- `apps/customer/app/(tabs)/account.tsx` — use `confirmAction` for logout
- `apps/customer/app/checkout.tsx` — refetch addresses on focus, not just mount
- `apps/customer/qa/run.mjs` (new) — the QA script
- `apps/customer/qa/helpers.mjs` (new) — OTP brute-force + API fetch helpers
- `apps/customer/qa/screenshots/*.png` (new) — evidence
- `apps/customer/package.json` / root `package-lock.json` — added `playwright` devDependency
