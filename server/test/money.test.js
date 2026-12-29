import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { couponDiscount, priceOrder } from '../src/pricing.js';
import { DEFAULT_SETTINGS } from '../src/db.js';
import { fails, runOrder, start } from './helpers.js';

const settings = { ...DEFAULT_SETTINGS };
const shop = { express_pct: 50, gstin: '' };

test('pricing: express, GST and who pays for a coupon', () => {
  const lines = [{ price: 10000, qty: 2.5 }];
  const plain = priceOrder({ lines, shop, express: true, coupon: null, delivery: 3000, platformFee: 500, settings });
  assert.deepEqual([plain.subtotal, plain.express_fee, plain.total, plain.commission], [25000, 12500, 41000, 5625]);
  const gst = priceOrder({ lines, shop: { ...shop, gstin: 'x' }, express: false, coupon: null, delivery: 0, platformFee: 0, settings });
  assert.equal(gst.tax, 4500);
  const own = priceOrder({ lines, shop, express: false, coupon: { kind: 'flat', value: 5000, shop_id: 1 }, delivery: 0, platformFee: 0, settings });
  assert.equal(own.shop_earning, 20000 - 3000, 'the shop pays for its own coupon');
  const ours = priceOrder({ lines, shop, express: false, coupon: { kind: 'flat', value: 5000, shop_id: null }, delivery: 0, platformFee: 0, settings });
  assert.equal(ours.shop_earning, 25000 - 3750, 'our coupon does not touch the shop');
  assert.equal(ours.total, own.total);
});

test('a coupon never makes the charge negative and respects its cap', () => {
  assert.equal(couponDiscount({ kind: 'flat', value: 50000 }, { charge: 20000, delivery: 3000 }), 20000);
  assert.equal(couponDiscount({ kind: 'pct', value: 50, max_discount: 10000 }, { charge: 90000, delivery: 3000 }), 10000);
  assert.equal(couponDiscount({ kind: 'delivery', value: 0 }, { charge: 90000, delivery: 3000 }), 3000);
});

test('every order splits exactly: customer total = shop + commission + fees + tip - our discount', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'delivered', qty: 5.5, order: { coupon: 'FIRST50', tip: 2000, express: true } });
  const o = env.db.get('SELECT * FROM orders WHERE id = ?', r.id);
  assert.equal(o.total, o.shop_earning + o.commission + o.delivery_fee + o.platform_fee + o.tip + o.rounding - (o.discount - o.shop_discount));
  assert.equal(o.discount, 10000);
  const tips = env.db.get("SELECT SUM(amount) n FROM driver_ledger WHERE kind = 'tip'").n;
  assert.equal(tips, 2000);
  await fails(r.customer.post('/api/orders', { shopId: 1, items: [{ serviceId: r.serviceId, qty: 4 }], addressId: r.address.id, payMethod: 'cash', coupon: 'FIRST50' }), 400, /first order/);
});

test('wallet pays by itself after weighing; short wallet leaves the bill open', async (t) => {
  const env = await start();
  t.after(env.stop);
  env.db.run('UPDATE users SET wallet = 50000 WHERE id = 1');
  const r = await runOrder(env, { until: 'weighed', order: { payMethod: 'wallet' } });
  assert.deepEqual([r.order.paid, r.order.paidVia], [true, 'wallet']);
  assert.equal((await r.customer.get('/api/wallet')).balance, 50000 - 31100);
  const poor = await runOrder(env, { until: 'at_shop', order: { payMethod: 'wallet' }, qty: 6 });
  await poor.shop.post(`/api/partner/order/${poor.id}/weigh`, { lines: [{ serviceId: poor.serviceId, qty: 6 }] });
  const o = await poor.customer.get(`/api/orders/${poor.id}`);
  assert.deepEqual([o.paid, o.canPay], [false, true]);
  await fails(poor.customer.post(`/api/orders/${poor.id}/pay`, { method: 'wallet' }), 409, /wallet has/);
});

test('online payment settles once; paying twice returns the extra to the wallet', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'weighed', order: { payMethod: 'online' } });
  const p = await r.customer.post(`/api/orders/${r.id}/pay`);
  const second = await r.customer.post(`/api/orders/${r.id}/pay`);
  assert.match((await env.call(null, 'GET', p.path)).data, /₹311/);
  for (let i = 0; i < 2; i++) assert.equal((await env.call(null, 'POST', `${p.path}/confirm`, {})).status, 200);
  assert.equal((await r.customer.get(`/api/orders/${r.id}`)).paidVia, 'online');
  const before = (await r.customer.get('/api/wallet')).balance;
  await env.call(null, 'POST', `${second.path}/confirm`, {});
  assert.equal((await r.customer.get('/api/wallet')).balance, before + 31100);
});

