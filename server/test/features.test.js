import assert from 'node:assert/strict';
import test from 'node:test';
import { HOME, PNG, fails, runOrder, start } from './helpers.js';

const DAY = 24 * 60;

test('a hotel gives an order to its partner laundry; the laundry washes it and gets its share', async (t) => {
  const env = await start();
  t.after(env.stop);
  const customer = await env.login('9000000001');
  const laundry = await env.login('9000000002'); // owns Bubble Lane Laundry, shop 1
  const hotel = await env.login('9000000003'); // owns Hotel Marigold Court, shop 2
  const driver = await env.login('9000000010', 'driver');
  await driver.post('/api/driver/online', { on: true, ...HOME });

  const nearby = (await hotel.get('/api/partner/2/links')).nearby;
  assert.ok(nearby.some((x) => x.id === 1) && nearby.every((x) => x.kind === 'laundry'));
  await fails(laundry.post('/api/partner/1/links', { laundryId: 3, share: 60 }), 409, /Only a live hotel/);
  const link = (await hotel.post('/api/partner/2/links', { laundryId: 1, share: 60 })).links[0];
  await fails(hotel.post(`/api/partner/2/links/${link.id}/accept`), 409, /invited laundry/);

  const [address] = await customer.get('/api/addresses');
  const item = (await customer.get('/api/shops/2')).services.find((x) => x.name === 'Blazer');
  const book = () => customer.post('/api/orders', { shopId: 2, items: [{ serviceId: item.id, qty: 2 }], addressId: address.id, payMethod: 'cash' });
  const { id } = await book();
  const path = `/api/partner/order/${id}`;
  await fails(hotel.post(`${path}/accept`, { partnerId: 1 }), 400, /not working with you/); // only invited so far
  assert.equal((await laundry.post(`/api/partner/1/links/${link.id}/accept`)).links[0].status, 'active');
  await fails(laundry.get(path), 404); // not theirs until the hotel gives it
  const [{ gets, ...partner }] = (await hotel.get(path)).partners;
  assert.deepEqual(partner, { id: 1, name: 'Bubble Lane Laundry', share: 60 });
  await hotel.post(`${path}/accept`, { partnerId: 1 });
  assert.equal((await hotel.get(path)).partnerShare, gets); // the choice screen showed the same amount
  assert.equal((await customer.get(`/api/orders/${id}`)).washedBy.name, 'Bubble Lane Laundry');

  // The driver takes the clothes to the laundry, and only the laundry has the code and does the work.
  env.tick();
  const pickup = (await driver.get('/api/driver/home')).offer;
  assert.equal(pickup.to.name, 'Bubble Lane Laundry');
  const go = async (trip, a, b) => {
    await driver.post(`/api/driver/trips/${trip}/accept`);
    await driver.post(`/api/driver/trips/${trip}/arrived`);
    await driver.post(`/api/driver/trips/${trip}/collect`, { code: await a(), bags: 1 });
    await driver.post(`/api/driver/trips/${trip}/complete`, { code: await b(), cashCollected: true });
  };
  const see = () => customer.get(`/api/orders/${id}`);
  await go(pickup.id, async () => (await see()).pickupCode, async () => {
    assert.equal((await hotel.get(path)).shopInCode, null);
    return (await laundry.get(path)).shopInCode;
  });
  await fails(hotel.post(`${path}/weigh`, { lines: [{ serviceId: item.id, qty: 2 }] }), 409, /Bubble Lane Laundry is doing/);
  const work = await laundry.get(path);
  assert.equal(work.from.name, 'Hotel Marigold Court');
  assert.equal(work.customer.phone, null);
  assert.equal(work.bill, null);
  assert.ok(work.catalog.some((x) => x.name === 'Bed sheet')); // the hotel's price list, not the laundry's
  assert.equal((await laundry.get('/api/partner/1/orders?tab=work')).orders[0].id, id);
  await laundry.post(`${path}/weigh`, { lines: [{ serviceId: item.id, qty: 2 }], bags: 1 });
  await laundry.post(`${path}/ready`);
  env.tick();
  const back = (await driver.get('/api/driver/home')).offer;
  assert.equal(back.from.name, 'Bubble Lane Laundry');
  await go(back.id, async () => (await laundry.get(path)).shopOutCode, async () => (await see()).deliveryCode);

  const o = env.db.get('SELECT * FROM orders WHERE id = ?', id);
  const share = Math.round((o.shop_earning - o.tax) * 0.6);
  assert.ok(share > 0 && o.tax > 0); // the hotel charges GST and keeps it
  assert.equal((await laundry.get('/api/partner/1/earnings')).balance, share);
  assert.equal((await hotel.get('/api/partner/2/earnings')).balance, o.shop_earning - share);
  assert.equal((await hotel.get('/api/partner/2/earnings')).week, o.shop_earning - share);

  // Ending the partnership stops new hand-overs.
  await laundry.post(`/api/partner/1/links/${link.id}/end`);
  await fails(hotel.post(`/api/partner/order/${(await book()).id}/accept`, { partnerId: 1 }), 400, /not working with you/);
  assert.deepEqual(env.errors, []);
});

