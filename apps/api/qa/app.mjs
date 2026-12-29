// End-to-end check of what the customer and rider apps rely on, through the
// real API: totals, ordering, cancelling, delivery and account deletion. It
// places orders, so it only runs against a local server using a freshly
// seeded test database — never the live shop.
//
//   node apps/api/qa/app.mjs            (API_PORT=3001 for another port)
import assert from 'node:assert/strict';

const API = `http://localhost:${process.env.API_PORT ?? 3000}/api`;
async function call(method, path, body, as) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as && { Authorization: `Bearer ${as}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}
async function ok(method, path, body, as) {
  const r = await call(method, path, body, as);
  assert.ok(r.status < 300, `${method} ${path} -> ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}
async function login(phone) {
  const { devCode } = await ok('POST', '/auth/otp/request', { phone });
  return (await ok('POST', '/auth/otp/verify', { phone, code: devCode })).token;
}
const check = (name, actual, expected) => {
  assert.deepEqual(actual, expected, name);
  console.log('PASS', name);
};
const CUSTOMER = '9811111111';
const RIDER = '9822222222';

const admin = await login('9999999999');
const customer = await login(CUSTOMER);
await login(RIDER); // riders must have logged in once before they're promoted
const riderPromotedAt = Date.now();
const store = (await ok('GET', '/stores', null, admin))[0];
await ok('POST', '/riders', { phone: RIDER, storeId: store.id, name: 'Test Rider' }, admin);
const products = () => ok('GET', `/catalog/products?storeId=${store.id}`);
const [a, b, c] = (await products()).filter((p) => p.variants.some((v) => v.unit === 'KG' && Number(v.unitQty) === 1));
const one = (p) => p.variants.find((v) => Number(v.unitQty) === 1);
await ok('POST', '/sales/purchases', {
  storeId: store.id,
  date: new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10),
  lines: [a, b].map((p, i) => ({ productId: p.id, qty: 20, total: 40000, sellPrice: [4000, 6000][i] })),
}, admin);
const stockOf = async (p) => Number((await products()).find((x) => x.id === p.id).inventory[0].stock);
const quote = (items, extra = {}) => ok('POST', '/orders/quote', { storeId: store.id, items, ...extra });

// --- Totals before ordering ---
const cart = [{ variantId: one(a).id, qty: 1.5 }, { variantId: one(b).id, qty: 1 }]; // 60 + 60
const q = await quote(cart);
check('quote adds the delivery fee below the free limit', [q.subtotal, q.deliveryFee, q.total], [12000, store.flatDeliveryFee, 12000 + store.flatDeliveryFee]);
check('quote is free above the limit', (await quote([{ variantId: one(b).id, qty: 4 }])).deliveryFee, 0);
const tooMuch = (await stockOf(a)) + 1;
check('quote flags what is short', (await quote([{ variantId: one(a).id, qty: tooMuch }])).items[0].available, false);
const share = await quote([{ variantId: one(a).id, qty: tooMuch - 2 }, { variantId: one(a).id, qty: 2 }]);
check('lines of one product share its stock', share.items.map((i) => i.available), [true, false]);
check('unknown item is unavailable, not an error', (await quote([{ variantId: 'nope', qty: 1 }])).items[0].available, false);
await ok('POST', '/coupons', { code: 'TEN', percentOff: 10, minOrder: 10000, validFrom: new Date(Date.now() - 1e6), validTo: new Date(Date.now() + 1e8) }, admin);
check('quote applies a coupon', (await quote(cart, { couponCode: 'ten' })).discount, 1200);
check('quote explains a bad coupon', (await quote(cart, { couponCode: 'BAD' })).couponError, 'Coupon is not valid');

