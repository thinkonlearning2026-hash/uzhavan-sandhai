// End-to-end check of bargained bills and Sales Management, through the real
// API. It writes bills, purchases and expenses, so it only runs against a
// local server using a freshly seeded test database — never the live shop.
//
//   node apps/api/qa/sales.mjs            (API_PORT=3001 for another port)
import assert from 'node:assert/strict';

const API = `http://localhost:${process.env.API_PORT ?? 3000}/api`;
let token;
async function call(method, path, body, as = token) {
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
  const { devCode } = await ok('POST', '/auth/otp/request', { phone }, null);
  return (await ok('POST', '/auth/otp/verify', { phone, code: devCode }, null)).token;
}
const check = (name, actual, expected) => {
  assert.deepEqual(actual, expected, name);
  console.log('PASS', name);
};

token = await login('9999999999');
const store = (await ok('GET', '/stores'))[0];
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - 18.5 * 3600e3).toISOString().slice(0, 10);
const range = `?storeId=${store.id}&from=${today}&to=${today}`;
const overview = () => ok('GET', `/sales/overview${range}`);
const products = async () => ok('GET', `/catalog/products?storeId=${store.id}`);
const before = await overview();
assert.equal(before.bills + before.purchaseCount, 0, 'needs a fresh database');

const kg = (await products()).filter((p) => p.variants.some((v) => v.unit === 'KG' && Number(v.unitQty) === 1));
const [a, b, c] = kg;
const one = (p) => p.variants.find((v) => Number(v.unitQty) === 1);
const stockOf = async (id) => Number((await products()).find((p) => p.id === id).inventory[0].stock);

// --- Purchases: stock and prices ---
const stockA = await stockOf(a.id);
const lines = [
  { productId: a.id, qty: 10, total: 20000, sellPrice: 4000 }, // cost 20/kg, sell 40/kg
  { productId: b.id, qty: 5, total: 15000, sellPrice: 5000 }, // cost 30/kg, sell 50/kg
];
await ok('POST', '/sales/purchases', { storeId: store.id, date: today, supplier: 'Balan', lines });
check('purchase adds stock', await stockOf(a.id), stockA + 10);
const a2 = (await products()).find((p) => p.id === a.id);
check('selling rate reprices every pack size', a2.variants.map((v) => v.price), a2.variants.map((v) => Math.round(4000 * Number(v.unitQty))));

// --- Bargained bill: 2kg A (80) + 1kg B (50) = 130, agreed 120 ---
const bill = (items, extra = {}, as) =>
  call('POST', '/pos/orders', { storeId: store.id, paymentMethod: 'CASH', customerPhone: '9876543210', customerName: 'Test', customerAddress: 'Test', items, ...extra }, as);
const items = [{ variantId: one(a).id, qty: 2 }, { variantId: one(b).id, qty: 1 }];
const { order } = (await bill(items, { finalAmount: 12000 })).body;
check('bill records the agreed amount', [order.subtotal, order.discount, order.negotiatedDiscount, order.total, order.payments[0].amount], [13000, 1000, 1000, 12000, 12000]);
check('cannot agree more than the bill', (await bill(items, { finalAmount: 13001 })).status, 400);
check('cannot agree zero', (await bill(items, { finalAmount: 0 })).status, 400);
check('rejected bills take no stock', await stockOf(a.id), stockA + 8);

let o = await overview();
check('profit', [o.revenue, o.costOfGoods, o.grossProfit, o.netProfit, o.negotiated, o.purchaseSpend], [12000, 7000, 5000, 5000, 1000, 35000]);
check('item sales add up to the money collected', o.items.reduce((s, i) => s + i.sales, 0), 12000);

// --- Wastage and expenses ---
await ok('POST', '/sales/wastage', { storeId: store.id, date: today, productId: a.id, qty: 0.5, reason: 'Spoiled' });
await ok('POST', '/sales/expenses', { storeId: store.id, date: today, category: 'Transport', amount: 700, paymentMode: 'CASH' });
o = await overview();
check('net profit = gross - wastage - expenses', [o.grossProfit, o.wastageCost, o.expenses, o.netProfit], [5000, 1000, 700, 3300]);
check('cannot waste more than is in stock', (await call('POST', '/sales/wastage', { storeId: store.id, date: today, productId: a.id, qty: 99999, reason: 'Spoiled' })).status, 400);