test('a repeat pickup books itself a day ahead, can be skipped and paused, and says so when it cannot', async (t) => {
  const env = await start();
  t.after(env.stop);
  const { customer, shop, serviceId, address } = await runOrder(env, { until: 'placed' });
  const slots = await customer.get('/api/shops/1/slots');
  const slot = slots.pickup[1].slots[1]; // tomorrow, second window
  const body = { shopId: 1, items: [{ serviceId, qty: 5 }], addressId: address.id, payMethod: 'cash', pickupStart: slot.start, door: ['no_bell', 'nonsense'] };
  await fails(customer.post('/api/orders', { ...body, repeat: 3 }), 400);
  await customer.post('/api/orders', { ...body, repeat: 7 });
  const mine = () => customer.get('/api/schedules');
  assert.equal((await mine())[0].every, 'Every week');
  assert.deepEqual((await mine())[0].items, ['Wash & fold, 5 kg']);

  const count = async () => (await customer.get('/api/orders')).length;
  const before = await count();
  const until = (at) => { env.clock.t = at; env.tick(); };
  until(slot.start + 5 * DAY * 60_000);
  assert.equal(await count(), before);
  until(slot.start + 6 * DAY * 60_000 + 60_000);
  assert.equal(await count(), before + 1);
  const made = (await customer.get('/api/orders'))[0];
  assert.deepEqual((await customer.get(`/api/orders/${made.id}`)).door, ['no_bell']);
  env.tick();
  assert.equal(await count(), before + 1); // never twice

  const { id } = (await mine())[0];
  await customer.patch(`/api/schedules/${id}`, { skip: true });
  until(slot.start + 13 * DAY * 60_000 + 60_000);
  assert.equal(await count(), before + 1); // week two skipped

  const owner = await env.login('9000000002');
  await owner.post('/api/partner/1/accepting', { on: false });
  until(slot.start + 20 * DAY * 60_000 + 60_000);
  assert.equal(await count(), before + 1);
  assert.match((await mine())[0].lastNote, /not taking orders/);
  assert.match((await customer.get('/api/notifications'))[0].title, /not booked/);

  await customer.patch(`/api/schedules/${id}`, { active: false });
  await owner.post('/api/partner/1/accepting', { on: true });
  until(slot.start + 27 * DAY * 60_000 + 60_000);
  assert.equal(await count(), before + 1); // paused
  await fails((await env.login('9000000003')).patch(`/api/schedules/${id}`, { active: true }), 404); // someone else's
  assert.deepEqual(await customer.del(`/api/schedules/${id}`), []);
  assert.ok(shop);
  assert.deepEqual(env.errors, []);
});

test('repeating an "as soon as possible" pickup uses the same two-hour window next week', async (t) => {
  const env = await start();
  t.after(env.stop);
  const { customer } = await runOrder(env, { until: 'placed', order: { repeat: 14 } });
  // Booked on Monday after 10:00 in a shop that opens at 8: the window is 10 to 12.
  assert.match((await customer.get('/api/schedules'))[0].nextLabel, /^Mon 19 Jan, 10 AM$/);
  env.clock.t = Date.UTC(2026, 0, 18, 4, 35);
  env.tick();
  assert.equal((await customer.get('/api/orders'))[0].pickupLabel, 'Tomorrow, 10 AM – 12 PM');
});

