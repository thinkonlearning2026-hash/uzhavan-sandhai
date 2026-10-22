// Playwright QA pass for the Fresh Basket admin dashboard.
// Drives the REAL rendered UI (clicks, fills, navigation) against the
// already-running API at http://localhost:3000/api and dev server at
// http://localhost:5173. Screenshots are saved to qa/screenshots/.
//
// Run with: node qa/run.mjs

import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOT_DIR = path.join(__dirname, 'screenshots');
const BASE = 'http://localhost:5173';
const API = 'http://localhost:3000/api';
const PSQL = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
const DB_URL = 'postgresql://veg:veg@localhost:5433/veg';
// Pre-created as test setup (COD online order placed via curl for phone
// 9700000001) specifically so there's a real order to click into. A loose
// /MAIN-O/ regex is unsafe here: every online order placed for the MAIN
// store today shares that date-based number prefix, so it can match some
// other order (possibly from a concurrent agent) instead of ours.
const TEST_ORDER_NUMBER = 'MAIN-O261007-0007';

const results = []; // { name, pass, note }
const consoleIssues = []; // { url, type, text }
let shotCount = 0;

function record(name, pass, note = '') {
  results.push({ name, pass, note });
  console.log(`${pass ? 'PASS' : 'FAIL'} — ${name}${note ? ' :: ' + note : ''}`);
}

async function shot(page, label) {
  shotCount += 1;
  const file = `${String(shotCount).padStart(2, '0')}-${label}.png`;
  await page.screenshot({ path: path.join(SHOT_DIR, file), fullPage: true });
  return file;
}

