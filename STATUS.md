# Ulavan Santhai — completion status

Last updated: 24 Dec 2026. This file is the honest answer to "is everything
complete" — what's done and verified, what was fixed, and what's genuinely
still missing.

## ✅ Fully built and verified (real browser automation, not just API calls)

| Area | What works |
|---|---|
| **Backend (apps/api)** | Phone OTP auth (with JWT revocation on deactivation), catalogue, multi-store support, per-store inventory with an audit ledger, saved addresses, orders (online + POS), Razorpay integration (code-complete, untestable without real keys), coupons, riders (with a concurrent-delivery cap), delivery with OTP handoff, returns/credit notes, shift tracking with cash reconciliation, staff roles, sales reports |
| **Admin dashboard** | Login, dashboard, orders, products/categories/variants, inventory, riders, coupons, profile, reports, staff, store settings, **multi-store switcher** |
| **Sales Management (admin)** | Purchases, wastage and expenses entry, item-wise daily sales from the bills, stock summary with reorder levels, profit overview, CSV export. Checked by `apps/api/qa/sales.mjs` |
| **Bargained bills (POS)** | Cashier enters the agreed amount; receipt, cash drawer, refunds and reports all use it. Optional limit for cashiers in admin Settings |
| **Customer website** | Login, browse, cart, checkout (COD), order tracking with live status + OTP, order history, profile + addresses |
| **POS billing** | Login, scan/search-to-bill, real stock deduction, receipt print, bills history + reprint, **returns**, **shift open/close**, **shop-details settings** |
| **Delivery app** | Login, online/offline toggle (logging out also goes offline), assigned deliveries, amount to collect, pickup, OTP-verified delivery completion, today's cash to hand over, history, profile. Shares the rider's location while another app such as Google Maps is open |
| **Customer mobile app** | Browse, cart with the real total (coupon, delivery fee, stock, today's prices), checkout (pay on delivery), order tracking, cancel before packing, order again, saved addresses with editing, call the shop, delete account. Server side checked by `apps/api/qa/app.mjs` |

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
| Push notifications | Delivery, Customer | The apps and server both have the code, but Android delivers nothing until a Firebase project is set up (see SETUP.md). Until then riders see new orders when the app refreshes itself, every 20 seconds while it is open. |
| Live map of the rider | Customer app (Android) | Needs a Google Maps key in `apps/customer/.env`. Without one the order page shows distance and minutes only. |
| Play Store / App Store release | Delivery, Customer | Needs your store accounts and an EAS build. |
| Real SMS for login codes | Every app | Built with Firebase, but off until the Firebase project is set up and its values are on the server (steps in DEPLOY.md). No real SMS has been sent yet. Until then, while `SHOW_OTP_IN_RESPONSE=true`, the login code is shown to whoever asks for it, so **anyone can sign in as anyone, admin included**. |
| Cancelling a paid online order | Orders | The order is marked refunded, but no money is sent back; refund it by hand in Razorpay. |

## What to do next

Pick from the incomplete list above. Razorpay test-mode payments need you
to get test API keys from a Razorpay account first — tell me when you have
them and I'll wire up the real checkout flow. Everything else in that list
is new scope, not a quick patch.

See also: [PLAN.md](PLAN.md) (architecture), [SETUP.md](SETUP.md) (how to
run everything + API keys), [WORKTREES.md](WORKTREES.md) (parallel
development setup).