test('the quote lists coupons with the best saving first and leaves out the ones already used', async (t) => {
  const env = await start();
  t.after(env.stop);
  const customer = await env.login('9000000001');
  const s = await customer.get('/api/shops/1');
  const [address] = await customer.get('/api/addresses');
  const line = (name, qty) => ({ serviceId: s.services.find((x) => x.name === name).id, qty });
  const quote = (items) => customer.post('/api/quote', { shopId: 1, items, addressId: address.id });
  const big = (await quote([line('Wash & fold', 10)])).offers; // ₹690
  assert.deepEqual(big.map((c) => [c.code, c.more]), [['BUBBLE20', 0], ['FIRST50', 0], ['FREERIDE', 0]]);
  assert.equal(big[0].saves, 13800);
  const small = (await quote([line('Wash & fold', 4)])).offers; // ₹276
  assert.deepEqual(small.map((c) => [c.code, c.saves, c.more]), [['FIRST50', 10000, 0], ['FREERIDE', 0, 2300], ['BUBBLE20', 0, 12400]]);
  await customer.post('/api/orders', { shopId: 1, items: [line('Wash & fold', 4)], addressId: address.id, payMethod: 'cash', coupon: 'FIRST50' });
  assert.ok(!(await quote([line('Wash & fold', 4)])).offers.some((c) => c.code === 'FIRST50'));
});

test('a private order leaves the list after it is done; the bill opens only with a signed link', async (t) => {
  const env = await start();
  t.after(env.stop);
  const { customer, order } = await runOrder(env, { order: { hidden: true, coupon: 'FIRST50' } });
  assert.equal((await customer.get('/api/orders')).length, 1);
  env.wait(181);
  assert.equal((await customer.get('/api/orders')).length, 0);
  assert.equal((await customer.get('/api/me')).saved, order.bill.discount);
  const { billUrl } = await customer.get(`/api/orders/${order.id}`);
  const page = await env.call(null, 'GET', billUrl);
  assert.equal(page.status, 200);
  assert.ok(page.data.includes(order.code) && page.data.includes('Bubble Lane Laundry'));
  assert.equal((await env.call(null, 'GET', billUrl.replace(/s=.*/, 's=wrong'))).status, 403);
  assert.equal((await env.call(null, 'GET', `/bill/${order.id}`)).status, 403);
});

test('popular items, search, filters, best sellers and item photos', async (t) => {
  const env = await start();
  t.after(env.stop);
  const { customer, shop, serviceId } = await runOrder(env, { until: 'placed' });
  const [address] = await customer.get('/api/addresses');
  for (let i = 0; i < 2; i++) await customer.post('/api/orders', { shopId: 1, items: [{ serviceId, qty: 4 }], addressId: address.id, payMethod: 'cash' });
  env.wait(6);
  const at = `lat=${HOME.lat}&lng=${HOME.lng}`;
  const popular = await customer.get(`/api/popular?${at}`);
  assert.equal(popular[0].id, serviceId);
  assert.equal(popular[0].sold, 3);
  assert.ok(popular.filter((x) => x.shop.id === popular[0].shop.id).length <= 2);
  assert.deepEqual((await customer.get('/api/shops/1')).services.filter((x) => x.best).map((x) => x.id), [serviceId]);

  const found = await customer.get(`/api/search?q=saree&${at}`);
  assert.ok(found.items.length >= 3 && found.items.every((x) => /saree/i.test(x.name)) && !found.shops.length);
  assert.equal((await customer.get(`/api/search?q=marigold&${at}`)).shops[0].name, 'Hotel Marigold Court');
  assert.ok((await customer.get(`/api/shops?offers=1&${at}`)).every((s) => s.offer));
  await shop.post('/api/partner/1/accepting', { on: false });
  assert.ok(!(await customer.get(`/api/shops?open=1&${at}`)).some((s) => s.id === 1));

  const file = await shop.post('/api/files', { kind: 'shop', data: PNG });
  await shop.patch(`/api/partner/1/services/${serviceId}`, { photoId: file.id });
  const photo = (await customer.get('/api/shops/1')).services.find((x) => x.id === serviceId).photo;
  assert.equal((await env.call(null, 'GET', photo)).status, 200);
  await fails(shop.patch(`/api/partner/1/services/${serviceId}`, { photoId: 'x' }), 403);
});