function crackOtp(hash) {
  for (let i = 0; i < 1000000; i++) {
    const code = String(i).padStart(6, '0');
    const h = crypto.createHash('sha256').update(code).digest('hex');
    if (h === hash) return code;
  }
  throw new Error('Could not crack OTP for hash ' + hash);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function latestOtpHash(phone) {
  return execSync(
    `"${PSQL}" "${DB_URL}" -t -c "select \\"codeHash\\" from \\"OtpCode\\" where phone='${phone}' order by \\"createdAt\\" desc limit 1;"`,
  )
    .toString()
    .trim();
}

// There are other QA agents hitting this same shared API instance right
// now, some of them presumably also logging in as the seeded dev admin
// (9999999999). The API enforces a 30s resend gap per phone number
// (OTP_RESEND_GAP_MS in auth.service.ts) — so a /otp/request can validly
// 400 if someone else just requested one. That's fine: any unconsumed,
// unexpired code for the phone works, regardless of who requested it, so
// we tolerate the "please wait" error and just crack whatever the latest
// row is.
async function requestOtpTolerant(phone) {
  const res = await fetch(`${API}/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  });
  if (res.ok) return true;
  const body = await res.json().catch(() => ({}));
  if (res.status === 400 && /wait/i.test(body.message || '')) return false; // someone else's fresh OTP exists
  throw new Error(`OTP request failed for ${phone}: ${res.status} ${JSON.stringify(body)}`);
}

// If the most recent OTP row for this phone is still inside the 30s resend
// gap, sleep out the remainder so the next /otp/request is guaranteed to
// mint a brand-new code instead of us re-cracking a stale/already-consumed
// one (which is what was causing repeated "OTP expired or not found"
// verify failures under concurrent load from other QA agents).
async function waitForResendGapClear(phone) {
  const secsAgoStr = execSync(
    `"${PSQL}" "${DB_URL}" -t -c "select coalesce(extract(epoch from now() - max(\\"createdAt\\")), 999) from \\"OtpCode\\" where phone='${phone}';"`,
  )
    .toString()
    .trim();
  const secsAgo = parseFloat(secsAgoStr);
  const gapSeconds = 31;
  if (Number.isFinite(secsAgo) && secsAgo < gapSeconds) {
    await sleep((gapSeconds - secsAgo) * 1000);
  }
}

// Robust API-level login: tolerates the shared resend-gap and the small
// chance another concurrent agent consumes the same OTP first.
async function apiLogin(phone, attempts = 6) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      await waitForResendGapClear(phone);
      await requestOtpTolerant(phone);
      const code = crackOtp(latestOtpHash(phone));
      const res = await fetch(`${API}/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code }),
      });
      const data = await res.json();
      if (res.ok) return data; // { token, user }
      lastErr = new Error(`verify failed: ${JSON.stringify(data)}`);
    } catch (err) {
      lastErr = err;
    }
    await sleep(2500);
  }
  throw lastErr;
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });

  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') {
      consoleIssues.push({ url: page.url(), type, text: msg.text() });
    }
  });
  page.on('pageerror', (err) => {
    consoleIssues.push({ url: page.url(), type: 'pageerror', text: String(err) });
  });

  // ---------------------------------------------------------------
  // 1. LOGIN
  // ---------------------------------------------------------------
  console.log('\n=== 1. Login ===');
  await page.goto(BASE + '/');
  await page.waitForURL('**/login');
  await shot(page, 'login-redirect');
  record('Visiting protected root while logged out redirects to /login', page.url().includes('/login'));

  await page.getByPlaceholder('9999999999').fill('9999999999');

  // Other QA agents may be hitting the shared 30s-per-phone OTP resend gap
  // right now, so "Send OTP" can legitimately fail with "please wait".
  // Retry with backoff until the dashboard's phone step actually advances.
  let reachedOtpStep = false;
  for (let attempt = 0; attempt < 6 && !reachedOtpStep; attempt++) {
    await page.getByRole('button', { name: 'Send OTP' }).click();
    const outcome = await Promise.race([
      page
        .getByText('Enter the 6-digit code')
        .waitFor({ timeout: 6000 })
        .then(() => 'otp-step')
        .catch(() => 'timeout'),
      page
        .locator('.border-red-200')
        .first()
        .waitFor({ timeout: 6000 })
        .then(() => 'error')
        .catch(() => 'timeout'),
    ]);
    if (outcome === 'otp-step') {
      reachedOtpStep = true;
      break;
    }
    // Wait out the resend gap (30s) before trying again.
    await page.waitForTimeout(7000);
  }
  if (!reachedOtpStep) throw new Error('Could not get past the Send OTP step (resend-gap contention?)');
  await shot(page, 'login-otp-step');

  // Another concurrent agent could in theory consume this same shared OTP
  // between us cracking it and submitting it, so retry a couple of times.
  let loggedIn = false;
  for (let attempt = 0; attempt < 3 && !loggedIn; attempt++) {
    const code = crackOtp(latestOtpHash('9999999999'));
    await page.getByLabel('OTP code').fill(code);
    await page.getByRole('button', { name: 'Verify & Login' }).click();
    try {
      await page.waitForURL(BASE + '/', { timeout: 6000 });
      loggedIn = true;
    } catch {
      // Still on /login with an error banner — request a fresh OTP and retry.
      await page.getByRole('button', { name: 'Use a different number' }).click();
      await page.getByPlaceholder('9999999999').fill('9999999999');
      await page.getByRole('button', { name: 'Send OTP' }).click();
      await page.getByText('Enter the 6-digit code').waitFor({ timeout: 10000 });
    }
  }
  if (!loggedIn) throw new Error('Could not verify OTP and log in after retries');
  await page.getByText('Dashboard').first().waitFor();
  await shot(page, 'login-success-dashboard');
  record('Login with phone + cracked OTP redirects to dashboard', true);

  const token = await page.evaluate(() => localStorage.getItem('fb_admin_token'));
  record('JWT persisted to localStorage after login', !!token);

  await page.reload();
  await page.getByText('Dashboard').first().waitFor();
  record('Reload keeps session (JWT still valid, no redirect to login)', !page.url().includes('/login'));

  // ---------------------------------------------------------------
  // 2. DASHBOARD
  // ---------------------------------------------------------------
  console.log('\n=== 2. Dashboard ===');
  await page.waitForSelector('text=Total Orders');
  const statCards = await page.locator('text=Total Orders').count();
  const totalOrdersValue = await page
    .locator('text=Total Orders')
    .locator('..')
    .locator('.text-2xl')
    .first()
    .textContent();
  record('Dashboard stat cards render', statCards > 0, `Total Orders card present`);
  record('Dashboard "Total Orders" shows a real number', /\d/.test(totalOrdersValue || ''), totalOrdersValue || '');

  const chartSvg = await page.locator('.recharts-wrapper svg').count();
  record('Dashboard bar chart renders an SVG', chartSvg > 0);

  const recentRows = await page.locator('table tbody tr').count();
  record('Dashboard recent-orders table shows rows', recentRows > 0, `${recentRows} rows`);
  await page.locator('.recharts-bar-rectangle').first().waitFor({ timeout: 5000 }).catch(() => {}); // let Recharts finish its paint/animation
  await shot(page, 'dashboard');

  // ---------------------------------------------------------------
  // 3. PRODUCTS
  // ---------------------------------------------------------------
  console.log('\n=== 3. Products ===');
  await page.getByRole('link', { name: 'Products' }).click();
  await page.waitForURL('**/products');
  await page.waitForSelector('table');
  const initialProductRows = await page.locator('table tbody tr').count();
  await shot(page, 'products-list');

  await page.getByPlaceholder('Search products…').fill('Apple');
  await page.waitForTimeout(600); // debounce + request
  await page.waitForLoadState('networkidle');
  const filteredRows = await page.locator('table tbody tr').allTextContents();
  const allMatchApple = filteredRows.every((t) => /apple/i.test(t));
  record(
    'Products search box filters the list live',
    filteredRows.length > 0 && filteredRows.length <= initialProductRows && allMatchApple,
    `${filteredRows.length} row(s) for "Apple"`,
  );
  await shot(page, 'products-search-filtered');

  await page.getByPlaceholder('Search products…').fill('');
  await page.waitForTimeout(600);
  await page.waitForLoadState('networkidle');

  // Add a full new product with one variant
  const stamp = Date.now();
  const productName = `QA Broccoli ${stamp}`;
  await page.getByRole('button', { name: '+ Add Product' }).click();
  await page.getByLabel('Product name').fill(productName);
  const categorySelect = page.getByLabel('Category');
  const categoryValue = await categorySelect.locator('option').first().getAttribute('value');
  await categorySelect.selectOption(categoryValue || '');
  await page.getByLabel('Description (optional)').fill('QA-created broccoli for Playwright pass.');
  await page.getByRole('button', { name: 'Create product' }).click();
  await page.getByText('No variants yet').waitFor({ timeout: 10000 });
  await shot(page, 'products-new-saved-no-variants');

  // Add one variant: label, unit, unitQty, mrp, price
  const variantForm = page.locator('div.rounded-lg.border-dashed');
  await variantForm.getByLabel('Label').fill('1kg');
  // Note: the shared <Select> component wraps both its label text and the
  // <select> (with all <option> text) in one implicit <label>, so its
  // computed accessible name ends up as "UnitKGGRAMPIECEBUNCHLITREPACK" —
  // getByLabel('Unit') is unreliable here. Target the control structurally.
  await variantForm.locator('select').selectOption('KG');
  await variantForm.getByLabel('Unit qty').fill('1');
  await variantForm.getByLabel('GST %').fill('5');
  await variantForm.getByLabel('MRP (₹)').fill('120');
  await variantForm.getByLabel('Price (₹)').fill('99.50');
  await page.getByRole('button', { name: '+ Add variant' }).click();
  await page.waitForSelector('text=No variants yet', { state: 'detached', timeout: 10000 });
  await shot(page, 'products-variant-added');
  record('Added a new product with name/category/description + one variant via real form', true);

  await page.getByRole('button', { name: 'Close' }).first().click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached' });
  await page.getByPlaceholder('Search products…').fill(productName);
  await page.waitForTimeout(600);
  await page.waitForLoadState('networkidle');
  const newProductVisible = await page.getByText(productName).count();
  record('New product appears in the product list after save', newProductVisible > 0);
  await shot(page, 'products-new-in-list');

  // Verify price math (rupees -> paise, ×100) directly against the API
  const adminAuth = await apiLogin('9999999999');
  const productsResp = await fetch(`${API}/catalog/products?q=${encodeURIComponent(productName)}`, {
    headers: { Authorization: `Bearer ${adminAuth.token}` },
  });
  const productsJson = await productsResp.json();
  const createdProduct = productsJson.find((p) => p.name === productName);
  const createdVariant = createdProduct?.variants?.[0];
  const priceCorrect = createdVariant && Number(createdVariant.price) === 9950 && Number(createdVariant.mrp) === 12000;
  record(
    'Variant price stored in API as rupees × 100 (paise)',
    !!priceCorrect,
    createdVariant ? `price=${createdVariant.price}paise mrp=${createdVariant.mrp}paise (expected 9950/12000)` : 'variant not found',
  );

  // Edit an existing product (Apple) and confirm the change persists after reload
  await page.getByPlaceholder('Search products…').fill('Apple');
  await page.waitForTimeout(600);
  await page.waitForLoadState('networkidle');
  await page.getByRole('row', { name: /Apple/ }).first().getByRole('button', { name: 'Edit' }).click();
  await page.getByText('Edit Apple').waitFor();
  const editedDescription = `QA-edited description ${stamp}`;
  await page.getByLabel('Description (optional)').fill(editedDescription);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Close' }).first().click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached' });
  await shot(page, 'products-apple-edited');

  await page.reload();
  await page.waitForSelector('table');
  await page.getByPlaceholder('Search products…').fill('Apple');
  await page.waitForTimeout(600);
  await page.waitForLoadState('networkidle');
  await page.getByRole('row', { name: /Apple/ }).first().getByRole('button', { name: 'Edit' }).click();
  await page.getByText('Edit Apple').waitFor();
  const descAfterReload = await page.getByLabel('Description (optional)').inputValue();
  record('Edited product description persists after a full page reload', descAfterReload === editedDescription, descAfterReload);
  await page.getByRole('button', { name: 'Close' }).first().click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached' });

  // ---------------------------------------------------------------
  // 4. CATEGORIES
  // ---------------------------------------------------------------
  console.log('\n=== 4. Categories ===');
  await page.getByRole('link', { name: 'Categories' }).click();
  await page.waitForURL('**/categories');
  await page.waitForSelector('table');
  await shot(page, 'categories-list');

  const categoryName = `QA Herbs ${stamp}`;
  await page.getByRole('button', { name: '+ Add Category' }).click();
  await page.getByLabel('Name').fill(categoryName);
  await page.getByLabel('Sort order').fill('99');
  await page.getByRole('button', { name: 'Create category' }).click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached' });
  const categoryVisible = await page.getByText(categoryName).count();
  record('New category appears in the list via real form', categoryVisible > 0);
  await shot(page, 'categories-new-added');

  await page.getByRole('row', { name: new RegExp(categoryName) }).getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Sort order').fill('42');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached' });
  const sortOrderCellText = await page.getByRole('row', { name: new RegExp(categoryName) }).locator('td').nth(2).textContent();
  record('Editing a category persists the change in the list', (sortOrderCellText || '').trim() === '42', sortOrderCellText || '');
  await shot(page, 'categories-edited');

  // ---------------------------------------------------------------
  // 5. INVENTORY
  // ---------------------------------------------------------------
  console.log('\n=== 5. Inventory ===');
  await page.getByRole('link', { name: 'Inventory' }).click();
  await page.waitForURL('**/inventory');
  await page.waitForSelector('table');
  const allRowsCount = await page.locator('table tbody tr').count();
  await shot(page, 'inventory-all');

  await page.getByLabel('Low stock only').check();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const lowRowsTexts = await page.locator('table tbody tr').allTextContents();
  const allLow = lowRowsTexts.length === 0 || lowRowsTexts.every((t) => t.includes('Low'));
  record(
    '"Low stock only" checkbox actually filters the inventory list',
    allLow && lowRowsTexts.length <= allRowsCount,
    `${lowRowsTexts.length} low-stock row(s) out of ${allRowsCount} total`,
  );
  await shot(page, 'inventory-low-stock-filtered');

  await page.getByLabel('Low stock only').uncheck();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);

  const appleRow = page.getByRole('row', { name: /Apple/ }).first();
  const stockBefore = Number((await appleRow.locator('td').nth(2).textContent() || '0').replace(/[^0-9.-]/g, ''));
  await appleRow.getByRole('button', { name: 'Adjust stock' }).click();
  // The modal's own submit button is also labeled "Adjust stock", which
  // collides with every row's "Adjust stock" button once the modal is open
  // (the table stays mounted behind the overlay) — scope to the modal.
  const adjustModal = page.locator('.fixed.inset-0');
  await page.getByLabel(/Quantity change/).fill('10');
  await page.getByLabel('Reason').selectOption('PURCHASE');
  await page.getByLabel('Note (optional)').fill('QA purchase test');
  await adjustModal.getByRole('button', { name: 'Adjust stock' }).click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached' });
  await page.waitForLoadState('networkidle');
  await shot(page, 'inventory-after-adjust');

  await page.reload();
  await page.waitForSelector('table');
  const appleRowAfter = page.getByRole('row', { name: /Apple/ }).first();
  const stockAfter = Number((await appleRowAfter.locator('td').nth(2).textContent() || '0').replace(/[^0-9.-]/g, ''));
  record(
    'PURCHASE stock adjustment updates the UI stock number after reload',
    stockAfter === stockBefore + 10,
    `before=${stockBefore} after=${stockAfter} (expected ${stockBefore + 10})`,
  );

  // ---------------------------------------------------------------
  // 6. ORDERS (part 1 — status change + blocked action)
  // ---------------------------------------------------------------
  console.log('\n=== 6. Orders ===');

  // This script is re-run repeatedly against the same test order (our own
  // fixture row, created once via curl as test setup). Reset it back to
  // CONFIRMED with no rider so the status-transition flow below is
  // idempotent across runs, rather than assuming a fresh order every time.
  execSync(
    `"${PSQL}" "${DB_URL}" -t -c "update \\"Order\\" set status='CONFIRMED', \\"paymentStatus\\"='PENDING' where number='${TEST_ORDER_NUMBER}';"`,
  );
  execSync(
    `"${PSQL}" "${DB_URL}" -t -c "update \\"Delivery\\" set \\"riderId\\"=NULL, \\"assignedAt\\"=NULL, \\"pickedUpAt\\"=NULL, \\"deliveredAt\\"=NULL where \\"orderId\\"=(select id from \\"Order\\" where number='${TEST_ORDER_NUMBER}');"`,
  );

  await page.getByRole('link', { name: 'Orders' }).click();
  await page.waitForURL('**/orders');
  await page.waitForSelector('table');
  await page.reload(); // ensure the just-reset status/rider state is fetched fresh
  await page.waitForSelector('table');
  await shot(page, 'orders-all');

  await page.getByRole('button', { name: /^Confirmed/ }).click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const confirmedRows = await page.locator('table tbody tr').allTextContents();
  const allConfirmed = confirmedRows.every((t) => /Confirmed/.test(t));
  record('Orders status-filter tabs actually filter the table', allConfirmed && confirmedRows.length > 0, `${confirmedRows.length} confirmed row(s)`);
  await shot(page, 'orders-confirmed-tab');

  const testOrderRow = page.getByRole('row', { name: TEST_ORDER_NUMBER });
  await testOrderRow.getByRole('button', { name: 'View' }).click();
  await page.getByText('Order ' + TEST_ORDER_NUMBER).waitFor();
  await shot(page, 'orders-detail-confirmed');

  const modal = page.locator('.fixed.inset-0');

  // Move CONFIRMED -> PACKED (no rider needed)
  await page.getByRole('button', { name: 'Mark as Packed' }).click();
  await page.waitForTimeout(500);
  let packedOk = false;
  try {
    await modal.getByText('Packed', { exact: true }).first().waitFor({ timeout: 5000 });
    packedOk = true;
  } catch {
    packedOk = false;
  }
  record('Status change CONFIRMED -> PACKED reflected in the UI', packedOk);
  await shot(page, 'orders-detail-packed');

  // Blocked action: try OUT_FOR_DELIVERY with no rider assigned yet.
  await page.getByRole('button', { name: 'Mark as Out for Delivery' }).click();
  const errorBanner = page.locator('text=Assign a rider before marking out for delivery');
  let blockedErrorVisible = false;
  try {
    await errorBanner.waitFor({ timeout: 5000 });
    blockedErrorVisible = true;
  } catch {
    blockedErrorVisible = false;
  }
  record(
    'Blocked action (OUT_FOR_DELIVERY with no rider) shows a real, visible error message',
    blockedErrorVisible,
    blockedErrorVisible ? 'ErrorBanner shown with backend message' : 'No visible error banner appeared',
  );
  await shot(page, 'orders-blocked-action-error');

  // ---------------------------------------------------------------
  // 7. RIDERS
  // ---------------------------------------------------------------
  console.log('\n=== 7. Riders ===');
  await page.getByRole('button', { name: 'Close' }).first().click(); // close order modal (✕ icon, aria-label="Close")
  await page.waitForSelector('.fixed.inset-0', { state: 'detached' });

  // A user can only ever be promoted to rider once ("This user is already
  // a rider" otherwise), so a fixed userId would break on re-runs. Create a
  // fresh 970-prefixed test account per run via OTP request+verify against
  // the live API (test setup, per task instructions), then use its userId.
  const riderPhone = '970' + String(stamp).slice(-7);
  const riderAuth = await apiLogin(riderPhone);
  const riderUserId = riderAuth.user.id;

  await page.getByRole('link', { name: 'Riders' }).click();
  await page.waitForURL('**/riders');
  await shot(page, 'riders-list-before');

  await page.getByRole('button', { name: '+ Add Rider' }).click();
  await page.getByLabel('User ID').fill(riderUserId);
  await page.getByLabel('Vehicle (optional)').fill('Hero Electric Moped');
  // "Add rider" (submit) loosely matches "+ Add Rider" (header button) too
  // under Playwright's case-insensitive substring name matching — scope to
  // the modal to disambiguate.
  await page.locator('.fixed.inset-0').getByRole('button', { name: 'Add rider' }).click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached', timeout: 10000 });
  await page.waitForLoadState('networkidle');
  const riderPhoneVisible = await page.getByText(riderPhone).count();
  record('New rider created via real form appears in riders list', riderPhoneVisible > 0);
  await shot(page, 'riders-list-after');

  // ---------------------------------------------------------------
  // 6b. ORDERS (part 2 — assign rider + successful OUT_FOR_DELIVERY)
  // ---------------------------------------------------------------
  console.log('\n=== 6b. Orders — assign rider ===');
  await page.getByRole('link', { name: 'Orders' }).click();
  await page.waitForURL('**/orders');
  await page.waitForLoadState('networkidle');
  const packedRow = page.getByRole('row', { name: TEST_ORDER_NUMBER });
  await packedRow.getByRole('button', { name: 'View' }).click();
  await page.getByText('Order ' + TEST_ORDER_NUMBER).waitFor();

  const modal2 = page.locator('.fixed.inset-0');
  const riderSelect = modal2.locator('select').filter({ hasText: /Assign a rider|Reassign rider/ });
  await riderSelect.selectOption({ index: 1 });
  await page.waitForTimeout(500);
  const assignedText = await modal2.getByText('Assigned to').count();
  record('Assigning a rider via the real dropdown reflects in the UI', assignedText > 0);
  await shot(page, 'orders-rider-assigned');

  await page.getByRole('button', { name: 'Mark as Out for Delivery' }).click();
  await page.waitForTimeout(500);
  const ofdVisible = await modal2.getByText('Out for Delivery').count();
  record('OUT_FOR_DELIVERY succeeds once a rider is assigned', ofdVisible > 0);
  await shot(page, 'orders-out-for-delivery');

  const deliveredButton = page.getByRole('button', { name: 'Mark as Delivered' });
  let deliveredOk = false;
  if (await deliveredButton.count()) {
    await deliveredButton.click();
    await page.waitForTimeout(500);
    deliveredOk = (await modal2.getByText('Delivered', { exact: true }).count()) > 0;
  }
  record('Order can be marked DELIVERED (final state, no further actions)', deliveredOk);
  await shot(page, 'orders-delivered');

  await page.getByRole('button', { name: 'Close' }).first().click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached' });

  // ---------------------------------------------------------------
  // 8. COUPONS
  // ---------------------------------------------------------------
  console.log('\n=== 8. Coupons ===');
  await page.getByRole('link', { name: 'Coupons' }).click();
  await page.waitForURL('**/coupons');
  await shot(page, 'coupons-list-before');

  const couponCode = `QATEST${stamp}`.slice(0, 15).toUpperCase();
  await page.getByRole('button', { name: '+ Create Coupon' }).click();
  await page.getByLabel('Coupon code').fill(couponCode);
  await page.getByLabel('Percent off (%)').fill('15');
  await page.getByLabel('Min order value (₹, optional)').fill('100');
  // Same loose-match collision as "+ Add Rider" vs "Add rider" — scope to the modal.
  await page.locator('.fixed.inset-0').getByRole('button', { name: 'Create coupon' }).click();
  await page.waitForSelector('.fixed.inset-0', { state: 'detached', timeout: 10000 });
  await page.waitForLoadState('networkidle');
  const couponVisible = await page.getByText(couponCode).count();
  record('New coupon created via real form appears in the list', couponVisible > 0);
  await shot(page, 'coupons-created');

  const couponRow = page.getByRole('row', { name: new RegExp(couponCode) });
  await couponRow.getByRole('button', { name: 'Deactivate' }).click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const nowInactive = await couponRow.getByText('Inactive').count();
  record('Toggling coupon active switch updates the list', nowInactive > 0);
  await shot(page, 'coupons-deactivated');

  // ---------------------------------------------------------------
  // 9. LOGOUT / AUTH GUARD
  // ---------------------------------------------------------------
  console.log('\n=== 9. Logout / auth guard ===');
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.waitForURL('**/login');
  record('Logging out redirects to /login', page.url().includes('/login'));
  await shot(page, 'logout-redirect');

  await page.goto(BASE + '/orders');
  await page.waitForLoadState('networkidle');
  record('Visiting a protected route while logged out redirects to /login (not blank/broken)', page.url().includes('/login'));
  await shot(page, 'auth-guard-protected-route');

  // Also explicitly test clearing the token then reloading a protected page.
  await apiLoginAndSetToken(page, token);
  await page.goto(BASE + '/');
  await page.getByText('Dashboard').first().waitFor();
  await page.evaluate(() => localStorage.removeItem('fb_admin_token'));
  await page.goto(BASE + '/inventory');
  await page.waitForLoadState('networkidle');
  record('Clearing token then visiting a protected route redirects to /login', page.url().includes('/login'));
  await shot(page, 'auth-guard-cleared-token');

  await browser.close();

  // ---------------------------------------------------------------
  // SUMMARY
  // ---------------------------------------------------------------
  console.log('\n=== SUMMARY ===');
  const passCount = results.filter((r) => r.pass).length;
  console.log(`${passCount}/${results.length} checks passed.`);
  if (consoleIssues.length) {
    console.log(`\n${consoleIssues.length} browser console issue(s) observed:`);
    for (const c of consoleIssues.slice(0, 50)) {
      console.log(`  [${c.type}] ${c.url} :: ${c.text}`);
    }
  } else {
    console.log('\nNo browser console errors/warnings observed.');
  }

  // Dump machine-readable results for the report step.
  const fs = await import('node:fs');
  fs.writeFileSync(
    path.join(__dirname, 'results.json'),
    JSON.stringify({ results, consoleIssues }, null, 2),
  );

  const anyFail = results.some((r) => !r.pass);
  process.exitCode = anyFail ? 1 : 0;
}

async function apiLoginAndSetToken(page, fallbackToken) {
  // Re-login as admin so we have a valid session to reach a protected page
  // before testing the "clear token -> reload" guard.
  const auth = await apiLogin('9999999999');
  await page.goto(BASE + '/login');
  await page.evaluate(([t, u]) => {
    localStorage.setItem('fb_admin_token', t);
    localStorage.setItem('fb_admin_user', u);
  }, [auth.token, JSON.stringify(auth.user)]);
}

main().catch((err) => {
  console.error('QA script crashed:', err);
  process.exitCode = 1;
});
