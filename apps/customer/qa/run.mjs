// Independent Playwright QA pass for the Fresh Basket customer app (Expo web
// preview). Drives the real rendered app at http://localhost:8082 with a
// headless Chromium browser: real clicks, real typing, real navigation.
//
// IMPORTANT DOM QUIRK: expo-router/React Navigation on web keeps previously
// visited screens mounted in the background (position/size collapsed, not
// unmounted) for transition purposes. That means a plain
// `page.getByText(X).first()` can silently match a stale, zero-size element
// from a screen you've already navigated away from instead of the live one
// -- which caused confusing false negatives during development of this
// script (e.g. clicking a "1kg" variant chip that resolved to a collapsed
// product card left over from the Home rail). All text lookups below
// therefore go through vtext()/isVisibleText()/vregex(), which filter to
// elements with a real on-screen bounding box.
//
// Run from apps/customer: `node qa/run.mjs`
import { chromium } from 'playwright';
import { otpLogin, apiFetch } from './helpers.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOT_DIR = path.join(__dirname, 'screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const BASE_URL = 'http://localhost:8082';
// A fresh 984-prefixed number each run (still 10 digits, starts 9 so it
// passes the app's Indian-mobile regex) so repeated QA runs never collide
// with leftover addresses/orders from a previous run of this same script.
const CUSTOMER_PHONE = '984' + String(Date.now()).slice(-7);

const results = [];
const consoleIssues = [];
let shotSeq = 0;

function record(name, status, note = '') {
  results.push({ name, status, note });
  console.log(`[${status}] ${name}${note ? ' - ' + note : ''}`);
}

async function shot(page, name) {
  shotSeq += 1;
  const file = `${String(shotSeq).padStart(2, '0')}-${name}.png`;
  await page.screenshot({ path: path.join(SHOT_DIR, file) });
  return file;
}

// Returns the first match of `locator` that has a real (non-zero) bounding
// box, preferring one actually within the current viewport over an
// off-screen-but-real one (which a caller can still scroll to and click).
async function firstVisible(locator, page) {
  const n = await locator.count();
  const vh = page.viewportSize().height;
  let fallback = null;
  for (let i = 0; i < n; i++) {
    const el = locator.nth(i);
    const box = await el.boundingBox().catch(() => null);
    if (box && box.width > 0 && box.height > 0) {
      if (!fallback) fallback = el;
      if (box.y > -5 && box.y < vh + 5) return el;
    }
  }
  return fallback;
}

// Exact-text lookup, filtered to the genuinely rendered match.
async function vtext(page, text, { exact = true } = {}) {
  const el = await firstVisible(page.getByText(text, { exact }), page);
  if (!el) throw new Error(`No visible/rendered match for text "${text}"`);
  return el;
}

async function isVisibleText(page, text, opts = {}) {
  try {
    const el = await firstVisible(page.getByText(text, { exact: opts.exact ?? true }), page);
    return !!el;
  } catch {
    return false;
  }
}

async function vregex(page, pattern) {
  const el = await firstVisible(page.locator(`text=${pattern}`), page);
  if (!el) throw new Error(`No visible/rendered match for pattern ${pattern}`);
  return el;
}

// Several screens show the SAME formatted amount twice (e.g. cart's "Bill
// Details -> Item Total" card and the bottom-pinned footer total render
// identical text), while also having per-line prices that happen to match
// the same loose regex (e.g. a single item's own ₹90 line price). Picking
// the bottom-most ("last") match reliably lands on the aggregate footer
// total rather than an individual line, since the footer is pinned near the
// bottom of the screen and line items render above it in DOM/visual order.
async function lastVisible(locator, page) {
  void page;
  const n = await locator.count();
  let best = null;
  let bestY = -1;
  for (let i = 0; i < n; i++) {
    const el = locator.nth(i);
    const box = await el.boundingBox().catch(() => null);
    if (box && box.width > 0 && box.height > 0 && box.y > bestY) {
      bestY = box.y;
      best = el;
    }
  }
  if (!best) throw new Error('No visible/rendered match found');
  return best;
}

async function vregexLast(page, pattern) {
  return lastVisible(page.locator(`text=${pattern}`), page);
}

async function clickV(page, text, opts = {}) {
  const el = await vtext(page, text, opts);
  await el.scrollIntoViewIfNeeded().catch(() => {});
  await el.click();
  return el;
}