test('a shop buys the top place from its earnings, and cannot spend more than it has', async (t) => {
  const env = await start();
  t.after(env.stop);
  const { customer, shop } = await runOrder(env, { qty: 10 });
  const at = `lat=${HOME.lat}&lng=${HOME.lng}`;
  const { balance } = await shop.get('/api/partner/1/earnings');
  await fails(shop.post('/api/partner/1/feature', { days: 30 }), 409, /Your earnings are/);
  assert.match((await shop.post('/api/partner/1/feature', { days: 2 })).featuredUntil, /Jan/);
  assert.equal((await shop.get('/api/partner/1/earnings')).balance, balance - 2 * 9900);
  const list = await customer.get(`/api/shops?${at}`);
  assert.deepEqual([list[0].id, list[0].featured, list[1].featured], [1, true, false]);
  env.wait(2 * DAY + 5);
  assert.equal((await customer.get('/api/shops/1')).featured, false);
  assert.equal((await (await env.admin()).get('/api/admin/overview')).month.ads, 2 * 9900);
});

test('auto-accept, door instructions for the driver, busy places and past weeks', async (t) => {
  const env = await start();
  t.after(env.stop);
  const owner = await env.login('9000000002');
  assert.equal((await owner.post('/api/partner/1/auto-accept', { on: true })).autoAccept, true);
  const { customer, driver, id } = await runOrder(env, { until: 'placed' });
  assert.equal((await customer.get(`/api/orders/${id}`)).status, 'accepted');
  await customer.post(`/api/orders/${id}/door`, { door: ['gate', 'call'] });
  const busy = await driver.get('/api/driver/busy');
  assert.deepEqual([busy[0].name, busy[0].waiting, busy[0].recent], ['Bubble Lane Laundry', 1, 1]);
  env.tick();
  const { offer } = await driver.get('/api/driver/home');
  assert.equal(offer.from.door, undefined); // private until accepted
  await driver.post(`/api/driver/trips/${offer.id}/accept`);
  assert.deepEqual((await driver.get(`/api/driver/trips/${offer.id}`)).from.door, ['call', 'gate']);

  const old = await driver.get('/api/driver/earnings?back=1');
  assert.equal(old.title, '23 Dec – 29 Dec');
  assert.equal(old.days.length, 7);
  assert.equal((await owner.get('/api/partner/1/earnings')).title, 'Last 7 days');
  assert.deepEqual(env.errors, []);
});

test('in the demo a driver far from every shop is placed among the sample shops, and nowhere else', async (t) => {
  const env = await start();
  t.after(env.stop);
  const driver = await env.login('9000000010', 'driver');
  const at = () => { const d = env.db.get("SELECT lat, lng FROM drivers WHERE user_id = (SELECT id FROM users WHERE phone = '9000000010')"); return [d.lat, d.lng]; };
  await driver.post('/api/driver/online', { on: true, lat: 19.07, lng: 72.87 }); // Mumbai
  assert.deepEqual(at(), [12.9719, 77.6412]);
  await driver.post('/api/driver/location', { lat: 12.975, lng: 77.64 }); // near the shops: the real place
  assert.deepEqual(at(), [12.975, 77.64]);
  env.db.run('UPDATE shops SET lat = 19.071, lng = 72.871 WHERE id = 1'); // a shop of their own city
  await driver.post('/api/driver/location', { lat: 19.07, lng: 72.87 });
  assert.deepEqual(at(), [19.07, 72.87]);
  env.config.demoPoint = null; // a live server never moves anyone
  await driver.post('/api/driver/location', { lat: 28.6, lng: 77.2 });
  assert.deepEqual(at(), [28.6, 77.2]);
});