test('Razorpay: only a correct signature counts, in the browser and in the webhook', async (t) => {
  const env = await start({
    config: { razorpay: { keyId: 'k', keySecret: 'secret', webhookSecret: 'hook' } },
    fetchImpl: async (url) => { assert.equal(url, 'https://api.razorpay.com/v1/orders'); return { ok: true, json: async () => ({ id: 'order_1' }) }; },
  });
  t.after(env.stop);
  const c = await env.login('9000000001');
  const { path } = await c.post('/api/wallet/topup', { amount: 20000 });
  assert.equal((await env.call(null, 'POST', `${path}/confirm`, { razorpay_payment_id: 'pay_1', razorpay_signature: 'bad' })).status, 400);
  const raw = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1' } } } });
  const hook = (sig) => fetch(`${env.base}/webhooks/razorpay`, { method: 'POST', headers: { 'x-razorpay-signature': sig }, body: raw });
  assert.equal((await hook('nope')).status, 400);
  assert.equal((await c.get('/api/wallet')).balance, 25000);
  const good = createHmac('sha256', 'hook').update(raw).digest('hex');
  await hook(good); await hook(good);
  assert.equal((await c.get('/api/wallet')).balance, 45000);
  const sig = createHmac('sha256', 'secret').update('order_1|pay_1').digest('hex');
  assert.equal((await env.call(null, 'POST', `${path}/confirm`, { razorpay_payment_id: 'pay_1', razorpay_signature: sig })).status, 200);
  assert.equal((await c.get('/api/wallet')).balance, 45000, 'already settled, nothing is added twice');
});

test('payouts: driver cash is taken off, a failed payout comes back', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env);
  const admin = await env.admin();
  // The driver holds more cash than they earned, so only the shop is paid.
  assert.equal((await admin.post('/api/admin/payouts/run')).created, 1);
  await fails(r.driver.post('/api/driver/cashout'), 400, /nothing to pay/);
  const { path } = await r.driver.post('/api/driver/deposit', {});
  await env.call(null, 'POST', `${path}/confirm`, {});
  const e = await r.driver.get('/api/driver/earnings');
  assert.equal(e.cash, 0);
  await r.driver.post('/api/driver/cashout');
  assert.equal((await r.driver.get('/api/driver/earnings')).owed, 0);
  const list = await admin.get('/api/admin/payouts');
  const mine = list.find((p) => p.kind === 'driver');
  assert.equal(mine.amount, e.owed);
  await admin.post(`/api/admin/payouts/${mine.id}/finish`, { ok: false });
  assert.equal((await r.driver.get('/api/driver/earnings')).owed, e.owed);
  await fails(admin.post(`/api/admin/payouts/${mine.id}/finish`, { ok: true, utr: 'UTR123' }), 409);
});

test('refund goes to the wallet, never above the paid total, and can be charged to the shop', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env);
  const admin = await env.admin();
  await admin.post(`/api/admin/orders/${r.id}/refund`, { amount: 10000, chargeShop: true });
  await fails(admin.post(`/api/admin/orders/${r.id}/refund`, { amount: 30000 }), 400, /At most ₹211/);
  assert.equal((await r.customer.get('/api/wallet')).balance, 35000);
  assert.equal((await r.shop.get('/api/partner/1/earnings')).balance, 23460 - 10000);
});

test('Plus membership removes the delivery fee; referral pays both sides once', async (t) => {
  const env = await start();
  t.after(env.stop);
  const asha = await env.login('9000000001');
  await asha.post('/api/membership', { method: 'wallet' });
  const [address] = await asha.get('/api/addresses');
  const serviceId = (await asha.get('/api/shops/1')).services.find((x) => x.name === 'Wash & fold').id;
  const q = await asha.post('/api/quote', { shopId: 1, items: [{ serviceId, qty: 4 }], addressId: address.id });
  assert.equal(q.bill.deliveryFee, 0);

  const friend = await env.login('9000000055');
  await fails(friend.patch('/api/me', { name: 'Friend', referral: 'NOPE99' }), 400);
  await friend.patch('/api/me', { name: 'Friend', referral: (await asha.get('/api/me')).referralCode });
  assert.equal((await friend.get('/api/me')).wallet, 0, 'nothing is paid before the first order is delivered');
  env.db.run('UPDATE users SET referred_by = (SELECT id FROM users WHERE phone = ?) WHERE id = 1', '9000000055');
  await runOrder(env);
  assert.equal((await friend.get('/api/me')).wallet, 5000);
});