// Several screens (product/[slug], checkout, order/[id], order-success,
// address/new, address/list, login) are top-level Stack routes sitting
// *outside* the (tabs) group, so they render with no bottom tab bar at all.
// goTab() clicks the real tab bar item when it's present (same visible-match
// logic, biased toward the bottom of the viewport); when it isn't -- because
// we're currently on one of those tab-less screens -- it falls back to a
// direct URL navigation to the equivalent tab route.
const TAB_ROUTES = { Home: '', Categories: 'categories', Orders: 'orders', Cart: 'cart', Account: 'account' };

async function goTab(page, label) {
  const candidates = page.getByText(label, { exact: true });
  const count = await candidates.count();
  let best = null;
  let bestY = -1;
  const vh = page.viewportSize().height;
  for (let i = 0; i < count; i++) {
    const el = candidates.nth(i);
    const box = await el.boundingBox().catch(() => null);
    if (box && box.width > 0 && box.height > 0 && box.y > vh * 0.7 && box.y > bestY) {
      bestY = box.y;
      best = el;
    }
  }
  if (best) {
    await best.click();
  } else {
    await page.goto(`${BASE_URL}/${TAB_ROUTES[label]}`, { waitUntil: 'domcontentloaded' });
  }
  await page.waitForTimeout(400);
}

// Locates the bounding box of a cart/address-line's anchor text, used to
// find the stepper/trash controls that sit on the same row (RN-web has no
// useful accessible names on icon-only Pressables, so we anchor by position
// relative to nearby text).
async function rowBox(page, name) {
  const el = await vtext(page, name, { exact: false });
  return el.boundingBox();
}

async function stepperButton(page, name, symbol) {
  const box = await rowBox(page, name);
  const buttons = page.getByText(symbol, { exact: true });
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    const b = buttons.nth(i);
    const bb = await b.boundingBox().catch(() => null);
    if (bb && bb.width > 0 && Math.abs(bb.y - box.y) < 25) return b;
  }
  throw new Error(`stepper "${symbol}" not found near row "${name}"`);
}

// Finds the small icon-only Pressable (trash can) that belongs to the same
// row as `name`'s anchor text and clicks it. A fixed pixel offset doesn't
// generalize across screens -- the cart row (image+text+stepper+trash) and
// the address row (icon+multi-line text+trash) center their trailing icon
// at different vertical offsets from the first text line. Instead, scan the
// DOM for small square-ish empty-text leaf nodes (how RN-web icon fonts
// render) to the right of the anchor text, and click whichever is closest
// in y to the anchor's own vertical center.
async function clickRowTrash(page, name) {
  const box = await rowBox(page, name);
  const anchorY = box.y + box.height / 2;
  const anchorRight = box.x + box.width;
  const icon = await page.evaluate(
    ({ anchorY, anchorRight }) => {
      let best = null;
      let bestDy = Infinity;
      // Query every element (not just leaf div/span) -- RN-web icons render
      // as a small Pressable wrapper around a nested glyph node, and
      // filtering to "empty textContent" leaves proved unreliable (timing
      // dependent). Matching on size + position alone is more robust; any
      // duplicate nested matches share essentially the same coordinates.
      document.querySelectorAll('*').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width >= 12 && r.width <= 28 && r.height >= 12 && r.height <= 28 && r.x >= anchorRight - 40) {
          const cy = r.y + r.height / 2;
          const dy = Math.abs(cy - anchorY);
          if (dy < bestDy) {
            bestDy = dy;
            best = { x: r.x + r.width / 2, y: cy };
          }
        }
      });
      return best;
    },
    { anchorY, anchorRight },
  );
  if (!icon) throw new Error(`No trash-like icon found near row "${name}"`);
  await page.mouse.click(icon.x, icon.y);
}

