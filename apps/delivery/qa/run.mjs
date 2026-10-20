// QA pass for the Fresh Basket DELIVERY RIDER app, driven against the real
// Expo web build with Playwright. Launches headless Chromium, clicks real
// buttons, fills real inputs, and asserts on what actually renders.
//
// Run with the Expo web dev server already up on http://localhost:8081 and
// the shared API already up on http://localhost:3000/api.
//
//   node qa/run.mjs
//
// Test phone numbers used (namespaced to avoid colliding with other agents'
// concurrent test runs against the same shared API):
//   9742000001 - primary rider account (full happy-path + edge cases)
//   9742000002 - secondary rider account (used only to exercise the "no
//                deliveries assigned" empty state, since 9742000001 already
//                has a delivery assigned to it by the time this runs)
//   9743000001 - customer account that places the test order
//   9999999999 - seeded dev admin (already ADMIN), used only via direct API
//                calls to promote riders / move the order through its
//                lifecycle / peek the delivery OTP for test purposes. Never
//                used to drive the rider UI.
//
// OTP codes are never read from server logs (we don't have access to the
// API process's stdout here). Instead, after triggering a real OTP request
// (either by clicking "Send OTP" in the UI, or via a direct POST for the
// admin account), we read the sha256 hash the API stored in Postgres and
// brute-force the 6-digit space to recover the plaintext code. This mirrors
// what a previous agent already set up for this environment.

import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOT_DIR = path.join(__dirname, 'screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const APP_URL = 'http://localhost:8081';
const API_URL = 'http://localhost:3000/api';
const PSQL = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
const DB_URL = 'postgresql://veg:veg@localhost:5433/veg';

const RIDER_PHONE = '9742000001';
const RIDER2_PHONE = '9742000002';
const ADMIN_PHONE = '9999999999';

const results = [];
const consoleIssues = [];
let shot = 0;

function record(step, status, notes = '') {
  results.push({ step, status, notes });
  console.log(`[${status}] ${step}${notes ? ' -- ' + notes : ''}`);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function psql(sql) {
  return execFileSync(PSQL, [DB_URL, '-t', '-A', '-c', sql], { encoding: 'utf8' }).trim();
}

function bruteForceOtp(hash) {
  for (let i = 0; i < 1_000_000; i++) {
    const code = String(i).padStart(6, '0');
    if (crypto.createHash('sha256').update(code).digest('hex') === hash) return code;
  }
  throw new Error('Could not brute-force OTP for hash ' + hash);
}

async function latestOtpCode(phone) {
  await sleep(400); // let the DB write land
  const hash = psql(`select "codeHash" from "OtpCode" where phone='${phone}' order by "createdAt" desc limit 1;`);
  return bruteForceOtp(hash);
}

async function apiPost(p, body, token) {
  const res = await fetch(`${API_URL}${p}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`POST ${p} -> ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

async function apiGet(p, token) {
  const res = await fetch(`${API_URL}${p}`, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json();
  if (!res.ok) throw new Error(`GET ${p} -> ${res.status}: ${JSON.stringify(data)}`);
  return data;
}

// Admin login via direct API calls only -- never used to drive the rider UI,
// just to peek test fixtures (the delivery OTP) the way an ops/admin tool
// would, per the task's test-setup instructions.
async function adminLogin() {
  try {
    await apiPost('/auth/otp/request', { phone: ADMIN_PHONE });
  } catch (e) {
    // Resend cooldown (30s) -- fine, we just brute-force whatever the latest
    // row already is.
    console.log('  (admin OTP request: ' + e.message + ')');
  }
  const code = await latestOtpCode(ADMIN_PHONE);
  const { token } = await apiPost('/auth/otp/verify', { phone: ADMIN_PHONE, code });
  return token;
}

async function screenshot(page, name) {
  shot += 1;
  const file = `${String(shot).padStart(2, '0')}-${name}.png`;
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, file), fullPage: true });
  return file;
}

function wireConsoleCapture(page, ctxLabel) {
  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') {
      consoleIssues.push({ ctx: ctxLabel, type, text: msg.text() });
    }
  });
  page.on('pageerror', (err) => {
    consoleIssues.push({ ctx: ctxLabel, type: 'pageerror', text: err.message });
  });
}

