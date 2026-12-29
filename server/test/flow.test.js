import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fails, runOrder, start } from './helpers.js';

test('an order goes from booking to delivery, and everyone is paid the right amount', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env);
  const o = r.order;
  assert.equal(o.status, 'delivered');
  assert.deepEqual([o.paid, o.paidVia], [true, 'cash']);
  // 4 kg x Rs 69 = 276, + 30 delivery (under 2 km) + 5 platform fee = 311
  assert.equal(o.bill.subtotal, 27600);
  assert.equal(o.total, 31100);
  assert.deepEqual(o.timeline.map((e) => e.status), [
    'placed', 'accepted', 'driver_pickup', 'picked_up', 'at_shop', 'processing', 'ready', 'driver_delivery', 'out_for_delivery', 'paid', 'delivered']);

  // The shop gets 85% of the laundry charge.
  const e = await r.shop.get('/api/partner/1/earnings');
  assert.equal(e.balance, 27600 - 4140);
  // The driver earned two trips and holds the cash.
  const d = await r.driver.get('/api/driver/earnings');
  const fare = env.db.get('SELECT fare FROM trips WHERE id = ?', r.pickupTrip).fare;
  assert.equal(d.owed, fare * 2);
  assert.equal(d.cash, 31100);

  // Ratings reach the shop and the driver, once.
  await r.customer.post(`/api/orders/${r.id}/review`, { shopStars: 5, driverStars: 4, comment: 'Fresh and folded' });
  await fails(r.customer.post(`/api/orders/${r.id}/review`, { shopStars: 1 }), 409);
  assert.equal((await r.customer.get('/api/shops/1')).ratingCount, 11);
  assert.equal(env.errors.length, 0);
});

test('hand-over codes: wrong ones are refused, five in a row lock the trip', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'accepted' });
  env.tick();
  const { offer } = await r.driver.get('/api/driver/home');
  assert.equal(offer.from.phone, undefined, 'an offer must not show the phone number');
  assert.equal(offer.from.address, undefined, 'an offer must not show the exact address');
  await r.driver.post(`/api/driver/trips/${offer.id}/accept`);
  const trip = await r.driver.get(`/api/driver/trips/${offer.id}`);
  assert.equal(trip.from.phone, '9000000001');
  assert.ok(!JSON.stringify(trip).includes((await r.customer.get(`/api/orders/${r.id}`)).pickupCode + '"'), 'the driver must not receive the code');
  await r.driver.post(`/api/driver/trips/${offer.id}/arrived`);
  const right = (await r.customer.get(`/api/orders/${r.id}`)).pickupCode;
  const wrong = right === '0000' ? '1111' : '0000';
  for (let i = 0; i < 5; i++) await fails(r.driver.post(`/api/driver/trips/${offer.id}/collect`, { code: wrong, bags: 1 }), 400, /not right/);
  await fails(r.driver.post(`/api/driver/trips/${offer.id}/collect`, { code: right, bags: 1 }), 409, /Too many/);
  env.wait(6);
  await r.driver.post(`/api/driver/trips/${offer.id}/collect`, { code: right, bags: 1 });
  assert.equal((await r.customer.get(`/api/orders/${r.id}`)).status, 'picked_up');
});

test('a final bill well above the estimate waits for the customer', async (t) => {
  const env = await start();
  t.after(env.stop);
  const a = await runOrder(env, { until: 'weighed', qty: 4, weighed: 7 });
  assert.equal(a.order.status, 'awaiting_approval');
  await fails(a.shop.post(`/api/partner/order/${a.id}/ready`), 409);
  await a.customer.post(`/api/orders/${a.id}/approve`);
  assert.equal((await a.customer.get(`/api/orders/${a.id}`)).status, 'processing');
});

test('declining the final bill sends the clothes back for the trip charge only', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'weighed', qty: 4, weighed: 7 });
  const o = await r.customer.post(`/api/orders/${r.id}/decline`);
  assert.equal(o.status, 'ready');
  assert.equal(o.unwashed, true);
  assert.equal(o.total, 3500);
  env.tick();
  const { offer } = await r.driver.get('/api/driver/home');
  assert.equal(offer.leg, 'delivery');
  for (const [step, body] of [['accept'], ['arrived'], ['collect', { code: (await r.shop.get(`/api/partner/order/${r.id}`)).shopOutCode, bags: 2 }], ['complete', { code: o.deliveryCode, cashCollected: true }]]) await r.driver.post(`/api/driver/trips/${offer.id}/${step}`, body);
  assert.equal((await r.shop.get('/api/partner/1/earnings')).balance, 0);
});

test('a small difference after weighing goes straight to washing', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'weighed', qty: 4, weighed: 4.2 });
  assert.equal(r.order.status, 'processing');
  assert.equal(r.order.bill.subtotal, 28980);
});

