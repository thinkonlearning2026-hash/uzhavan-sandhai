// Fresh Basket customer web app — independent Playwright QA pass.
// Drives the real app in headless Chromium against the live API at
// http://localhost:3000/api. OTP codes are recovered by reading the
// sha256 hash straight out of Postgres and brute-forcing the 6-digit
// space (fast: ~1e6 hashes, well under a second per lookup).

import { chromium } from 'playwright';
import { execFileSync } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOT_DIR = path.join(__dirname, 'screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const WEB_BASE = 'http://localhost:5174';
const API_BASE = 'http://localhost:3000/api';
const PSQL = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
const DB_URL = 'postgresql://veg:veg@localhost:5433/veg';

const results = []; // { name, status: 'PASS'|'FAIL', note }
const consoleIssues = []; // { url, type, text }
let shotIdx = 0;

function record(name, ok, note = '') {
  results.push({ name, status: ok ? 'PASS' : 'FAIL', note });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${note ? ' — ' + note : ''}`);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function shot(page, label, fullPage = true) {
  shotIdx += 1;
  const file = `${String(shotIdx).padStart(2, '0')}-${label}.png`;
  // Note: fullPage screenshots in Chromium/Playwright stitch together
  // multiple scrolled captures, which makes `position: fixed` elements
  // (like our bottom tab bar) appear to "float" mid-page. That's a
  // screenshot-capture artifact, not a real rendering bug — verified
  // separately with viewport-only screenshots at several scroll depths,
  // where the fixed nav stays correctly pinned to the bottom. We use
  // viewport-only captures for the responsive check for this reason.
  await page.screenshot({ path: path.join(SHOT_DIR, file), fullPage });
  return file;
}

// --- OTP recovery -----------------------------------------------------

function sha256(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

function bruteForceOtp(hash) {
  for (let i = 0; i < 1_000_000; i++) {
    const code = String(i).padStart(6, '0');
    if (sha256(code) === hash) return code;
  }
  return null;
}

function getLatestOtpHash(phone) {
  const sql = `select "codeHash" from "OtpCode" where phone='${phone}' and consumed=false and "expiresAt" > now() order by "createdAt" desc limit 1;`;
  const out = execFileSync(PSQL, [DB_URL, '-t', '-A', '-c', sql], { encoding: 'utf8' });
  const trimmed = out.trim();
  return trimmed || null;
}

async function requestOtp(phone) {
  const res = await fetch(`${API_BASE}/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  });
  return res.ok;
}

