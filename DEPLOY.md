# Deploying to a Hostinger VPS

This covers putting the API, Admin dashboard, and customer web storefront
onto a VPS, plus building the POS desktop installer. The Customer and
Delivery mobile apps are *not* part of this — those go through Expo/EAS
to the app stores (a separate process).

Pieces and where they end up:

| Piece | What it is | Where it runs |
|---|---|---|
| `apps/api` | NestJS backend + Postgres + Redis | Docker containers on the VPS |
| `apps/admin` | Admin dashboard (React) | Static files, served by nginx |
| `apps/web` | Customer web storefront (React) | Static files, served by nginx |
| `apps/pos` | Billing counter app | Built into a Windows `.exe`, installed on the counter PC — not hosted on the VPS |

You'll end up with something like:
- `https://yourdomain.com` — the customer web storefront
- `https://admin.yourdomain.com` — the admin dashboard
- `https://api.yourdomain.com` — the backend, used by every app

## 0. Before you start

- A domain name, with these DNS **A records** pointed at your VPS's IP address:
  `yourdomain.com`, `www.yourdomain.com`, `admin.yourdomain.com`, `api.yourdomain.com`
  (DNS changes can take up to a few hours to propagate — do this first.)
- SSH access to the VPS (Hostinger gives you the IP + root password/key in hPanel).
- This guide assumes Ubuntu (Hostinger's default VPS template). Commands assume you're logged in as `root`; prefix with `sudo` otherwise.

## 1. One-time VPS setup

SSH in (or use Hostinger's browser terminal), then check what's already
there before installing anything — **if this VPS already hosts other
sites**, don't blindly reinstall Docker/nginx/Node, since that can
disrupt what's already running:

```bash
ssh root@YOUR_VPS_IP

node -v        # need 18+; skip the Node install below if present
npm -v
docker --version
nginx -v 2>&1 || systemctl status nginx
certbot --version
git --version
```

Install only whatever's actually missing from that list:

```bash
# Docker (only if not already installed)
curl -fsSL https://get.docker.com | sh

# Node.js 22 (only if missing — don't reinstall over an existing Node if
# another app on this VPS depends on it; a version mismatch could break it)
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs

# nginx + certbot + git (only whichever of these is missing)
apt-get update
apt-get install -y nginx certbot python3-certbot-nginx git
```

**If this VPS already runs another app on port 3000** (check with
`ss -tlnp | grep :3000`), this guide already accounts for that —
`docker-compose.prod.yml` binds the API container to host port `3001`
instead, and `deploy/nginx/api.conf` proxies to that port. If your VPS
is clean, you don't need to change anything.

## 2. Get the code onto the VPS

```bash
cd /opt
git clone https://github.com/thinkonlearning2026-hash/uzhavan-sandhai.git veg
cd veg
npm install
```

(If the repo is private, you'll need a GitHub [personal access token](https://github.com/settings/tokens) — use `https://<token>@github.com/...` as the clone URL, or set up a deploy key instead.)

## 3. Configure production secrets

```bash
cp .env.production.example .env.production
```

Edit `.env.production` and fill in:
- `POSTGRES_PASSWORD` — generate with `openssl rand -hex 24`
- `JWT_SECRET` — generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `CORS_ORIGINS` — `https://admin.yourdomain.com,https://yourdomain.com,https://www.yourdomain.com`
- Leave the `RAZORPAY_*` keys blank for now.

## 4. Start the backend

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

This builds the API image and starts Postgres, Redis, and the API (bound to `127.0.0.1:3000` — not public yet, nginx will expose it).

Apply the database schema:

```bash
docker compose -f docker-compose.prod.yml exec api npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
```

### Optional: bring over your existing shop data

If you want to keep the real products/categories/staff/orders you've already set up locally instead of starting empty, dump your local dev database and restore it here instead of running `migrate deploy` fresh:

```bash
# On your own PC (where the dev Postgres container runs):
docker exec vegetables-postgres-1 pg_dump -U veg veg > veg_dump.sql
scp veg_dump.sql root@YOUR_VPS_IP:/opt/veg/

# On the VPS:
cat veg_dump.sql | docker compose -f docker-compose.prod.yml exec -T postgres psql -U veg -d veg
```

## 5. Build and deploy the Admin dashboard and web storefront

Still on the VPS, in `/opt/veg`:

```bash
VITE_API_URL=https://api.yourdomain.com/api npm run build --workspace=@vegetables/admin
mkdir -p /var/www/admin
cp -r apps/admin/dist/* /var/www/admin/

VITE_API_URL=https://api.yourdomain.com/api npm run build --workspace=@veg/web
mkdir -p /var/www/web
cp -r apps/web/dist/* /var/www/web/
```

## 6. Set up nginx

Copy the three example configs from the repo and edit the domain in each.
Named `ulavan-*` here, not just `api`/`admin`/`web`, in case this VPS
already has other sites' configs with similar generic names:

```bash
cp deploy/nginx/api.conf /etc/nginx/sites-available/ulavan-api
cp deploy/nginx/admin.conf /etc/nginx/sites-available/ulavan-admin
cp deploy/nginx/web.conf /etc/nginx/sites-available/ulavan-web
# edit each file: replace "yourdomain.com" with your real domain

ln -s /etc/nginx/sites-available/ulavan-api /etc/nginx/sites-enabled/
ln -s /etc/nginx/sites-available/ulavan-admin /etc/nginx/sites-enabled/
ln -s /etc/nginx/sites-available/ulavan-web /etc/nginx/sites-enabled/

nginx -t   # should say "syntax is ok"
systemctl reload nginx
```

## 7. Turn on HTTPS (free, via Let's Encrypt)

```bash
certbot --nginx -d api.yourdomain.com -d admin.yourdomain.com -d yourdomain.com -d www.yourdomain.com
```

Certbot edits the nginx configs in place to add the HTTPS blocks and auto-renews every 90 days on its own.

## 8. Verify

- `https://api.yourdomain.com/api/stores` should return a `401` (means it's up — that route needs login).
- `https://admin.yourdomain.com` should load the login page.
- `https://yourdomain.com` should load the storefront.

## 9. Build the POS installer

This runs on whatever Windows PC you're building from (your own machine, not the VPS):

```bash
cd apps/pos
VITE_API_URL=https://api.yourdomain.com/api npm run electron:build
```

This produces an installer under `apps/pos/release/`. Copy that `.exe` to the counter PC and install it there — it talks to the real deployed API from then on, no local server needed.

## Future updates

Back up the database first. Then, in `/opt/veg`:

```bash
git pull --ff-only origin main

# API: build, update the database, then switch over
docker compose -f docker-compose.prod.yml --env-file .env.production build api
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm api npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
docker compose -f docker-compose.prod.yml --env-file .env.production up -d

# Admin and website, built with the same Node and npm versions as the API
docker run --rm -v /opt/veg:/app -w /app -e VITE_API_URL=https://api.yourdomain.com/api node:22-alpine sh -c "npx -y npm@11.15.0 ci --ignore-scripts && npm run build --workspace=@vegetables/admin && npm run build --workspace=@veg/web"
cp -r apps/admin/dist/* /var/www/admin/
cp -r apps/web/dist/* /var/www/web/
```

Don't run plain `npm install` on the server: it rewrites `package-lock.json`,
and the next `git pull` then refuses to run. npm 10 also can't read this lock
file, which is why npm 11.15.0 is named above and in `apps/api/Dockerfile`.

## Phone apps

Installed copies of the customer and rider apps talk to
`https://api.ulavansanthai.shop/api` (`LIVE_API` in `apps/customer/lib/api.ts`
and `apps/delivery/src/api/client.ts`). Update the server **before** handing
out new versions of the apps: the cart total, cancelling and account deletion
need the new server.

- **For the Play Store:** run `npx eas-cli build -p android --profile production`
  inside `apps/customer` or `apps/delivery`.
- **To build an APK on a Windows PC:** copy the repo to a short folder such as
  `C:\ub` first. From the normal folder the build stops with `mkdir ... No such
  file or directory`, because Windows limits how long file paths can be. Use
  JDK 17. Then, inside the app's folder: `npx expo prebuild -p android`,
  followed by `gradlew assembleRelease` in the new `android` folder.

## Login codes by SMS (Firebase)

Firebase texts and checks the codes for the website, the admin and both phone
apps. It is off until the server has its settings, and login works as before
until then.

1. In the [Firebase console](https://console.firebase.google.com), upgrade the
   project to the Blaze plan and set a budget alert. SMS is not free.
2. Authentication → Sign-in method: turn on **Phone**. While there, add one
   phone number for testing, with a fixed code. Google's app reviewers need it.
3. Authentication → Settings: under SMS region policy allow **India** only, and
   under Authorized domains add the website and admin domains.
4. Project settings → General: add Android apps `com.ulavansanthai.customer`
   and `com.ulavansanthai.delivery`, and one Web app.
5. Give each Android app the SHA-1 and SHA-256 of the key that signs it, or no
   codes arrive on phones. Play Store installs are signed by Google with a
   different key, so add that one too (Play Console → App signing).
6. Download `google-services.json` **after** step 5, put it in both
   `apps/customer` and `apps/delivery`, and build the apps again.
7. Update the server, admin and website, and install the new apps and POS
   (0.3.0 or later). Older apps can't log in once Firebase is on. People who
   are already logged in stay logged in.
8. Last, fill in the four `FIREBASE_` values in `.env.production` from the Web
   app's config and start the API again:

   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d
   ```

Try one login on the website before logging out of the admin. If it fails,
clear `FIREBASE_PROJECT_ID` and run the same command to go back.

**POS:** no SMS. The admin opens Staff → POS login code and reads it to the
cashier. It works once, for 15 minutes.

## Known gaps (not blockers, but worth knowing)

- **Login codes by SMS** need the Firebase setup below. Until then, set `SHOW_OTP_IN_RESPONSE` with care: while it is `true`, anyone can log in as any number.
- **Razorpay** is intentionally left blank — cash/COD/counter payments work fine without it.
- **Push notifications** need a Firebase project (Android) and Apple Developer account (iOS) plus an EAS build — separate from this VPS deployment.
- Uploaded photos are stored on the VPS's local disk (via the `uploads` Docker volume) — back it up along with the database if you ever care about those images surviving a VPS rebuild.
