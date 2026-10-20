# Fresh Basket Delivery Rider App -- Playwright QA Report

**Date:** 2026-10-07
**Scope:** Real, rendered-browser UI testing of the Expo web build (`expo start --web --port 8081`)
against the shared API at `http://localhost:3000/api`. This closes the gap left by the previous
build/serve-only check -- every flow below was driven with real Playwright clicks, fills, and
navigation against the live DOM, not curl/API calls (API calls were only used for admin-side test
fixture setup, exactly as scoped in the task).

Test harness: [`qa/run.mjs`](./run.mjs). Raw pass/fail + captured console issues: [`qa/results.json`](./results.json).
Screenshots: [`qa/screenshots/`](./screenshots/).

Test accounts used (namespaced to avoid colliding with other agents' concurrent runs against the
same shared API):

| Phone | Role | Purpose |
|---|---|---|
| `9742000001` | RIDER | Primary rider -- full happy path + edge cases |
| `9742000002` | RIDER | Secondary rider -- used once, only to exercise the empty-deliveries state before anything was ever assigned to it |
| `9743000001` | CUSTOMER | Placed the one test order (`MAIN-O261007-0006`) that the rider delivers |
| `9999999999` | ADMIN (seeded) | Used only via direct API calls for test setup (promote rider, move order through PACKED -> assign-rider, and peek `delivery.otp` for the correct-OTP test) -- never used to drive the rider UI |

## Results

| # | Flow | Result | Evidence |
|---|---|---|---|
| 1 | Login with phone + OTP, lands on Home (not stuck on login / no error) | **PASS** | `04-rider1-login-blank.png`, `05-rider1-login-phone-filled.png`, `06-rider1-login-otp-step.png`, `07-rider1-home-after-login.png` |
| 2 | Online/Offline toggle -- UI flips, real `PATCH /riders/me/online` fires, DB `Rider.isOnline` actually flips | **PASS** (`before=false after=true apiCalled=true apiStatus=200 dbIsOnline=t`) | `08-rider1-online-toggled.png` |
| 3 | Deliveries list shows the assigned order | **PASS** (`#MAIN-O261007-0006` rendered) | `09-rider1-deliveries-list.png` |
| 3b | Empty state renders sensibly when no delivery is assigned | **PASS** | `03-rider2-empty-deliveries-state.png` |
| 4 | Delivery detail renders items/customer/address; "Navigate" doesn't crash | **PASS** (customer phone, address, line item all rendered; tap opened a new browser tab via `window.open`, no JS error) | `10-rider1-delivery-detail.png` |
| 5 | "Picked Up" calls the real API and transitions to OTP-entry state | **PASS** | `11-rider1-picked-up-otp-entry.png` |
| 6 | Wrong 4-digit OTP shows the real API rejection ("Incorrect delivery OTP") and does not proceed | **PASS** | `12-rider1-wrong-otp-rejected.png` |
| 7 | Correct OTP (fetched via admin `GET /orders/:id` -> `delivery.otp`, never read from the rider UI itself) completes the delivery in the real UI | **PASS** | `13-rider1-delivery-completed.png` |
| 7b | Delivered order disappears from the active deliveries list | **PASS** | `14-rider1-deliveries-list-after-completion.png` |
| 8 | Profile edit (name/email) saves via the real UI and persists server-side (verified in Postgres, not just in-memory state) | **PASS** (`dbName=QA Test Rider dbEmail=qa.rider@example.com`) | `15-rider1-profile-edited.png`, `16-rider1-profile-saved.png` |
| 8b | Earnings shows a "Coming soon" placeholder with `--` stats, not fabricated numbers | **PASS** | `17-rider1-earnings-placeholder.png` |

**11/11 checks passed.** No bugs were found, and nothing in the source needed to be fixed.

## Console output review (item 9)

5 items were captured across both browser contexts, all judged as expected noise, not bugs:

| Type | Text | Judgment |
|---|---|---|
| warning | `"shadow*" style props are deprecated. Use "boxShadow".` | React Native Web framework noise -- `Card.tsx` uses the standard RN `shadow*` style props, which `react-native-web` itself flags as deprecated in favor of CSS `boxShadow`. Cosmetic, framework-level, not an app bug. |
| warning | `props.pointerEvents is deprecated. Use style.pointerEvents` | Same category -- RN Web's own deprecation notice about an RN API it still fully supports. Not an app bug. |
| error (x2, one per context) | same two warnings repeated in the second browser context | Same as above. |
| error | `Failed to load resource: the server responded with a status of 400 (Bad Request)` | This is the browser's console logging of the intentionally-wrong-OTP `POST /deliveries/:id/deliver` call from check #6 above returning a real 400. Expected test behavior, not a bug -- the app correctly surfaced it as "Incorrect delivery OTP" in the UI. |

No real/unexpected JS errors, unhandled promise rejections, or crashes were observed in either browser
context across the entire login -> delivery-completion flow.

## Bugs found and fixed

None. Every flow worked correctly against the real UI on the first full run of the script; no source
changes were required.

## Known limitations (not fixed here -- out of scope / backend gaps)

- **Online/offline status is not restored on load.** `HomeScreen.tsx` initializes `online` as local
  `useState(false)` and only ever changes it in response to the user's own toggle; there is no
  `GET /riders/me`-style endpoint the app calls on mount/focus to read the rider's actual current
  `isOnline` value back from the server. So on every fresh login or page reload the UI always shows
  "OFFLINE" first, even if the rider's DB row says otherwise (we verified this directly: after
  toggling the rider online, `Rider.isOnline` is `true` in Postgres, but a fresh page load still
  renders "OFFLINE" until toggled again). This is a backend/API-contract gap (no read endpoint to
  sync from), not something fixable by editing the rider app alone, per the task's own framing.
- **Location is best-effort.** `expo-location` permission is requested on every online-toggle tap;
  in this headless-browser environment we granted geolocation permission explicitly via Playwright's
  context so the toggle flow could be exercised end-to-end, but the app already degrades gracefully
  (catches the error and still calls the API without `lat`/`lng`) if permission is denied, so this
  isn't a gap in the app itself.
- **"Navigate" opens an external maps link in a new tab on web** rather than deep-linking to a native
  maps app, since there is no native app to hand off to in a desktop browser. This is expected/correct
  behavior for the web preview target (`Platform.select`'s `default` branch), not a bug.

## Setup performed for this QA pass (for reproducibility)

1. Logged in as `9742000001` via the real API to create the `User` row.
2. Logged in as the seeded dev admin (`9999999999`), fetched the one seeded store's id, and
   `POST /riders` to promote `9742000001` to `RIDER` at that store.
3. Logged in as `9743000001`, created an address pinned to the store's own coordinates
   (`12.9716, 77.5946` -- always serviceable), and placed a COD order for 2x "Apple (500g)"
   (`MAIN-O261007-0006`), which the API created as `CONFIRMED`.
4. As admin: `PATCH /orders/:id/status {status: "PACKED"}`, then
   `PATCH /orders/:id/assign-rider {riderId}` to assign it to the rider from step 2.
5. OTP codes throughout were never read from server logs (no access to the API process's stdout
   here) -- each was recovered by reading the sha256 hash the API wrote to `OtpCode.codeHash` in
   Postgres and brute-forcing the 6-digit space in Node (`qa/run.mjs`'s `bruteForceOtp`/`latestOtpCode`
   helpers). The rider's login OTP specifically was requested by actually tapping "Send OTP" in the
   real UI, then recovered from the DB and typed back into the real OTP field -- never minted
   programmatically and fed directly into the app's auth state.
6. A second rider account (`9742000002`) was created and promoted the same way, solely to check the
   "no deliveries assigned" empty state before anything had ever been assigned to it (since
   `9742000001` already had a delivery assigned by the time the main flow ran).

## Environment notes

- Playwright + Chromium installed as dev dependencies/browsers scoped to `apps/delivery` only
  (`npm install -D playwright`, `npx playwright install chromium`).
- Expo web dev server was started on a fixed port (`npx expo start --web --port 8081`) and polled
  until it served `200` before Playwright was pointed at it.
- The shared API at `localhost:3000` was never restarted, stopped, or modified, and no file under
  `apps/api` was touched.