test('dispatch: offer expires, goes to the next driver, and an expired offer cannot be taken', async (t) => {
  const env = await start();
  t.after(env.stop);
  const other = await env.login('9000000011', 'driver');
  const r = await runOrder(env, { until: 'accepted' });
  await other.post('/api/driver/online', { on: true, lat: 12.99, lng: 77.65 });
  env.tick();
  const first = (await r.driver.get('/api/driver/home')).offer;
  assert.ok(first, 'the nearest driver is asked first');
  assert.equal((await other.get('/api/driver/home')).offer, null);
  env.wait(1);
  await fails(r.driver.post(`/api/driver/trips/${first.id}/accept`), 409, /expired/);
  env.tick();
  assert.equal((await r.driver.get('/api/driver/home')).offer, null);
  const second = (await other.get('/api/driver/home')).offer;
  assert.equal(second.id, first.id);
  await fails(r.driver.post(`/api/driver/trips/${first.id}/accept`), 403);
  await other.post(`/api/driver/trips/${second.id}/accept`);
  // Giving the trip up puts it back in the queue for somebody else.
  await other.post(`/api/driver/trips/${second.id}/release`, { reason: 'Puncture' });
  env.wait(3);
  await r.driver.post('/api/driver/location', { lat: 12.9719, lng: 77.6412 });
  env.tick(); env.tick();
  assert.ok((await r.driver.get('/api/driver/home')).offer);
});

test('with no driver, the office sees the stuck trip and assigns one by hand', async (t) => {
  const env = await start();
  t.after(env.stop);
  const customer = await env.login('9000000001');
  const shop = await env.login('9000000002');
  const [address] = await customer.get('/api/addresses');
  const serviceId = (await customer.get('/api/shops/1')).services[0].id;
  const o = await customer.post('/api/orders', { shopId: 1, items: [{ serviceId, qty: 3 }], addressId: address.id, payMethod: 'cash' });
  await shop.post(`/api/partner/order/${o.id}/accept`);
  env.wait(11);
  env.tick();
  const admin = await env.admin();
  const { stuck } = await admin.get('/api/admin/overview');
  assert.equal(stuck.length, 1);
  await admin.post(`/api/admin/trips/${stuck[0].tripId}/assign`, { driverId: 1 });
  const driver = await env.login('9000000010', 'driver');
  assert.equal((await driver.get('/api/driver/home')).trips[0].status, 'assigned');
});

test('a booking for later is not sent to drivers until shortly before the slot', async (t) => {
  const env = await start();
  t.after(env.stop);
  const c = await env.login('9000000001');
  const slots = await c.get('/api/shops/1/slots');
  const slot = slots.pickup[0].slots[1];
  const r = await runOrder(env, { until: 'accepted', order: { pickupStart: slot.start } });
  env.tick();
  assert.equal((await r.driver.get('/api/driver/home')).offer, null);
  env.clock.t = slot.start - 15 * 60_000;
  await r.driver.post('/api/driver/location', { lat: 12.9719, lng: 77.6412 });
  env.tick();
  assert.ok((await r.driver.get('/api/driver/home')).offer);
});

test('an order nobody answers is cancelled', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'placed' });
  env.wait(16);
  env.tick();
  const o = await r.customer.get(`/api/orders/${r.id}`);
  assert.deepEqual([o.status, o.cancelledBy], ['cancelled', 'system']);
});

test('cancelling: free before pickup, not possible after; a driver who already arrived is paid', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'accepted' });
  env.tick();
  const { offer } = await r.driver.get('/api/driver/home');
  await r.driver.post(`/api/driver/trips/${offer.id}/accept`);
  await r.driver.post(`/api/driver/trips/${offer.id}/arrived`);
  await r.customer.post(`/api/orders/${r.id}/cancel`, { reason: 'Not at home' });
  assert.equal((await r.driver.get('/api/driver/earnings')).owed, offer.fare);
  assert.equal((await r.driver.get('/api/driver/home')).trips.length, 0);
  const again = await runOrder(env, { until: 'at_shop' });
  await fails(again.customer.post(`/api/orders/${again.id}/cancel`), 409);
});

test('the promised return time is never while the shop is closed', async () => {
  const { workingTime } = await import('../src/slots.js');
  const shop = { open_time: '08:00', close_time: '21:00', days_off: '[4]' }; // closed on Thursday
  const ist = (s) => Date.parse(`${s}+05:30`);
  const at = (s) => workingTime(shop, ist(s), 'Asia/Kolkata');
  assert.equal(at('2026-12-30T10:07:00'), ist('2026-12-30T10:30:00')); // open: next half hour
  assert.equal(at('2026-12-30T21:00:00'), ist('2026-12-30T21:00:00')); // closing time itself is fine
  assert.equal(at('2026-12-30T05:42:00'), ist('2026-12-30T10:00:00')); // before opening: two hours after it opens
  assert.equal(at('2026-12-31T05:42:00'), ist('2027-01-01T10:00:00')); // weekly holiday is skipped
});