async function verifyOtp(phone, code) {
  const res = await fetch(`${API_BASE}/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, code }),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, data };
}

// Full OTP login via the real API (used for admin/direct-API test setup,
// not through the browser). Resilient to another agent having already
// requested/consumed an OTP for the same phone in this shared environment.
async function apiLoginWithOtp(phone) {
  await requestOtp(phone);
  await sleep(600);
  for (let attempt = 0; attempt < 8; attempt++) {
    const hash = getLatestOtpHash(phone);
    if (hash) {
      const code = bruteForceOtp(hash);
      if (code) {
        const { ok, data } = await verifyOtp(phone, code);
        if (ok) return data; // { token, user }
      }
    }
    if (attempt === 3) await requestOtp(phone);
    await sleep(1500);
  }
  throw new Error(`Could not complete OTP login for ${phone}`);
}

// Fetches the OTP code for a phone that already requested it via the UI
// (so we don't double-request and trip the 30s resend gap).
async function fetchOtpForUiLogin(phone) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const hash = getLatestOtpHash(phone);
    if (hash) {
      const code = bruteForceOtp(hash);
      if (code) return code;
    }
    await sleep(500);
  }
  throw new Error(`Could not recover OTP for ${phone}`);
}

// --- Admin API helpers --------------------------------------------------

async function adminApi(token, method, path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

// --- Main ---------------------------------------------------------------

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') {
      consoleIssues.push({ url: page.url(), type, text: msg.text() });
    }
  });
  page.on('pageerror', (err) => {
    consoleIssues.push({ url: page.url(), type: 'pageerror', text: err.message });
  });

  const CUSTOMER_PHONE = '9812000031';
  const NOADDR_PHONE = '9812000032';
  const RIDER_PHONE = '9812000033';

  let placedOrderId = null;
  let placedOrderTotalPaise = null;
  let customerToken = null;

  // ======================================================================
  // 1. LOGIN — phone + OTP flow, redirect, session persists on reload
  // ======================================================================
  try {
    await page.goto(`${WEB_BASE}/login`, { waitUntil: 'networkidle' });
    await shot(page, 'login-phone-step');

    const phoneInput = page.locator('input[placeholder="9876543210"]');
    await phoneInput.fill(CUSTOMER_PHONE);
    await page.getByRole('button', { name: /send otp/i }).click();

    await page.waitForSelector('input[placeholder="••••••"]', { timeout: 10000 });
    await shot(page, 'login-otp-step');

    const code = await fetchOtpForUiLogin(CUSTOMER_PHONE);
    await page.locator('input[placeholder="••••••"]').fill(code);
    await page.getByRole('button', { name: /verify & continue/i }).click();

    await page.waitForURL(`${WEB_BASE}/`, { timeout: 10000 });
    await shot(page, 'home-after-login');
    const tokenAfterLogin = await page.evaluate(() => localStorage.getItem('fb_token'));
    record('Login: phone + OTP flow redirects to home', !!tokenAfterLogin);

    await page.reload({ waitUntil: 'networkidle' });
    await page.goto(`${WEB_BASE}/profile`, { waitUntil: 'networkidle' });
    const urlAfterReload = page.url();
    record(
      'Login: session persists on reload (protected /profile still accessible)',
      urlAfterReload.includes('/profile'),
      urlAfterReload,
    );
  } catch (err) {
    record('Login flow', false, err.message);
  }

  // ======================================================================
  // 2. HOME — categories, product rails, search, category navigation
  // ======================================================================
  try {
    await page.goto(`${WEB_BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Explore Categories', { timeout: 10000 });
    const categoryCount = await page.locator('a[href^="/search?categoryId"]').count();
    const productCardCount = await page.locator('h3').count();
    await shot(page, 'home-rendered');
    record(
      'Home: categories render',
      categoryCount > 0,
      `${categoryCount} category chips`,
    );
    record(
      'Home: product rails render',
      productCardCount > 0,
      `${productCardCount} product cards`,
    );

    // Search box
    const searchInput = page.locator('input[placeholder*="tomato"]').first();
    await searchInput.fill('tomato');
    await searchInput.press('Enter');
    await page.waitForURL(/\/search\?q=tomato/, { timeout: 10000 });
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('main h3', { timeout: 8000 });
    const searchResultsText = await page.locator('h3').allTextContents();
    await shot(page, 'search-results');
    record(
      'Home: search box returns matching results',
      searchResultsText.some((t) => /tomato/i.test(t)),
      searchResultsText.join(', '),
    );

    // Category navigation
    await page.goto(`${WEB_BASE}/`, { waitUntil: 'networkidle' });
    const vegLink = page.locator('a[href^="/search?categoryId"]', { hasText: 'Vegetables' }).first();
    await vegLink.click();
    await page.waitForURL(/\/search\?categoryId/, { timeout: 10000 });
    await page.waitForLoadState('networkidle');
    const headingText = await page.locator('main h1').first().textContent();
    await shot(page, 'category-navigation');
    record(
      'Home: clicking a category navigates correctly',
      /vegetables/i.test(headingText || ''),
      headingText || '',
    );
  } catch (err) {
    record('Home page flow', false, err.message);
  }

  // ======================================================================
  // 3. PRODUCT BROWSING — variants, price updates, add to cart, stepper,
  //    cart badge
  // ======================================================================
  try {
    await page.goto(`${WEB_BASE}/product/tomato`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Select quantity', { timeout: 10000 });

    const priceLocator = page.locator('span.text-2xl.font-extrabold').first();
    const priceBefore = (await priceLocator.textContent())?.trim();
    await shot(page, 'product-variant-500g');

    // Switch to the 1kg variant
    const variantButtons = page.locator('div.flex.gap-2.flex-wrap > button');
    await variantButtons.nth(1).click();
    await page.waitForTimeout(300);
    const priceAfter = (await priceLocator.textContent())?.trim();
    await shot(page, 'product-variant-1kg');
    record(
      'Product: switching variants updates price',
      !!priceBefore && !!priceAfter && priceBefore !== priceAfter,
      `${priceBefore} -> ${priceAfter}`,
    );

    // Add to cart
    await page.getByRole('button', { name: /add to basket/i }).click();
    await page.waitForSelector('[aria-label="Decrease quantity"]', { timeout: 5000 });
    const qtyText = await page.locator('span.text-sm.font-bold.tabular-nums').first().textContent();
    record('Product: qty stepper appears after add to cart', qtyText?.trim() === '1', qtyText || '');

    // Increment twice
    await page.getByRole('button', { name: /increase quantity/i }).first().click();
    await page.getByRole('button', { name: /increase quantity/i }).first().click();
    await page.waitForTimeout(200);
    const qtyAfterInc = await page.locator('span.text-sm.font-bold.tabular-nums').first().textContent();
    record('Product: stepper increments correctly', qtyAfterInc?.trim() === '3', qtyAfterInc || '');

    // Decrement once
    await page.getByRole('button', { name: /decrease quantity/i }).first().click();
    await page.waitForTimeout(200);
    const qtyAfterDec = await page.locator('span.text-sm.font-bold.tabular-nums').first().textContent();
    record('Product: stepper decrements correctly', qtyAfterDec?.trim() === '2', qtyAfterDec || '');
    await shot(page, 'product-stepper-qty2');

    // Cart badge in header
    const badgeText = await page.locator('header a[aria-label="Cart"] span.absolute').textContent();
    record('Product: cart badge updates with qty', badgeText?.trim() === '2', badgeText || '');
  } catch (err) {
    record('Product browsing flow', false, err.message);
  }

  // ======================================================================
  // 4. CART — edit qty, remove item, subtotal recalculation
  // ======================================================================
  try {
    // Add a second product (apple) so we can test removal distinctly.
    await page.goto(`${WEB_BASE}/product/apple`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Select quantity', { timeout: 10000 });
    const addBtn = page.getByRole('button', { name: /add to basket/i });
    if (await addBtn.count()) await addBtn.click();

    await page.goto(`${WEB_BASE}/cart`, { waitUntil: 'networkidle' });
    await shot(page, 'cart-two-items');
    const lineCountBefore = await page.locator('div.divide-y.divide-gray-50 > div').count();
    record('Cart: shows both added items', lineCountBefore === 2, `${lineCountBefore} line(s)`);

    // Edit quantity on first line, confirm subtotal updates
    const subtotalLocator = page.locator('text=Item total').first().locator('xpath=following-sibling::*[1]');
    const subtotalBefore = (await subtotalLocator.textContent())?.trim();
    await page.locator('button[aria-label="Increase quantity"]').first().click();
    await page.waitForTimeout(300);
    const subtotalAfterInc = (await subtotalLocator.textContent())?.trim();
    record(
      'Cart: editing quantity recalculates subtotal',
      subtotalBefore !== subtotalAfterInc,
      `${subtotalBefore} -> ${subtotalAfterInc}`,
    );

    // Remove an item
    await page.locator('button:has-text("Remove")').first().click();
    await page.waitForTimeout(300);
    const lineCountAfter = await page.locator('div.divide-y.divide-gray-50 > div').count();
    const subtotalAfterRemove = (await subtotalLocator.textContent())?.trim();
    await shot(page, 'cart-after-remove');
    record(
      'Cart: removing an item updates the list and subtotal',
      lineCountAfter === lineCountBefore - 1 && subtotalAfterRemove !== subtotalAfterInc,
      `${lineCountAfter} line(s) left, subtotal ${subtotalAfterRemove}`,
    );
  } catch (err) {
    record('Cart flow', false, err.message);
  }

  // ======================================================================
  // 5. CHECKOUT — happy path
  // ======================================================================
  try {
    await page.goto(`${WEB_BASE}/checkout`, { waitUntil: 'networkidle' });
    await shot(page, 'checkout-no-address');

    // Add an address via the real form
    const addOneBtn = page.locator('button:has-text("Add one")');
    if (await addOneBtn.count()) {
      await addOneBtn.click();
    } else {
      await page.locator('button:has-text("+ Add new")').first().click();
    }
    await page.waitForSelector('text=Add delivery address', { timeout: 5000 });
    await page.locator('input[placeholder*="Flat / House"]').fill('221B QA Lane');
    await page.locator('input[placeholder="City *"]').fill('Bengaluru');
    await page.locator('input[placeholder="Pincode *"]').fill('560001');
    await page.locator('button:has-text("Check")').click();
    await page.waitForTimeout(800);
    await shot(page, 'checkout-address-serviceability');
    const serviceabilityText = await page.locator('text=We deliver here').count();
    record('Checkout: serviceability check works for a valid pin', serviceabilityText > 0);

    await page.locator('button:has-text("Save address")').click();
    await page.waitForSelector('text=Add delivery address', { state: 'detached', timeout: 5000 });
    await shot(page, 'checkout-address-added');

    // COD already selected by default; place the order
    const placeBtn = page.locator('button:has-text("Place order")').first();
    await placeBtn.click();
    await page.waitForURL(/\/orders\/.+/, { timeout: 10000 });
    await page.waitForSelector('text=ORDER TRACKING', { timeout: 10000 });
    await page.waitForSelector('text=Give this code to your delivery partner', { timeout: 10000 });
    await shot(page, 'order-placed-success');

    placedOrderId = page.url().split('/orders/')[1];
    record('Checkout: happy path places an order and redirects to tracking', !!placedOrderId, placedOrderId || '');

    // Confirm the order number is shown
    const orderNumberText = await page.locator('h1:has-text("#")').first().textContent();
    record('Checkout: success screen shows a real order number', /#\S+/.test(orderNumberText || ''), orderNumberText || '');

    // Compare UI total to the server's computed total
    customerToken = await page.evaluate(() => localStorage.getItem('fb_token'));
    const orderRes = await fetch(`${API_BASE}/orders/${placedOrderId}`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const orderData = await orderRes.json();
    placedOrderTotalPaise = orderData.total;
    const expectedTotalStr =
      placedOrderTotalPaise % 100 === 0
        ? `₹${(placedOrderTotalPaise / 100).toFixed(0)}`
        : `₹${(placedOrderTotalPaise / 100).toFixed(2)}`;
    const uiTotalText = await page
      .locator('span:has-text("Pay on delivery")')
      .locator('xpath=ancestor::div[1]/following-sibling::span | xpath=../following-sibling::span')
      .first()
      .textContent()
      .catch(() => null);
    // Fallback: grab the whole order total row text directly.
    const totalRowText = await page
      .locator('div.flex.justify-between.font-extrabold.text-gray-900.text-base')
      .textContent();
    record(
      'Checkout: UI total matches server-computed total exactly',
      totalRowText.includes(expectedTotalStr),
      `server=${expectedTotalStr} (${placedOrderTotalPaise}p), UI row="${totalRowText.trim()}"`,
    );
  } catch (err) {
    record('Checkout happy path', false, err.message);
  }

  // ======================================================================
  // 6. CHECKOUT — error paths
  // ======================================================================
  try {
    // Invalid coupon code
    await page.goto(`${WEB_BASE}/product/tomato`, { waitUntil: 'networkidle' });
    const addBtn2 = page.getByRole('button', { name: /add to basket/i });
    if (await addBtn2.count()) await addBtn2.click();
    await page.goto(`${WEB_BASE}/checkout`, { waitUntil: 'networkidle' });

    const couponInput = page.locator('input[placeholder*="coupon"]');
    await couponInput.fill('GARBAGEXYZ');
    await page.locator('button:has-text("Place order")').first().click();
    await page.waitForSelector('div.bg-red-50.border-red-200', { timeout: 10000 });
    const couponErrorText = (await page.locator('div.bg-red-50.border-red-200').first().textContent())?.trim();
    await shot(page, 'checkout-invalid-coupon-error');
    record(
      'Checkout: invalid coupon shows the server\'s real rejection message',
      /coupon is not valid/i.test(couponErrorText || ''),
      couponErrorText || '',
    );
  } catch (err) {
    record('Checkout invalid coupon path', false, err.message);
  }

  try {
    // No address selected — use a brand-new account with items in cart
    // but zero saved addresses (the only way to reach selectedId === null
    // through real UI state, since any existing address is always
    // auto-selected).
    const noAddrContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const noAddrPage = await noAddrContext.newPage();
    noAddrPage.on('console', (msg) => {
      if (['error', 'warning'].includes(msg.type())) {
        consoleIssues.push({ url: noAddrPage.url(), type: msg.type(), text: msg.text() });
      }
    });

    await noAddrPage.goto(`${WEB_BASE}/login`, { waitUntil: 'networkidle' });
    await noAddrPage.locator('input[placeholder="9876543210"]').fill(NOADDR_PHONE);
    await noAddrPage.getByRole('button', { name: /send otp/i }).click();
    await noAddrPage.waitForSelector('input[placeholder="••••••"]', { timeout: 10000 });
    const code2 = await fetchOtpForUiLogin(NOADDR_PHONE);
    await noAddrPage.locator('input[placeholder="••••••"]').fill(code2);
    await noAddrPage.getByRole('button', { name: /verify & continue/i }).click();
    await noAddrPage.waitForURL(`${WEB_BASE}/`, { timeout: 10000 });

    await noAddrPage.goto(`${WEB_BASE}/product/tomato`, { waitUntil: 'networkidle' });
    const addBtn3 = noAddrPage.getByRole('button', { name: /add to basket/i });
    if (await addBtn3.count()) await addBtn3.click();

    await noAddrPage.goto(`${WEB_BASE}/checkout`, { waitUntil: 'networkidle' });
    await shot(noAddrPage, 'checkout-no-address-fresh-account');
    await noAddrPage.locator('button:has-text("Place order")').first().click();
    await noAddrPage.waitForTimeout(500);
    const noAddrErrorText = (await noAddrPage.locator('div.bg-red-50.border-red-200').first().textContent().catch(() => null))?.trim();
    await shot(noAddrPage, 'checkout-no-address-validation');
    record(
      'Checkout: placing an order with no address shows a validation message (no silent failure)',
      /select or add a delivery address/i.test(noAddrErrorText || ''),
      noAddrErrorText || '(no message found)',
    );
    await noAddrContext.close();
  } catch (err) {
    record('Checkout no-address path', false, err.message);
  }

  // ======================================================================
  // 7. ORDER TRACKING — OTP shown, admin-driven status progression
  // ======================================================================
  let adminToken = null;
  try {
    if (!placedOrderId) throw new Error('No order was placed earlier — skipping tracking test');

    await page.goto(`${WEB_BASE}/orders/${placedOrderId}`, { waitUntil: 'networkidle' });
    await shot(page, 'tracking-initial-otp');
    const otpBlockText = await page.locator('text=Give this code to your delivery partner').count();
    record('Order tracking: COD delivery OTP is shown', otpBlockText > 0);

    adminToken = (await apiLoginWithOtp('9999999999')).token;

    // CONFIRMED -> PACKED
    const packRes = await adminApi(adminToken, 'PATCH', `/orders/${placedOrderId}/status`, { status: 'PACKED' });
    record('Admin API: order CONFIRMED -> PACKED', packRes.ok, JSON.stringify(packRes.data?.status ?? packRes.data));

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await shot(page, 'tracking-packed');
    const packedStepDone = await page.locator('p:has-text("Packed")').first().evaluate((el) => el.className.includes('text-gray-900'));
    record('Order tracking UI reflects PACKED after reload', packedStepDone);

    // Assign a rider — create one first
    const storesRes = await adminApi(adminToken, 'GET', '/stores');
    const storeId = storesRes.data?.[0]?.id;
    const riderUser = await apiLoginWithOtp(RIDER_PHONE);
    const riderRes = await adminApi(adminToken, 'POST', '/riders', {
      userId: riderUser.user.id,
      storeId,
      vehicle: 'BIKE',
    });
    record('Admin API: create rider', riderRes.ok, JSON.stringify(riderRes.data));

    const assignRes = await adminApi(adminToken, 'PATCH', `/orders/${placedOrderId}/assign-rider`, {
      riderId: riderRes.data?.id,
    });
    record('Admin API: assign rider to order', assignRes.ok, JSON.stringify(assignRes.data));

    // PACKED -> OUT_FOR_DELIVERY
    const outRes = await adminApi(adminToken, 'PATCH', `/orders/${placedOrderId}/status`, {
      status: 'OUT_FOR_DELIVERY',
    });
    record('Admin API: order PACKED -> OUT_FOR_DELIVERY', outRes.ok, JSON.stringify(outRes.data?.status ?? outRes.data));

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await shot(page, 'tracking-out-for-delivery');
    const otfdStepDone = await page
      .locator('p:has-text("Out for Delivery")')
      .first()
      .evaluate((el) => el.className.includes('text-gray-900'));
    record('Order tracking UI reflects OUT_FOR_DELIVERY after reload', otfdStepDone);

    // OUT_FOR_DELIVERY -> DELIVERED
    const deliverRes = await adminApi(adminToken, 'PATCH', `/orders/${placedOrderId}/status`, {
      status: 'DELIVERED',
    });
    record('Admin API: order OUT_FOR_DELIVERY -> DELIVERED', deliverRes.ok, JSON.stringify(deliverRes.data?.status ?? deliverRes.data));

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    await shot(page, 'tracking-delivered');
    const deliveredStepDone = await page
      .locator('p:has-text("Delivered")')
      .first()
      .evaluate((el) => el.className.includes('text-gray-900'));
    const otpGoneAfterDelivery = (await page.locator('text=Give this code to your delivery partner').count()) === 0;
    const paymentPaidText = await page.locator('text=PAID').count();
    record('Order tracking UI reflects DELIVERED after reload', deliveredStepDone);
    record('Order tracking: OTP disappears once delivered', otpGoneAfterDelivery);
    record('Order tracking: payment status shows PAID once delivered (COD)', paymentPaidText > 0);
  } catch (err) {
    record('Order tracking / admin-driven status progression', false, err.message);
  }

  // ======================================================================
  // 8. ORDER HISTORY
  // ======================================================================
  try {
    await page.goto(`${WEB_BASE}/orders`, { waitUntil: 'networkidle' });
    await shot(page, 'orders-list');
    const orderLink = page.locator(`a[href="/orders/${placedOrderId}"]`);
    record('Order history: placed order appears in My Orders', (await orderLink.count()) > 0);

    if (await orderLink.count()) {
      await orderLink.first().click();
      await page.waitForURL(`${WEB_BASE}/orders/${placedOrderId}`, { timeout: 10000 });
      record('Order history: clicking an order opens its tracking page', true);
    }
  } catch (err) {
    record('Order history flow', false, err.message);
  }

  // ======================================================================
  // 9. PROFILE — edit name/email, persistence, addresses
  // ======================================================================
  try {
    await page.goto(`${WEB_BASE}/profile`, { waitUntil: 'networkidle' });
    await page.locator('input[placeholder="Your name"]').fill('Akash QA Tester');
    await page.locator('input[placeholder="you@example.com"]').fill('akashqa@example.com');
    await page.locator('button:has-text("Save changes")').click();
    await page.waitForSelector('text=Saved ✓', { timeout: 5000 });
    await shot(page, 'profile-saved');

    await page.reload({ waitUntil: 'networkidle' });
    const nameAfterReload = await page.locator('input[placeholder="Your name"]').inputValue();
    const emailAfterReload = await page.locator('input[placeholder="you@example.com"]').inputValue();
    record(
      'Profile: name/email edits persist after reload',
      nameAfterReload === 'Akash QA Tester' && emailAfterReload === 'akashqa@example.com',
      `${nameAfterReload} / ${emailAfterReload}`,
    );

    // Add a second address
    const addrCountBefore = await page.locator('section:has-text("Saved Addresses") div.flex.items-start').count();
    await page.locator('button:has-text("+ Add new")').click();
    await page.waitForSelector('text=Add delivery address', { timeout: 5000 });
    await page.locator('button:has-text("Work")').click();
    await page.locator('input[placeholder*="Flat / House"]').fill('42 Second Address Rd');
    await page.locator('input[placeholder="City *"]').fill('Bengaluru');
    await page.locator('input[placeholder="Pincode *"]').fill('560002');
    await page.locator('button:has-text("Save address")').click();
    await page.waitForSelector('text=Add delivery address', { state: 'detached', timeout: 5000 });
    await page.waitForTimeout(400);
    const addrCountAfterAdd = await page.locator('section:has-text("Saved Addresses") div.flex.items-start').count();
    await shot(page, 'profile-two-addresses');
    record(
      'Profile: adding a second address updates the list',
      addrCountAfterAdd === addrCountBefore + 1,
      `${addrCountBefore} -> ${addrCountAfterAdd}`,
    );

    // Delete one address
    await page.locator('section:has-text("Saved Addresses") button:has-text("Delete")').first().click();
    await page.waitForTimeout(400);
    const addrCountAfterDelete = await page.locator('section:has-text("Saved Addresses") div.flex.items-start').count();
    await shot(page, 'profile-after-delete-address');
    record(
      'Profile: deleting an address updates the list',
      addrCountAfterDelete === addrCountAfterAdd - 1,
      `${addrCountAfterAdd} -> ${addrCountAfterDelete}`,
    );
  } catch (err) {
    record('Profile flow', false, err.message);
  }

  // ======================================================================
  // 10. AUTH GUARD
  // ======================================================================
  try {
    await page.goto(`${WEB_BASE}/profile`, { waitUntil: 'networkidle' });
    await page.locator('button:has-text("Log out")').click();
    await page.waitForURL(`${WEB_BASE}/`, { timeout: 5000 });

    await page.goto(`${WEB_BASE}/profile`, { waitUntil: 'networkidle' });
    await page.waitForURL(/\/login/, { timeout: 5000 });
    await shot(page, 'auth-guard-redirect-to-login');
    record('Auth guard: logging out + visiting protected page redirects to /login', page.url().includes('/login'));

    // Invalid token shouldn't crash the app
    await page.evaluate(() => localStorage.setItem('fb_token', 'invalid.garbage.token'));
    await page.goto(`${WEB_BASE}/`, { waitUntil: 'networkidle' });
    const bodyText = await page.locator('body').innerText();
    await shot(page, 'auth-guard-invalid-token-no-crash');
    record(
      'Auth guard: invalid/expired token does not crash the app',
      bodyText.length > 0 && /Fresh Basket/i.test(bodyText),
      `body length ${bodyText.length}`,
    );
    const tokenCleared = await page.evaluate(() => localStorage.getItem('fb_token'));
    record('Auth guard: invalid token is cleared after failed /auth/me', tokenCleared === null, String(tokenCleared));
  } catch (err) {
    record('Auth guard flow', false, err.message);
  }

  await context.close();

  // ======================================================================
  // 11. RESPONSIVE CHECK — 390px mobile vs 1280px desktop
  // ======================================================================
  try {
    const respContext = await browser.newContext();
    const respPage = await respContext.newPage();
    respPage.on('console', (msg) => {
      if (['error', 'warning'].includes(msg.type())) {
        consoleIssues.push({ url: respPage.url(), type: msg.type(), text: msg.text() });
      }
    });

    await respPage.setViewportSize({ width: 390, height: 844 });
    await respPage.goto(`${WEB_BASE}/`, { waitUntil: 'networkidle' });
    await shot(respPage, 'responsive-mobile-home', false);
    await respPage.goto(`${WEB_BASE}/cart`, { waitUntil: 'networkidle' });
    await shot(respPage, 'responsive-mobile-cart', false);

    await respPage.setViewportSize({ width: 1280, height: 900 });
    await respPage.goto(`${WEB_BASE}/`, { waitUntil: 'networkidle' });
    await shot(respPage, 'responsive-desktop-home', false);
    await respPage.goto(`${WEB_BASE}/cart`, { waitUntil: 'networkidle' });
    await shot(respPage, 'responsive-desktop-cart', false);

    record('Responsive: mobile (390px) and desktop (1280px) screenshots captured', true);
    await respContext.close();
  } catch (err) {
    record('Responsive check', false, err.message);
  }

  await browser.close();

  // ======================================================================
  // Write results summary for the QA report
  // ======================================================================
  const summary = {
    results,
    consoleIssues,
    placedOrderId,
    placedOrderTotalPaise,
  };
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(summary, null, 2));

  console.log('\n=== SUMMARY ===');
  for (const r of results) console.log(`${r.status}  ${r.name}`);
  console.log(`\nPASS: ${results.filter((r) => r.status === 'PASS').length} / ${results.length}`);
  console.log(`\nConsole issues captured: ${consoleIssues.length}`);
  for (const c of consoleIssues.slice(0, 50)) console.log(`  [${c.type}] ${c.url} — ${c.text}`);
}

main().catch((err) => {
  console.error('FATAL', err);
  process.exit(1);
});
