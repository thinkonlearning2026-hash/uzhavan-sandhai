# Ulavan Santhai — completion status

Last updated: 13 Oct 2026. This file is the honest answer to "is everything
complete" — what's done and verified, what was fixed, and what's genuinely
still missing.

## ✅ Fully built and verified (real browser automation, not just API calls)

| Area | What works |
|---|---|
| **Backend (apps/api)** | Phone OTP auth (with JWT revocation on deactivation), catalogue, multi-store support, per-store inventory with an audit ledger, saved addresses, orders (online + POS), Razorpay integration (code-complete, untestable without real keys), coupons, riders (with a concurrent-delivery cap), delivery with OTP handoff, returns/credit notes, shift tracking with cash reconciliation, staff roles, sales reports |
| **Admin dashboard** | Login, dashboard, orders, products/categories/variants, inventory, riders, coupons, profile, reports, staff, store settings, **multi-store switcher** |
| **Customer website** | Login, browse, cart, checkout (COD), order tracking with live status + OTP, order history, profile + addresses |
| **POS billing** | Login, scan/search-to-bill, real stock deduction, receipt print, bills history + reprint, **returns**, **shift open/close**, **shop-details settings** |
| **Delivery app** | Login, online/offline toggle (persists across reloads), assigned deliveries, pickup, OTP-verified delivery completion, profile |
| **Customer mobile app** | Same core flow as the website, native (Expo) |

## 🔒 Security hardening (done)

- Real JWT secret generated; the app refuses to boot in production with the
  placeholder `change-me`.
- CORS restricted to an allowlist instead of accepting any origin.
- `helmet()` security headers added.
- Rate limiting: 100 req/min global default per IP, tighter limits on OTP
  request/verify specifically.
- A rider can't be assigned more than 3 concurrent active deliveries —
  previously unlimited.
- **Deactivating an account now invalidates its existing token immediately**
  instead of leaving it valid for up to 30 days (JWT carries a token-version
  claim, checked against the DB on every request).

## ❌ Genuinely still incomplete

| Missing | Affects | Why it's not done |
|---|---|---|
| Real online payment (UPI/card) | Every app | Code is written (Razorpay order creation, webhook, signature verification) but **needs real Razorpay API keys** to test or use — see SETUP.md. COD is the only live payment method everywhere. |
| Push notifications | Delivery, Customer | Needs a Firebase project set up (see SETUP.md) and server-side send logic. |
| Automatic rider dispatch | Delivery assignment | Deliberately deferred — riders are in-house staff, so manual assignment (now with a safety cap) is the right fit for now. Revisit once this matters at scale. |
| POS returns/shifts — no staff-side discount-limit enforcement | POS | A cashier can enter any manual discount; there's no admin-set cap requiring a manager PIN above a threshold, as originally discussed. Not built. |

## What to do next

Pick from the incomplete list above. Razorpay test-mode payments need you
to get test API keys from a Razorpay account first — tell me when you have
them and I'll wire up the real checkout flow. Everything else in that list
is new scope, not a quick patch.

See also: [PLAN.md](PLAN.md) (architecture), [SETUP.md](SETUP.md) (how to
run everything + API keys), [WORKTREES.md](WORKTREES.md) (parallel
development setup).