// --- Ordering and cancelling ---
const near = { line1: '12 Test St', city: 'Dindigul', pincode: '624001', lat: store.lat, lng: store.lng };
const address = await ok('POST', '/addresses', near, customer);
const order = (extra = {}) => call('POST', '/orders', { items: cart, addressId: address.id, paymentMethod: 'COD', ...extra }, customer);
const before = await stockOf(a);
const first = (await order({ couponCode: 'TEN' })).body.order;
check('order costs what the quote said', first.total, (await quote(cart, { couponCode: 'TEN' })).total);
check('ordering takes stock', await stockOf(a), before - 1.5);
check('address in use cannot be deleted', (await call('DELETE', `/addresses/${address.id}`, null, customer)).status, 400);
check('address in use cannot be moved', (await call('PATCH', `/addresses/${address.id}`, { line1: 'x' }, customer)).status, 400);
check('address in use can still be made default', (await call('PATCH', `/addresses/${address.id}`, { isDefault: true }, customer)).status, 200);
check('account with an order in progress cannot be deleted', (await call('DELETE', '/auth/me', null, customer)).status, 400);
check("someone else cannot cancel it", (await call('POST', `/orders/${first.id}/cancel`, null, admin)).status, 404);
const taps = await Promise.all([1, 2, 3].map(() => call('POST', `/orders/${first.id}/cancel`, null, customer)));
check('only one of three quick cancels works', taps.map((t) => t.status).sort(), [200, 400, 400]);
check('cancelling returns the stock once', await stockOf(a), before);
check('shop cannot pack a cancelled order', (await call('PATCH', `/orders/${first.id}/status`, { status: 'PACKED' }, admin)).status, 400);

// --- Delivery area drawn on the map is what counts ---
const km = 1 / 111;
const box = (d) => [[-d, -d], [-d, d], [d, d], [d, -d]].map(([y, x]) => ({ lat: store.lat + y * km, lng: store.lng + x * km }));
const far = await ok('POST', '/addresses', { ...near, lat: store.lat + 2 * km }, customer);
await ok('PATCH', `/stores/${store.id}`, { deliveryZone: box(1) }, admin);
check('outside the drawn area is refused', (await order({ addressId: far.id })).status, 400);
await ok('PATCH', `/stores/${store.id}`, { deliveryZone: box(3) }, admin);
const second = (await order({ addressId: far.id })).body.order;
check('inside the drawn area is accepted', second.status, 'CONFIRMED');
await ok('PATCH', `/stores/${store.id}`, { deliveryZone: null }, admin);

// --- Delivery ---
await new Promise((r) => setTimeout(r, Math.max(0, riderPromotedAt + 31000 - Date.now())));
const rider = await login(RIDER);
await ok('PATCH', '/riders/me/online', { online: true, lat: store.lat, lng: store.lng }, rider);
await ok('PATCH', `/orders/${second.id}/status`, { status: 'PACKED' }, admin);
check('packed order cannot be cancelled by the customer', (await call('POST', `/orders/${second.id}/cancel`, null, customer)).status, 400);
const [job] = await ok('GET', '/riders/me/deliveries', null, rider);
check('packing gives the order to the online rider', job.orderId, second.id);
check('rider is never sent the delivery code', 'otp' in job, false);
await ok('POST', `/deliveries/${second.id}/pickup`, null, rider);
check('customer can follow the rider', (await ok('GET', `/orders/${second.id}/tracking`, null, customer)).available, true);
const { otp } = (await ok('GET', `/orders/${second.id}`, null, customer)).delivery;
const wrong = otp === '0000' ? '1111' : '0000';
check('wrong code is refused', (await call('POST', `/deliveries/${second.id}/deliver`, { otp: wrong, collectedVia: 'CASH' }, rider)).status, 400);
await ok('POST', `/deliveries/${second.id}/deliver`, { otp, collectedVia: 'CASH' }, rider);
check("rider's cash to hand over", await ok('GET', '/riders/me/today', null, rider), { delivered: 1, cash: second.total, upi: 0 });
const [past] = await ok('GET', '/riders/me/history', null, rider);
check('history has it, without the code', [past.orderId, 'otp' in past], [second.id, false]);

// --- Deleting the account ---
check('riders cannot delete themselves', (await call('DELETE', '/auth/me', null, rider)).status, 403);
await ok('DELETE', '/auth/me', null, customer);
check('deleted login stops working', (await call('GET', '/auth/me', null, customer)).status, 401);
const kept = await ok('GET', `/orders/${second.id}`, null, admin);
check('the bill is kept without the person', [kept.total, kept.customer.name, kept.customer.phone.includes(CUSTOMER), kept.address], [second.total, 'Deleted customer', false, null]);
const again = await login(CUSTOMER);
check('the number can sign up again, fresh', (await ok('GET', '/orders', null, again)).length, 0);
console.log('\nAll app checks passed.');
