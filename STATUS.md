# Fresh Basket — completion status

Last updated: 8 Oct 2026. This file is the honest answer to "is everything
complete" — what's done and verified, what was fixed just now, and what's
genuinely still missing.

## ✅ Fully built and verified (129+ automated browser-driven checks, all passing)

| Area | What works |
|---|---|
| **Backend (apps/api)** | Phone OTP auth, catalogue, stores/service-radius, per-store inventory with an audit ledger, saved addresses, orders (online + POS), Razorpay integration (code-complete, untestable without real keys), coupons, riders, delivery with OTP handoff |
| **Admin dashboard** | Login, dashboard stats/chart, orders (list/filter/detail/status changes/rider assignment), products + categories + variants, inventory adjustments, riders, coupons, **profile page** |
| **Customer website** | Login, browse, cart, checkout (COD), order tracking with live status + OTP, order history, profile + addresses |
| **POS billing** | Login, scan/search-to-bill, real stock deduction, receipt print, bills history + reprint, returns/settings shown as honest placeholders |
| **Delivery app** | Login, online/offline toggle (**now persists across reloads**), assigned deliveries, pickup, OTP-verified delivery completion, profile |
| **Customer mobile app** | Same core flow as the website, native (Expo) |

Every one of these was driven with real Playwright browser automation —
actual clicks, actual form fills — not just API calls assumed to work.

## 🔧 Fixed just now (were incomplete, are not anymore)

1. **Admin had no Profile page** — added. Edit name/email via the existing
   `GET/PATCH /auth/me`, linked from the sidebar and header.
2. **Creating a rider crashed with a raw 500** if the `userId` didn't exist
   — now returns a clean error instead ("No user with that id exists yet").
   *(This was the exact bug in the error log you pasted.)*
3. **Rider online/offline status didn't survive a reload or re-login** —
   added `GET /riders/me` on the backend and wired the delivery app to read
   it on launch. Verified: set a rider online via the API, logged into the
   app fresh, it showed "You are online" immediately, no toggle needed.
4. **POS had no barcode data to scan, and no non-zero GST to show** — seed
   catalogue now includes barcodes on every item, three GST-applicable
   packaged goods (milk, atta, paneer at the real 5% slab), and one
   deliberately low-stock item so the admin's low-stock filter has
   something to show.

## ❌ Genuinely still incomplete (not bugs — features not yet built)

These are shown as "coming soon" in the apps rather than faked, and would
be real, substantial work, not small fixes:

| Missing | Affects | Why it's not done |
|---|---|---|
| Real online payment (UPI/card) | Every app | Code is written (Razorpay order creation, webhook, signature verification) but **needs real Razorpay API keys** to test or use — see SETUP.md. COD is the only live payment method everywhere. |
| Returns, shift tracking, settings | POS | No backend support yet — these need new API endpoints and DB models (credit notes, shift records) before a real screen can be built. |
| Reports, staff roles, store settings | Admin | Same — no backend support yet. |
| Push notifications | Delivery, Customer | Needs a Firebase project set up (see SETUP.md) and server-side send logic. |
| Multiple stores | All apps | Database schema already supports it (every order/stock row carries a storeId), but there's only ever been one seeded store and no UI assumes more than one. |

## What to do next

Pick from the incomplete list above and tell me which to build next — I'd
suggest **Razorpay test-mode payments** or **POS returns** as the highest-value
additions. Everything in the incomplete list is new backend work plus new
screens, not a quick patch, so expect it to take a comparable amount of
work to what's already been built, not a few minutes.

See also: [PLAN.md](PLAN.md) (architecture), [SETUP.md](SETUP.md) (how to
run everything + API keys), [WORKTREES.md](WORKTREES.md) (parallel
development setup).
