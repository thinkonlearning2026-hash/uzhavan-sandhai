# Setup guide

## 1. Requirements

- Node.js 20+ (you have 22.13 — fine)
- Docker Desktop (for Postgres and Redis)
- Git

## 2. First-time setup

```bash
npm install
npm run db:up            # starts Postgres (port 5433) and Redis (port 6379)
npm run db:migrate         # creates all database tables
npm run db:seed             # adds sample products + a dev admin account
npm run api                 # starts the API at http://localhost:3000/api
```

Copy `.env.example` to `apps/api/.env` and fill in real values before you go
anywhere near production. For local development the defaults work as-is.

## 3. Logging in during development

There is no SMS provider connected yet, so OTPs are printed to the API's
console instead of texted to a phone.

1. `POST /api/auth/otp/request` with `{ "phone": "9999999999" }` (this is the
   seeded dev admin's number — any 10-digit number starting 6-9 also works
   and creates a new customer account).
2. Look at the API terminal output for a line like `OTP for 9999999999: 412723`.
3. `POST /api/auth/otp/verify` with `{ "phone": "9999999999", "code": "412723" }`
   to get a JWT. Send it as `Authorization: Bearer <token>` on later requests.

## 4. API keys and external services you'll need

None of these are required to run the app locally with fake data. You need
them as you connect each real feature. Costs below are typical for a small
single-shop operation in India — check current pricing before committing.

| Service | Used for | Where it's needed | Get it from | Notes |
|---|---|---|---|---|
| **Razorpay** | UPI/card/wallet payments, refunds | API (checkout, webhooks) | [razorpay.com](https://razorpay.com) → Dashboard → API Keys | Needs KYC (PAN, bank account, business proof) before you can accept real payments. Use **test mode keys** while building — no KYC needed for test mode. |
| **SMS OTP provider** (MSG91 or Twilio) | Sending the login OTP by SMS | API (auth module) | [msg91.com](https://msg91.com) (cheaper for India, ~₹0.15/SMS) or [twilio.com](https://twilio.com) | MSG91 is the common choice for Indian apps. Needs DLT registration (a government spam-prevention process for sending SMS in India) — budget a few days for approval. |
| **Google Maps Platform** | Address autocomplete, showing store/delivery location, distance, rider navigation | Web, customer app, admin, delivery app | [console.cloud.google.com](https://console.cloud.google.com) → APIs & Services → Credentials | You'll need 3 APIs enabled: **Maps JavaScript API** (web map), **Places API** (address search/autocomplete), **Directions API** (rider navigation). Has a monthly free credit; restrict the key by domain/app to avoid abuse. |
| **Firebase Cloud Messaging (FCM)** | Push notifications (order updates, new order alerts for riders) | Customer app, delivery app, admin | [console.firebase.google.com](https://console.firebase.google.com) → create project → Cloud Messaging | Free. You'll get a server key (for the API to send pushes) and app config files (`google-services.json` for Android, `GoogleService-Info.plist` for iOS). |
| **Cloudflare R2** or **AWS S3** | Storing product images, logos, banners | API, admin (image upload) | [dash.cloudflare.com](https://dash.cloudflare.com) (R2 has no egress fees — cheaper) or [aws.amazon.com/s3](https://aws.amazon.com/s3) | Needed once you move off local/mock images. |
| **FSSAI license** | Legal requirement to sell food in India | Not a coding dependency — it's a business license | [foscos.fssai.gov.in](https://foscos.fssai.gov.in) | Required before real launch. Put the license number in Store settings. |
| **GSTIN** | Tax invoices | Billing/POS, admin, order invoices | Already have this if your shop is GST-registered | Put it in Store settings; the POS receipt prints it automatically. |

### Where keys go

Add real keys to `apps/api/.env` (never commit this file — it's in
`.gitignore`). Each front end that needs a public key (like the Google Maps
JS key, which is visible in browser code anyway) gets its own `.env` file
once that app is scaffolded as a real project — I'll add those `.env.example`
files when I wire up each app.

```
# apps/api/.env
DATABASE_URL=postgresql://veg:veg@localhost:5433/veg
JWT_SECRET=<generate a long random string>
PORT=3000
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
MSG91_AUTH_KEY=
GOOGLE_MAPS_SERVER_KEY=
FCM_SERVER_KEY=
```

### Suggested order to pick these up

1. **Google Maps** — cheapest to set up, unblocks the store-locator and
   address screens immediately.
2. **Razorpay (test mode)** — unblocks checkout development; switch to live
   keys only after KYC and once you're ready to take real money.
2. **MSG91** — start the DLT registration early since it's the slowest step.
3. **Firebase** — add once order tracking and the rider app need live pushes.
4. **Cloudflare R2 / S3** — add once you're tired of storing images locally.
5. **FSSAI + GSTIN** — business steps, not blocking development.

## 5. Common issues

- **`docker compose up` fails** — Docker Desktop isn't running. Start it and
  wait for it to finish starting before retrying.
- **Prisma migrate fails to connect** — check Postgres is up: `docker ps`
  should show a container on port 5433.
- **OTP never arrives in production** — you haven't connected an SMS
  provider yet; it still only logs to the console until MSG91/Twilio is wired in.
