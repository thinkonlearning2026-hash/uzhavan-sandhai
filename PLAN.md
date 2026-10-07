# Vegetables Quick-Commerce Platform: Plan

Market: India. Payments: Razorpay (UPI, cards, COD). Single shop at launch, schema ready for multiple stores.

## Stack
| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere | One language, shared types |
| Monorepo | pnpm workspaces + Turborepo | Shared packages across apps |
| Backend | NestJS + Prisma | Structured, typed, good for large APIs |
| Database | PostgreSQL | Transactions for stock and orders |
| Cache / queues | Redis + BullMQ | Order assignment, notifications |
| Realtime | Socket.IO | Order tracking, new-order alerts |
| Auth | Phone OTP (MSG91 or Twilio) + JWT | Standard for India |
| Payments | Razorpay | UPI, cards, webhooks, refunds |
| Maps | Google Maps / Mappls | Address, distance, navigation |
| Push | Firebase Cloud Messaging | Customer and delivery notifications |
| Customer web | Next.js | SEO, fast storefront |
| Customer app / Delivery app | React Native (Expo) | Shared code, one codebase each |
| Admin | React + Vite + shadcn/ui | Fast dashboard |
| POS billing | React + Vite in a Tauri/Electron wrapper (Windows), IndexedDB offline | Works without internet, prints receipts |
| Storage | Cloudflare R2 / S3 | Product images |
| Hosting | Docker; Railway/Render at first, then AWS | Simple start |

## Structure
```
apps/api  apps/web  apps/customer  apps/admin  apps/pos  apps/delivery
packages/shared (types, zod schemas, API client)  packages/ui
```

## Core data model
User (role: customer / admin / staff / rider), Address, Store, Category, Product, ProductVariant (unit: kg/g/piece, price, MRP, GST%), StoreInventory (store x variant, stock), Cart/CartItem, Order, OrderItem, Payment, Delivery (rider, status, timestamps), Coupon, Invoice (POS and online, GST fields), StockMovement (audit log), Rider.

Order flow: PLACED -> CONFIRMED -> PACKED -> OUT_FOR_DELIVERY -> DELIVERED (or CANCELLED / REFUNDED).

## Phases
| # | Phase | Deliverable |
|---|---|---|
| 0 | Setup | Monorepo, Docker Postgres/Redis, lint, CI, env config |
| 1 | API core | Auth, catalogue, inventory, stores, serviceable-area check |
| 2 | Admin | Login, product/category CRUD with images, stock, order list |
| 3 | Orders + payments | Cart, checkout, Razorpay, webhooks, stock reservation, coupons |
| 4 | Customer web | Browse, search, cart, checkout, order tracking, history |
| 5 | Delivery app | Rider login, assigned orders, status updates, navigation, earnings |
| 6 | POS billing | Quick billing, weighed items, GST invoice print, offline sync, shared stock |
| 7 | Customer mobile app | Port of web flows, push notifications |
| 8 | Polish and launch | Reports, refunds, rate limits, backups, monitoring, app store builds |

## Key decisions and risks
- **Stock consistency:** online orders and POS sales both write to StockMovement inside DB transactions, so shelf and app never disagree.
- **Offline POS:** bills are queued locally and synced; stock conflicts are resolved server-side.
- **Weighed items:** quantities stored as decimals (grams precision); price computed server-side only.
- **GST:** invoice numbering and tax breakdown follow Indian rules. Confirm with an accountant before launch.
- **Compliance:** FSSAI licence for selling food, Razorpay KYC, privacy policy and terms for the app stores.
- **Never trust the client:** prices, totals and stock checks happen on the server.
- **Multi-store later:** every inventory and order row already carries a storeId.

## Out of scope for v1
Rider auto-routing optimisation, subscriptions, loyalty wallet, multi-language UI, dynamic pricing.