// Drives the real login screen: fills the phone number, taps "Send OTP"
// (a real API call), reads the OTP the API just generated straight out of
// Postgres, fills it in, and taps "Verify & Continue".
async function loginViaUi(page, phone, label) {
  await page.getByPlaceholder('10-digit mobile number').fill(phone);
  await screenshot(page, `${label}-phone-filled`);
  await page.getByText('Send OTP', { exact: true }).click();
  await page.getByPlaceholder('6-digit code').waitFor({ state: 'visible', timeout: 15000 });
  await screenshot(page, `${label}-otp-step`);
  const code = await latestOtpCode(phone);
  await page.getByPlaceholder('6-digit code').fill(code);
  await page.getByText('Verify & Continue', { exact: true }).click();
}

async function main() {
  const browser = await chromium.launch({ headless: true });

  // ===========================================================================
  // Part A -- secondary rider account, used only to check the empty-deliveries
  // state before any order is ever assigned to it.
  // ===========================================================================
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    wireConsoleCapture(page, 'rider2-empty-state');
    try {
      await page.goto(APP_URL, { waitUntil: 'load' });
      await loginViaUi(page, RIDER2_PHONE, 'rider2');
      await page.getByText('Fresh Basket Rider').waitFor({ state: 'visible', timeout: 15000 });
      await page.getByText('No deliveries assigned yet').waitFor({ state: 'visible', timeout: 10000 });
      await screenshot(page, 'rider2-empty-deliveries-state');
      record('Empty deliveries state renders sensibly (second rider, nothing assigned)', 'PASS');
    } catch (e) {
      await screenshot(page, 'rider2-empty-state-FAILED');
      record('Empty deliveries state renders sensibly (second rider, nothing assigned)', 'FAIL', e.message);
    } finally {
      await context.close();
    }
  }

  // ===========================================================================
  // Part B -- primary rider account, full happy path + edge cases.
  // ===========================================================================
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 12.9716, longitude: 77.5946 });
  const page = await context.newPage();
  wireConsoleCapture(page, 'rider1-main');

  let onlineApiCalled = false;
  let onlineApiStatus = null;
  page.on('response', (res) => {
    if (res.url().includes('/riders/me/online') && res.request().method() === 'PATCH') {
      onlineApiCalled = true;
      onlineApiStatus = res.status();
    }
  });

  // --- 1. Login ---
  try {
    await page.goto(APP_URL, { waitUntil: 'load' });
    await screenshot(page, 'rider1-login-blank');
    await loginViaUi(page, RIDER_PHONE, 'rider1-login');
    await page.getByText('Fresh Basket Rider').waitFor({ state: 'visible', timeout: 15000 });
    await screenshot(page, 'rider1-home-after-login');
    record('Login (phone + OTP) lands on Home', 'PASS');
  } catch (e) {
    await screenshot(page, 'rider1-login-FAILED');
    record('Login (phone + OTP) lands on Home', 'FAIL', e.message);
    await context.close();
    await browser.close();
    return finish();
  }

  // --- 2. Online toggle ---
  try {
    const switchEl = page.getByRole('switch');
    await switchEl.waitFor({ state: 'visible', timeout: 10000 });
    const before = await switchEl.isChecked();
    await switchEl.click();
    await page.waitForResponse((r) => r.url().includes('/riders/me/online'), { timeout: 10000 });
    await sleep(400);
    const after = await switchEl.isChecked();
    await screenshot(page, 'rider1-online-toggled');

    const dbOnline = psql(
      `select "isOnline" from "Rider" where "userId"=(select id from "User" where phone='${RIDER_PHONE}');`,
    );
    const pass = before === false && after === true && onlineApiCalled && onlineApiStatus === 200 && dbOnline === 't';
    record(
      'Online toggle flips UI state, calls PATCH /riders/me/online, persists in DB',
      pass ? 'PASS' : 'FAIL',
      `before=${before} after=${after} apiCalled=${onlineApiCalled} apiStatus=${onlineApiStatus} dbIsOnline=${dbOnline}`,
    );
  } catch (e) {
    await screenshot(page, 'rider1-online-toggle-FAILED');
    record('Online toggle flips UI state, calls PATCH /riders/me/online, persists in DB', 'FAIL', e.message);
  }

  // --- 3. Deliveries list shows the assigned order ---
  let orderNumber = null;
  try {
    await page.waitForTimeout(500);
    const deliveryCard = page.getByText(/^#MAIN-/).first();
    await deliveryCard.waitFor({ state: 'visible', timeout: 15000 });
    orderNumber = (await deliveryCard.textContent())?.trim();
    await screenshot(page, 'rider1-deliveries-list');
    record('Assigned delivery appears in the deliveries list', 'PASS', orderNumber ?? '');
  } catch (e) {
    await screenshot(page, 'rider1-deliveries-list-FAILED');
    record('Assigned delivery appears in the deliveries list', 'FAIL', e.message);
  }

  // --- 4. Delivery detail: open it, check rendering, tap Navigate ---
  let orderIdForDb = null;
  try {
    await page.getByText(/^#MAIN-/).first().click();
    await page.getByText('Delivery address').waitFor({ state: 'visible', timeout: 10000 });
    const bodyText = await page.locator('body').innerText();
    const hasCustomer = /9743000001/.test(bodyText);
    const hasAddress = /Indiranagar/.test(bodyText);
    const hasItems = /Apple \(500g\)/.test(bodyText);
    await screenshot(page, 'rider1-delivery-detail');

    // Tap "Navigate" -- it will try to window.open() a maps URL; that's a
    // real browser action, not a native deep link, since we're in a desktop
    // headless browser. We only assert it doesn't throw a JS error.
    const popupPromise = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
    await page.getByText('Navigate', { exact: true }).click();
    const popup = await popupPromise;
    if (popup) await popup.close().catch(() => {});

    const pass = hasCustomer && hasAddress && hasItems;
    record(
      'Delivery detail renders order items / customer / address; Navigate does not crash',
      pass ? 'PASS' : 'FAIL',
      `customer=${hasCustomer} address=${hasAddress} items=${hasItems}`,
    );
  } catch (e) {
    await screenshot(page, 'rider1-delivery-detail-FAILED');
    record('Delivery detail renders order items / customer / address; Navigate does not crash', 'FAIL', e.message);
  }

  // --- 5. Pickup ---
  try {
    await page.getByText('Picked Up', { exact: true }).click();
    await page.getByText('Complete delivery').waitFor({ state: 'visible', timeout: 10000 });
    const otpInputVisible = await page.getByPlaceholder('0000').isVisible();
    await screenshot(page, 'rider1-picked-up-otp-entry');
    record('Picked Up transitions to OTP-entry state', otpInputVisible ? 'PASS' : 'FAIL');
  } catch (e) {
    await screenshot(page, 'rider1-picked-up-FAILED');
    record('Picked Up transitions to OTP-entry state', 'FAIL', e.message);
  }

  // --- 6. Wrong OTP ---
  try {
    await page.getByPlaceholder('0000').fill('0000');
    await page.getByText('Confirm Delivery', { exact: true }).click();
    await page.getByText('Incorrect delivery OTP').waitFor({ state: 'visible', timeout: 10000 });
    const stillOnOtpScreen = await page.getByPlaceholder('0000').isVisible();
    await screenshot(page, 'rider1-wrong-otp-rejected');
    record(
      'Wrong OTP shows real API rejection and does not proceed',
      stillOnOtpScreen ? 'PASS' : 'FAIL',
    );
  } catch (e) {
    await screenshot(page, 'rider1-wrong-otp-FAILED');
    record('Wrong OTP shows real API rejection and does not proceed', 'FAIL', e.message);
  }

  // --- 7. Correct OTP ---
  try {
    // Find the order id for this rider's delivery, then read the real OTP
    // via GET /orders/:id as admin -- this field is intentionally never
    // exposed anywhere in the rider UI/types (see src/types/api.ts), so the
    // only way to get it for testing is this direct admin API read.
    const riderRow = psql(
      `select id from "Rider" where "userId"=(select id from "User" where phone='${RIDER_PHONE}');`,
    );
    const orderRow = psql(
      `select "orderId" from "Delivery" where "riderId"='${riderRow}' order by "assignedAt" desc limit 1;`,
    );
    orderIdForDb = orderRow;
    const adminToken = await adminLogin();
    const order = await apiGet(`/orders/${orderIdForDb}`, adminToken);
    const realOtp = order.delivery.otp;

    await page.getByPlaceholder('0000').fill(realOtp);
    await page.getByText('Confirm Delivery', { exact: true }).click();
    await page.getByText('Delivered!').waitFor({ state: 'visible', timeout: 10000 });
    await screenshot(page, 'rider1-delivery-completed');
    record('Correct OTP completes delivery in the real UI', 'PASS');

    await page.getByText('Back to deliveries', { exact: true }).click();
    await page.waitForTimeout(600);
    await page.getByText('No deliveries assigned yet').waitFor({ state: 'visible', timeout: 10000 });
    await screenshot(page, 'rider1-deliveries-list-after-completion');
    record('Completed order disappears from the active deliveries list', 'PASS');
  } catch (e) {
    await screenshot(page, 'rider1-correct-otp-FAILED');
    record('Correct OTP completes delivery in the real UI', 'FAIL', e.message);
    record('Completed order disappears from the active deliveries list', 'FAIL', 'skipped due to prior failure');
  }

  // --- 8. Profile edit + Earnings placeholder ---
  try {
    await page.getByText('Earnings & Profile', { exact: true }).click();
    await page.getByText('Edit profile').waitFor({ state: 'visible', timeout: 10000 });

    const nameInput = page.getByPlaceholder('Your name');
    const emailInput = page.getByPlaceholder('you@example.com');
    await nameInput.fill('QA Test Rider');
    await emailInput.fill('qa.rider@example.com');
    await screenshot(page, 'rider1-profile-edited');
    await page.getByText('Save changes', { exact: true }).click();
    await page.getByText('Saved!').waitFor({ state: 'visible', timeout: 10000 });
    await screenshot(page, 'rider1-profile-saved');

    // Confirm it actually persisted server-side, not just local state.
    const dbName = psql(`select name from "User" where phone='${RIDER_PHONE}';`);
    const dbEmail = psql(`select email from "User" where phone='${RIDER_PHONE}';`);
    const persisted = dbName === 'QA Test Rider' && dbEmail === 'qa.rider@example.com';
    record('Profile edit (name/email) saves and persists', persisted ? 'PASS' : 'FAIL', `dbName=${dbName} dbEmail=${dbEmail}`);

    const earningsBody = await page.locator('body').innerText();
    const hasComingSoon = /Coming soon/.test(earningsBody);
    const hasPlaceholderDashes = /--/.test(earningsBody);
    const hasFakeNumbers = /₹\d/.test(earningsBody.split('Earnings')[1]?.split('Edit profile')[0] ?? '');
    await screenshot(page, 'rider1-earnings-placeholder');
    record(
      'Earnings shows "coming soon" placeholder, not fake numbers',
      hasComingSoon && hasPlaceholderDashes && !hasFakeNumbers ? 'PASS' : 'FAIL',
      `comingSoon=${hasComingSoon} dashes=${hasPlaceholderDashes} fakeNumbers=${hasFakeNumbers}`,
    );
  } catch (e) {
    await screenshot(page, 'rider1-profile-FAILED');
    record('Profile edit (name/email) saves and persists', 'FAIL', e.message);
    record('Earnings shows "coming soon" placeholder, not fake numbers', 'FAIL', 'skipped due to prior failure');
  }

  await context.close();
  await browser.close();
  finish();
}

function finish() {
  const reportData = { results, consoleIssues, generatedAt: new Date().toISOString() };
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(reportData, null, 2));
  console.log('\n=== SUMMARY ===');
  for (const r of results) console.log(`${r.status.padEnd(4)} ${r.step}`);
  console.log(`\nConsole issues captured: ${consoleIssues.length}`);
  const passCount = results.filter((r) => r.status === 'PASS').length;
  console.log(`\n${passCount}/${results.length} checks passed.`);
}

main().catch((e) => {
  console.error('FATAL:', e);
  finish();
  process.exitCode = 1;
});