// --- Return in two goes refunds what was paid, not the shelf price ---
const looked = await ok('GET', `/returns/lookup/${order.number}?storeId=${store.id}`);
check('line amounts add up to the agreed total', looked.items.reduce((s, i) => s + i.netAmount, 0), 12000);
let refunded = 0;
for (const item of looked.items) {
  for (const share of [0.3, 0.7]) {
    const r = await ok('POST', '/returns', { storeId: store.id, orderId: order.id, reason: 'Test', refundMode: 'CASH', items: [{ orderItemId: item.id, qty: Number(item.qty) * share }] });
    refunded += r.refundAmount;
  }
}
check('full return refunds exactly the agreed total', refunded, 12000);
o = await overview();
check('a fully returned bill leaves no sales or cost', [o.revenue, o.costOfGoods, o.refunds], [0, 0, 12000]);

// --- Cost follows the date of the purchase ---
await ok('POST', '/sales/purchases', { storeId: store.id, date: yesterday, lines: [{ productId: c.id, qty: 10, total: 10000 }] });
await ok('POST', '/pos/orders', { storeId: store.id, paymentMethod: 'UPI_COUNTER', customerPhone: '9876543210', customerName: 'Test', customerAddress: 'Test', items: [{ variantId: one(c).id, qty: 1 }] });
const costC = async () => (await overview()).items.find((i) => i.productId === c.id).cost;
check('uses the earlier purchase cost', await costC(), 1000);
await ok('POST', '/sales/purchases', { storeId: store.id, date: today, lines: [{ productId: c.id, qty: 10, total: 15000 }] });
check('a purchase entered after the sale corrects the cost', await costC(), 1500);
const list = await ok('GET', `/sales/purchases${range}`);
const stockC = await stockOf(c.id);
await ok('DELETE', `/sales/purchases/${list.rows.find((r) => r.name === c.name).id}`);
check('deleting a purchase restores stock and cost', [await stockOf(c.id), await costC()], [stockC - 10, 1000]);

const tomorrow = new Date(Date.now() + 29.5 * 3600e3).toISOString().slice(0, 10);
check('future dates are refused', (await call('POST', '/sales/purchases', { storeId: store.id, date: tomorrow, lines: [lines[0]] })).status, 400);

const row = (await ok('GET', `/sales/stock${range}`)).find((r) => r.productId === a.id);
check('stock summary', [row.purchased, row.sold, row.wasted, row.stock, row.costRate], [10, 0, 0.5, stockA + 9.5, 2000]);

// --- Cashier limit, and who can see what ---
await ok('PATCH', `/stores/${store.id}`, { maxNegotiationPercent: 5 });
// A number needs an account before it can be made staff, and the new role
// only applies from the next login — which the API allows 30 seconds later.
await login('9123456780');
await login('9123456781');
await ok('POST', '/staff', { phone: '9123456780', name: 'Cashier', role: 'BILLING', storeId: store.id });
await ok('POST', '/staff', { phone: '9123456781', name: 'Staff', role: 'STAFF', storeId: store.id });
await new Promise((resolve) => setTimeout(resolve, 31_000));
const cashier = await login('9123456780');
const staff = await login('9123456781');
const cashierBill = (finalAmount) => bill(items, { finalAmount, storeId: undefined }, cashier);
check('cashier over the limit is refused', (await cashierBill(12349)).status, 400);
check('cashier at the limit is allowed', (await cashierBill(12350)).status, 201);
check('admin is not limited', (await bill(items, { finalAmount: 10000 })).status, 201);
check('cashier cannot see profit', (await call('GET', `/sales/overview${range}`, null, cashier)).status, 403);
check('staff see only their own store', (await ok('GET', '/stores', null, staff)).map((s) => s.id), [store.id]);
await ok('PATCH', `/stores/${store.id}`, { maxNegotiationPercent: null });

const sum = await ok('GET', `/reports/summary?storeId=${store.id}`);
check('Reports items match money collected', sum.topProducts.reduce((s, p) => s + p.amount, 0), sum.totalSales);
console.log('All checks passed.');