async function waitAppReady(page) {
  await page.waitForSelector('text=Fresh Basket', { timeout: 30000 });
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 414, height: 896 } });
  const page = await context.newPage();

  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error' || type === 'warning') {
      consoleIssues.push({ type, text: msg.text(), url: page.url() });
    }
  });
  page.on('pageerror', (err) => {
    consoleIssues.push({ type: 'pageerror', text: err.message, url: page.url() });
  });
  // Single persistent handler for every native confirm()/alert() dialog for
  // the whole run (address delete, logout). Registering ad-hoc
  // page.once('dialog', ...) handlers at each call site is fragile here --
  // if a dialog doesn't fire exactly when expected, a leftover handler can
  // end up racing a later one on a different dialog and crash the process.
  page.on('dialog', (d) => d.accept().catch(() => {}));

  let placedOrderId = null;
  let placedOrderNumber = null;

  // ---------------------------------------------------------------
  // 1. LOGIN
  // ---------------------------------------------------------------
  try {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await waitAppReady(page);
    await shot(page, 'home-logged-out');

    await goTab(page, 'Account');
    await page.waitForSelector('text=Login to manage your account', { timeout: 10000 });
    await clickV(page, 'Login');
    await page.waitForURL(/.*\/login.*/, { timeout: 10000 });
    await shot(page, 'login-phone-step');

    const phoneInput = page.getByPlaceholder('98765 43210');
    await phoneInput.fill(CUSTOMER_PHONE);
    await clickV(page, 'Send OTP');

    await page.waitForSelector(`text=Enter the OTP sent to +91 ${CUSTOMER_PHONE}`, { timeout: 10000 });
    await shot(page, 'login-otp-step');

    // Brute-force the OTP the UI's "Send OTP" click just triggered, straight
    // from Postgres (no SMS provider wired up in dev).
    const otpInput = page.getByPlaceholder('••••••');
    const { execFileSync } = await import('child_process');
    const { createHash } = await import('crypto');
    const PSQL = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
    const DB_URL = 'postgresql://veg:veg@localhost:5433/veg';
    function latestHash(phone) {
      return execFileSync(
        PSQL,
        [DB_URL, '-t', '-A', '-c',
          `select "codeHash" from "OtpCode" where phone='${phone}' and consumed=false and "expiresAt" > now() order by "createdAt" desc limit 1;`],
        { encoding: 'utf8' },
      ).trim();
    }
    function brute(hash) {
      for (let i = 0; i < 1000000; i++) {
        const code = String(i).padStart(6, '0');
        if (createHash('sha256').update(code).digest('hex') === hash) return code;
      }
      return null;
    }
    const hash = latestHash(CUSTOMER_PHONE);
    const code = brute(hash);
    if (!code) throw new Error('Could not brute-force OTP for UI login');

    await otpInput.fill(code);
    await clickV(page, 'Verify & Continue');

    await page.waitForURL((url) => !url.toString().includes('/login'), { timeout: 10000 });
    await waitAppReady(page);
    await shot(page, 'login-success-home');
    record('Login: phone+OTP flow lands on home/tabs', 'PASS');
  } catch (err) {
    record('Login: phone+OTP flow lands on home/tabs', 'FAIL', err.message);
  }

  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitAppReady(page);
    await goTab(page, 'Account');
    await page.waitForSelector(`text=+91 ${CUSTOMER_PHONE}`, { timeout: 10000 });
    await shot(page, 'login-session-persisted-after-reload');
    record('Login: session persists after reload', 'PASS');
  } catch (err) {
    record('Login: session persists after reload', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 2. HOME
  // ---------------------------------------------------------------
  try {
    await goTab(page, 'Home');
    await waitAppReady(page);
    const expectedProducts = ['Tomato', 'Onion', 'Potato', 'Carrot', 'Banana', 'Apple', 'Spinach', 'Coriander'];
    const missing = [];
    for (const name of expectedProducts) {
      if (!(await isVisibleText(page, name))) missing.push(name);
    }
    const expectedCategories = ['Vegetables', 'Fruits', 'Leafy Greens'];
    const missingCats = [];
    for (const name of expectedCategories) {
      if (!(await isVisibleText(page, name))) missingCats.push(name);
    }
    await shot(page, 'home-rendered-with-seed-data');
    if (missing.length || missingCats.length) {
      record(
        'Home: categories & product rails render seeded data',
        'FAIL',
        `missing products: ${missing.join(', ') || 'none'}; missing categories: ${missingCats.join(', ') || 'none'}`,
      );
    } else {
      record('Home: categories & product rails render seeded data', 'PASS');
    }
  } catch (err) {
    record('Home: categories & product rails render seeded data', 'FAIL', err.message);
  }

  try {
    await clickV(page, 'Vegetables');
    await page.waitForURL(/.*categories.*/, { timeout: 10000 });
    await page.waitForTimeout(600);
    const sawVeg = await isVisibleText(page, 'Vegetables');
    await shot(page, 'home-category-tap-navigates');
    record('Home: tapping a category navigates to Categories tab', sawVeg ? 'PASS' : 'FAIL');
  } catch (err) {
    record('Home: tapping a category navigates to Categories tab', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 3. PRODUCT DETAIL
  // ---------------------------------------------------------------
  try {
    await goTab(page, 'Home');
    await waitAppReady(page);
    await clickV(page, 'Apple');
    await page.waitForURL(/.*product\/apple.*/, { timeout: 10000 });
    await page.waitForSelector('text=SELECT QUANTITY', { timeout: 10000 });
    await shot(page, 'product-detail-apple');

    // The footer price has a distinctive "₹<amount> (<variant label>)" shape,
    // unambiguous among the several ₹-prefixed texts on this screen (main
    // price, MRP strikethrough, each variant chip's own price).
    const footerPriceLoc = await vregex(page, '/^₹[\\d,]+ \\(/');
    const priceBefore = (await footerPriceLoc.textContent()).trim();

    // Switch to the 1kg variant chip.
    await clickV(page, '1kg');
    await page.waitForTimeout(500);
    const priceAfter = (await footerPriceLoc.textContent()).trim();
    await shot(page, 'product-detail-variant-switched');

    const variantOk = priceBefore !== priceAfter;
    record('Product detail: variant switch updates price', variantOk ? 'PASS' : 'FAIL', `${priceBefore} -> ${priceAfter}`);

    // Add to basket, then exercise qty stepper: increment, decrement, remove at 0.
    await clickV(page, 'Add to Basket');
    await page.waitForTimeout(300);
    await shot(page, 'product-detail-added-to-basket');

    // Stepper should now show qty 1 with +/- controls near the footer.
    const plusBtn = await vtext(page, '+');
    await plusBtn.click();
    await page.waitForTimeout(300);
    const qtyLoc = await vregex(page, '/^\\d+$/');
    const qtyAfterInc = (await qtyLoc.textContent()).trim();
    const minusBtn = await vtext(page, '−');
    await minusBtn.click();
    await page.waitForTimeout(300);
    const minusBtn2 = await vtext(page, '−');
    await minusBtn2.click(); // qty 2 -> 1 -> 0 (removes, back to "Add to Basket")
    await page.waitForTimeout(300);
    const backToAdd = await isVisibleText(page, 'Add to Basket');
    await shot(page, 'product-detail-stepper-removed-at-zero');

    record(
      'Product detail: qty stepper increment/decrement/remove-at-0',
      qtyAfterInc === '2' && backToAdd ? 'PASS' : 'FAIL',
      `qty after increment=${qtyAfterInc}, back to Add to Basket=${backToAdd}`,
    );
  } catch (err) {
    record('Product detail: variant switch / add to cart / qty stepper', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 4. CART TAB
  // ---------------------------------------------------------------
  try {
    // Cart is empty after the previous section (we decremented to 0). Add
    // two distinct products via their real product-detail "Add to Basket"
    // buttons so the cart has two lines to edit/remove.
    await page.goto(`${BASE_URL}/product/apple`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=Add to Basket', { timeout: 10000 });
    await clickV(page, 'Add to Basket');
    await page.waitForTimeout(300);

    await page.goto(`${BASE_URL}/product/banana`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=Add to Basket', { timeout: 10000 });
    await clickV(page, 'Add to Basket');
    await page.waitForTimeout(300);

    await goTab(page, 'Cart');
    await page.waitForSelector('text=My Cart', { timeout: 10000 });
    await page.waitForTimeout(500);
    await shot(page, 'cart-two-items');

    const appleVisible = await isVisibleText(page, 'Apple');
    const bananaVisible = await isVisibleText(page, 'Banana');
    record('Cart: added items show correctly', appleVisible && bananaVisible ? 'PASS' : 'FAIL');

    // Edit quantity: increment Apple's line twice (1 -> 3) and confirm the
    // footer total (and Bill Details item total) reflects it.
    const totalBeforeLoc = await vregexLast(page, '/^₹\\d+$/');
    const totalBefore = (await totalBeforeLoc.textContent()).trim();
    const applePlus = await stepperButton(page, 'Apple', '+');
    await applePlus.click();
    await page.waitForTimeout(250);
    const applePlus2 = await stepperButton(page, 'Apple', '+');
    await applePlus2.click();
    await page.waitForTimeout(250);
    const appleQtyLoc = await vregex(page, '/^\\d+$/');
    const appleQtyText = (await appleQtyLoc.textContent()).trim();
    await shot(page, 'cart-qty-incremented');

    // Remove Banana entirely via its row trash icon.
    await clickRowTrash(page, 'Banana');
    await page.waitForTimeout(400);
    const bananaGoneAfterRemove = !(await isVisibleText(page, 'Banana'));
    const totalAfterLoc = await vregexLast(page, '/^₹\\d+$/');
    const totalAfter = (await totalAfterLoc.textContent()).trim();
    await shot(page, 'cart-after-remove-banana');

    // Apple qty 3 @ ₹90 = ₹270, which should now be both the only line and
    // the recalculated total (Banana's ₹30 removed from the earlier ₹120).
    const expectedTotal = '₹270';
    const mathOk = totalBefore === '₹120' && totalAfter === expectedTotal && appleQtyText === '3';
    record(
      'Cart: edit qty / remove item / bill total recalculates',
      bananaGoneAfterRemove && mathOk ? 'PASS' : 'FAIL',
      `qty=${appleQtyText}, total before=${totalBefore}, after remove=${totalAfter} (expected ${expectedTotal}), bananaGone=${bananaGoneAfterRemove}`,
    );
  } catch (err) {
    record('Cart: items / qty edit / remove / bill total', 'FAIL', err.message);
  }

  // Extract the JWT the web app stored, so we can make verification API
  // calls (e.g. "did a bad order slip through?") as this same logged-in
  // customer without burning another OTP round-trip.
  const customerToken = await page.evaluate(() => localStorage.getItem('fresh_basket_token')).catch(() => null);

  // ---------------------------------------------------------------
  // 5. CHECKOUT - HAPPY PATH
  // ---------------------------------------------------------------
  try {
    await goTab(page, 'Cart');
    await page.waitForSelector('text=My Cart', { timeout: 10000 });
    await clickV(page, 'Proceed to Checkout');
    await page.waitForURL(/.*checkout.*/, { timeout: 10000 });
    await page.waitForTimeout(500);

    const noAddressYet = await isVisibleText(page, 'Add a delivery address');
    if (noAddressYet) {
      await clickV(page, 'Add a delivery address');
      await page.waitForURL(/.*address\/new.*/, { timeout: 10000 });
      await shot(page, 'checkout-add-address-form');

      await page.getByPlaceholder('Flat / House no, Building').fill('42 Fresh Basket Lane');
      await page.getByPlaceholder('Street, Area').fill('Indiranagar');
      await page.getByPlaceholder('560038').fill('560038');
      await clickV(page, 'Save Address');
      await page.waitForURL(/.*checkout.*/, { timeout: 10000 });
      await page.waitForTimeout(500);
    }
    await shot(page, 'checkout-address-selected');

    const addressShown = await isVisibleText(page, '42 Fresh Basket Lane', { exact: false });
    record('Checkout: add delivery address via real form', addressShown ? 'PASS' : 'FAIL');

    // COD is the only enabled payment option; confirm it's selected, then place.
    await shot(page, 'checkout-before-place-order');
    await clickV(page, 'Place Order');
    await page.waitForURL(/.*order-success.*/, { timeout: 15000 });
    await page.waitForTimeout(600);
    await shot(page, 'checkout-order-success');

    const orderNumberLoc = await vregex(page, '/^#/');
    const orderNumberText = (await orderNumberLoc.textContent()).trim();
    const otpVisible = await isVisibleText(page, 'Give this code to your delivery partner');
    let otpValue = null;
    if (otpVisible) {
      const otpValueLoc = await vregex(page, '/^\\d{4,6}$/');
      otpValue = (await otpValueLoc.textContent()).trim();
    }

    record(
      'Checkout happy path: COD order placed, success screen shows order # and delivery OTP',
      orderNumberText.startsWith('#') && otpVisible && otpValue ? 'PASS' : 'FAIL',
      `order=${orderNumberText}, otp=${otpValue}`,
    );

    // Capture the order id from the API using the customer's own token so
    // the order-tracking section can open it directly.
    if (customerToken) {
      const mine = await apiFetch('/orders', { token: customerToken });
      if (mine.ok && mine.data.length) {
        const latest = mine.data[0];
        placedOrderId = latest.id;
        placedOrderNumber = latest.number;
      }
    }
  } catch (err) {
    record('Checkout happy path: COD order placed, success screen shows order # and delivery OTP', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 6. CHECKOUT - ERROR PATH (invalid coupon)
  // ---------------------------------------------------------------
  try {
    let ordersBefore = 0;
    if (customerToken) {
      const r = await apiFetch('/orders', { token: customerToken });
      if (r.ok) ordersBefore = r.data.length;
    }

    await page.goto(`${BASE_URL}/product/carrot`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=Add to Basket', { timeout: 10000 });
    await clickV(page, 'Add to Basket');
    await page.waitForTimeout(300);

    await goTab(page, 'Cart');
    // Note: "Have a coupon code?" is a placeholder, not rendered text, so it
    // must be awaited via getByPlaceholder (a plain text= selector never
    // matches placeholder attributes and would hang until timeout).
    await page.getByPlaceholder('Have a coupon code?').waitFor({ state: 'visible', timeout: 10000 });
    await page.getByPlaceholder('Have a coupon code?').fill('NOTAREALCODE99');
    await clickV(page, 'Proceed to Checkout');
    await page.waitForURL(/.*checkout.*/, { timeout: 10000 });
    await page.waitForTimeout(500);
    await shot(page, 'checkout-invalid-coupon-before-place');

    await clickV(page, 'Place Order');
    await page.waitForTimeout(1500);
    await shot(page, 'checkout-invalid-coupon-error');

    const stillOnCheckout = /checkout/.test(page.url());
    // Error text renders in a red Text node directly under the payment card.
    let errorVisible = false;
    let errorText = '(no coupon-related error text found)';
    try {
      // The checkout screen also has a static note mentioning "coupon
      // discount" in its Order Summary card; the real server error renders
      // lower, right below the Payment Method card, so take the bottom-most
      // match rather than the first.
      const errorLoc = await vregexLast(page, '/coupon/i');
      errorVisible = true;
      errorText = (await errorLoc.textContent()).trim();
    } catch {
      /* no match */
    }

    const genericFallback = 'Could not place order. Try again.';
    const isRealServerMessage = errorVisible && errorText.toLowerCase() !== genericFallback.toLowerCase();

    let noBadOrderSlippedThrough = true;
    if (customerToken) {
      const r = await apiFetch('/orders', { token: customerToken });
      if (r.ok) {
        noBadOrderSlippedThrough = r.data.length === ordersBefore;
      }
    }

    record(
      'Checkout error path: invalid coupon shows real server message, no order created',
      stillOnCheckout && isRealServerMessage && noBadOrderSlippedThrough ? 'PASS' : 'FAIL',
      `stayedOnCheckout=${stillOnCheckout}, message="${errorText}", ordersBefore=${ordersBefore}, noBadOrder=${noBadOrderSlippedThrough}`,
    );

    // Clean up the cart so later sections start from a known state.
    await goTab(page, 'Cart');
    await page.waitForTimeout(300);
    if (await isVisibleText(page, 'Carrot')) {
      await clickRowTrash(page, 'Carrot');
      await page.waitForTimeout(300);
    }
  } catch (err) {
    record('Checkout error path: invalid coupon shows real server message, no order created', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 7. ORDER TRACKING (admin-side status progression via direct API calls)
  // ---------------------------------------------------------------
  try {
    if (!placedOrderId) throw new Error('No placed order id captured from the happy-path checkout');

    await page.goto(`${BASE_URL}/order/${placedOrderId}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=ORDER TRACKING', { timeout: 10000 });
    await page.waitForTimeout(500);
    // The step timeline always lists every status label regardless of where
    // the order actually is (it greys out future steps rather than hiding
    // them), so the meaningful live indicator is the hero banner's "Status:
    // <current>" line. Cross-check it against the server's own status.
    const initialOrder = await apiFetch(`/orders/${placedOrderId}`, { token: customerToken });
    const initialStatusLabel = {
      PLACED: 'Order Placed',
      CONFIRMED: 'Confirmed',
      PACKED: 'Packed at Dark Store',
      OUT_FOR_DELIVERY: 'Out for Delivery',
      DELIVERED: 'Delivered',
    }[initialOrder.data?.status];
    const heroMatchesServerStatus = initialStatusLabel ? await isVisibleText(page, initialStatusLabel, { exact: false }) : false;
    await shot(page, 'order-tracking-placed');
    record(
      'Order tracking: timeline renders and hero matches the order\'s real status',
      heroMatchesServerStatus ? 'PASS' : 'FAIL',
      `server status=${initialOrder.data?.status}`,
    );

    // Admin-side progression, as phone 9999999999, via direct API calls (not
    // through this browser session). Retries built into otpLogin() handle
    // contention from the other agents sharing this same admin phone/API.
    const admin = await otpLogin('9999999999', { retries: 25 });
    const adminToken = admin.token;

    const storesRes = await apiFetch('/stores', { token: adminToken });
    const storeId = storesRes.data[0].id;

    const ridersRes = await apiFetch(`/riders?storeId=${storeId}`, { token: adminToken });
    const rider = ridersRes.data.find((r) => r.user?.phone) || ridersRes.data[0];
    if (!rider) {
      throw new Error('No riders available on this store to assign');
    }

    // NOTE: orders created via POST /orders in this backend are observed to
    // already be CONFIRMED immediately (DB check: updatedAt === placedAt
    // with status=CONFIRMED right after creation), not PLACED as the task
    // brief assumed -- so the progression below is defensive: it fetches the
    // order's actual current status first and only PATCHes the statuses
    // still ahead of it, rather than assuming PLACED is the starting point.
    const STATUS_SEQUENCE = ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
    let currentStatus = initialOrder.data?.status || 'PLACED';
    let riderAssigned = false;

    for (const target of STATUS_SEQUENCE) {
      if (STATUS_SEQUENCE.indexOf(currentStatus) >= STATUS_SEQUENCE.indexOf(target)) continue;

      const r = await apiFetch(`/orders/${placedOrderId}/status`, {
        method: 'PATCH',
        token: adminToken,
        body: { status: target },
      });
      if (!r.ok) throw new Error(`advance to ${target} failed: ${JSON.stringify(r.data)}`);
      currentStatus = target;

      if (target === 'PACKED' && !riderAssigned) {
        const ar = await apiFetch(`/orders/${placedOrderId}/assign-rider`, {
          method: 'PATCH',
          token: adminToken,
          body: { riderId: rider.id },
        });
        if (!ar.ok) throw new Error(`assign-rider failed: ${JSON.stringify(ar.data)}`);
        riderAssigned = true;

        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('text=ORDER TRACKING', { timeout: 10000 });
        await page.waitForTimeout(400);
        await shot(page, 'order-tracking-rider-assigned');
      }

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('text=ORDER TRACKING', { timeout: 10000 });
      await page.waitForTimeout(400);
      await shot(page, `order-tracking-${target.toLowerCase().replace(/_/g, '-')}`);
    }

    if (!riderAssigned) {
      // Order was already past PACKED when we first checked it -- still
      // exercise assign-rider for real so the admin API call itself is
      // verified even though the UI won't visibly change from it.
      const ar = await apiFetch(`/orders/${placedOrderId}/assign-rider`, {
        method: 'PATCH',
        token: adminToken,
        body: { riderId: rider.id },
      });
      if (!ar.ok) throw new Error(`assign-rider failed: ${JSON.stringify(ar.data)}`);
    }

    await page.waitForTimeout(300);
    const deliveredVisible = await isVisibleText(page, 'Delivered ✓');
    const otpBoxGoneAfterDelivery = !(await isVisibleText(page, 'Give this code to your delivery partner'));
    const paidVisible = await isVisibleText(page, 'Payment status: PAID', { exact: false });
    await shot(page, 'order-tracking-final-delivered-paid');

    record(
      'Order tracking: CONFIRMED->PACKED->rider assigned->OUT_FOR_DELIVERY->DELIVERED reflected on refresh; OTP hidden & PAID shown once delivered',
      deliveredVisible && otpBoxGoneAfterDelivery && paidVisible ? 'PASS' : 'FAIL',
      `delivered=${deliveredVisible}, otpHidden=${otpBoxGoneAfterDelivery}, paid=${paidVisible}`,
    );
  } catch (err) {
    record('Order tracking: admin-driven status progression reflected on tracking screen', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 8. ORDERS TAB
  // ---------------------------------------------------------------
  try {
    await goTab(page, 'Orders');
    await page.waitForSelector('text=My Orders', { timeout: 10000 });
    await page.waitForTimeout(500);
    const orderRowVisible = placedOrderNumber ? await isVisibleText(page, `#${placedOrderNumber}`) : false;
    await shot(page, 'orders-tab-history');

    if (orderRowVisible) {
      await clickV(page, `#${placedOrderNumber}`);
      await page.waitForURL(new RegExp(`.*order/${placedOrderId}.*`), { timeout: 10000 });
      await page.waitForSelector('text=ORDER TRACKING', { timeout: 10000 });
      await shot(page, 'orders-tab-opens-tracking');
    }

    record('Orders tab: order appears in history and opens correct tracking screen', orderRowVisible ? 'PASS' : 'FAIL');
  } catch (err) {
    record('Orders tab: order appears in history and opens correct tracking screen', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 9. ACCOUNT TAB
  // ---------------------------------------------------------------
  try {
    await goTab(page, 'Account');
    await page.waitForSelector('text=Profile', { timeout: 10000 });
    await clickV(page, 'Edit');
    await page.waitForTimeout(300);

    const newName = 'QA Tester';
    const newEmail = 'qa.tester@example.com';
    await page.getByPlaceholder('Your name').fill(newName);
    await page.getByPlaceholder('you@example.com').fill(newEmail);
    await clickV(page, 'Save');
    await page.waitForTimeout(600);
    await shot(page, 'account-profile-edited');

    const nameShown = await isVisibleText(page, newName);
    const emailShown = await isVisibleText(page, newEmail);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=Profile', { timeout: 10000 });
    const nameShownAfterReload = await isVisibleText(page, newName);
    await shot(page, 'account-profile-persisted-after-reload');

    record(
      'Account: edit name/email persists',
      nameShown && emailShown && nameShownAfterReload ? 'PASS' : 'FAIL',
      `nameShown=${nameShown}, emailShown=${emailShown}, afterReload=${nameShownAfterReload}`,
    );
  } catch (err) {
    record('Account: edit name/email persists', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 9b. ACCOUNT -> ADDRESSES (add second, delete one, list updates)
  // ---------------------------------------------------------------
  try {
    await clickV(page, 'Saved Addresses');
    await page.waitForURL(/.*address\/list.*/, { timeout: 10000 });
    await page.waitForTimeout(400);
    const countBefore = await page.locator('text=/56003[0-9]/').count();
    await shot(page, 'address-list-before-add');

    await clickV(page, 'Add New Address');
    await page.waitForURL(/.*address\/new.*/, { timeout: 10000 });
    await clickV(page, 'Work');
    await page.getByPlaceholder('Flat / House no, Building').fill('7 Second Address Block');
    await page.getByPlaceholder('Street, Area').fill('Koramangala');
    await page.getByPlaceholder('560038').fill('560034');
    await clickV(page, 'Save Address');
    await page.waitForURL(/.*address\/list.*/, { timeout: 10000 });
    await page.waitForTimeout(400);
    await shot(page, 'address-list-after-add-second');

    const secondAddressVisible = await isVisibleText(page, '7 Second Address Block', { exact: false });
    const countAfterAdd = await page.locator('text=/56003[0-9]/').count();

    // Delete the newly added address (triggers a native confirm dialog via
    // Alert.alert on web, which React Native Web maps to window.confirm).
    await clickRowTrash(page, '7 Second Address Block');
    await page.waitForTimeout(500);
    await shot(page, 'address-list-after-delete');

    const secondAddressGone = !(await isVisibleText(page, '7 Second Address Block', { exact: false }));
    const countAfterDelete = await page.locator('text=/56003[0-9]/').count();

    record(
      'Account -> Addresses: add second address, delete one, list updates',
      secondAddressVisible && countAfterAdd > countBefore && secondAddressGone && countAfterDelete === countBefore ? 'PASS' : 'FAIL',
      `before=${countBefore}, afterAdd=${countAfterAdd}, afterDelete=${countAfterDelete}, secondVisible=${secondAddressVisible}, secondGone=${secondAddressGone}`,
    );
  } catch (err) {
    record('Account -> Addresses: add second address, delete one, list updates', 'FAIL', err.message);
  }

  // ---------------------------------------------------------------
  // 10. AUTH GUARD
  // ---------------------------------------------------------------
  try {
    await goTab(page, 'Account');
    await page.waitForSelector('text=Profile', { timeout: 10000 });
    await clickV(page, 'Log Out');
    await page.waitForTimeout(600);
    await shot(page, 'auth-guard-after-logout');

    const loggedOutAccountScreen = await isVisibleText(page, 'Login to manage your account');

    // Protected data (orders) should no longer be reachable/shown.
    await goTab(page, 'Orders');
    await page.waitForTimeout(400);
    const ordersGuarded = await isVisibleText(page, 'Login to see your orders');
    await shot(page, 'auth-guard-orders-tab-locked');

    // Checkout should bounce an unauthenticated user to /login.
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    const bouncedToLogin = /\/login/.test(page.url());
    await shot(page, 'auth-guard-checkout-bounced-to-login');

    record(
      'Auth guard: logout returns to login state and protected data is inaccessible',
      loggedOutAccountScreen && ordersGuarded && bouncedToLogin ? 'PASS' : 'FAIL',
      `accountLoggedOut=${loggedOutAccountScreen}, ordersGuarded=${ordersGuarded}, checkoutBounced=${bouncedToLogin}`,
    );
  } catch (err) {
    record('Auth guard: logout returns to login state and protected data is inaccessible', 'FAIL', err.message);
  }

  await browser.close();

  const consoleSummary = consoleIssues.reduce((acc, c) => {
    const key = c.text;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  fs.writeFileSync(
    path.join(__dirname, 'results.json'),
    JSON.stringify({ results, consoleIssues, consoleSummary }, null, 2),
  );
  console.log('\n--- FINAL RESULTS ---');
  for (const r of results) console.log(`${r.status}\t${r.name}\t${r.note}`);
  console.log(`\nDistinct console messages: ${Object.keys(consoleSummary).length}`);
  for (const [msg, count] of Object.entries(consoleSummary)) console.log(`  x${count}  ${msg}`);

  const anyFail = results.some((r) => r.status === 'FAIL');
  process.exit(anyFail ? 1 : 0);
}

main().catch((err) => {
  console.error('FATAL', err);
  process.exit(1);
});
