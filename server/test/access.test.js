import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOME, PNG, fails, runOrder, start } from './helpers.js';

test('login: wrong codes, limits, and no open door outside demo mode', async (t) => {
  const env = await start();
  t.after(env.stop);
  const anon = env.as();
  await fails(anon.post('/api/auth/otp', { phone: '12345' }), 400);
  const { demoCode } = await anon.post('/api/auth/otp', { phone: '+91 90000 00077' });
  await fails(anon.post('/api/auth/otp', { phone: '9000000077' }), 429);
  const wrong = demoCode === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await fails(anon.post('/api/auth/verify', { phone: '9000000077', code: wrong, app: 'customer' }), 400);
  await fails(anon.post('/api/auth/verify', { phone: '9000000077', code: demoCode, app: 'customer' }), 429);
  await fails(anon.post('/api/auth/admin', { password: 'guess' }), 401);

  const live = await start({ config: { demo: false }, seed: false });
  t.after(live.stop);
  const e = await fails(live.as().post('/api/auth/otp', { phone: '9000000077' }), 503);
  assert.ok(!/\d{6}/.test(e.text));
});

test('SMS login sends the code through MSG91 and never returns it', async (t) => {
  let sent;
  const env = await start({ seed: false, config: { demo: false, msg91: { authKey: 'key', templateId: 'tpl' } }, fetchImpl: async (url, init) => { sent = { url, init }; return { ok: true, json: async () => ({ type: 'success' }) }; } });
  t.after(env.stop);
  const out = await env.as().post('/api/auth/otp', { phone: '9876543210' });
  assert.deepEqual(out, {});
  const q = new URL(sent.url).searchParams;
  assert.equal(q.get('mobile'), '919876543210');
  assert.equal(sent.init.headers.authkey, 'key');
  await env.as().post('/api/auth/verify', { phone: '9876543210', code: q.get('otp'), app: 'customer' });
});

test('people cannot see or change what is not theirs', async (t) => {
  const env = await start();
  t.after(env.stop);
  const stranger = await env.login('9000000066');
  const otherShop = await env.login('9000000003');
  const otherDriver = await env.login('9000000011', 'driver');
  const r = await runOrder(env, { until: 'accepted' });
  await fails(stranger.get(`/api/orders/${r.id}`), 404);
  await fails(stranger.post(`/api/orders/${r.id}/cancel`), 404);
  await fails(stranger.get('/api/partner/1/earnings'), 404);
  await fails(otherShop.get(`/api/partner/order/${r.id}`), 404);
  await fails(otherShop.patch('/api/partner/1', { name: 'Taken over' }), 404);
  env.tick();
  const { offer } = await r.driver.get('/api/driver/home');
  await fails(otherDriver.post(`/api/driver/trips/${offer.id}/accept`), 403);
  await fails(otherDriver.get(`/api/driver/trips/${offer.id}`), 404);
  await fails(stranger.get(`/api/orders/${r.id}/chat/driver`), 403);
  // Each login works only in its own app.
  await fails(r.customer.get('/api/admin/overview'), 401);
  await fails(r.customer.get('/api/driver/home'), 401);
  await fails(r.driver.get('/api/orders'), 401);
  await fails(env.as().get('/api/orders'), 401);
  // The shop cannot see the customer's codes, the customer cannot see the shop's.
  const s = await r.shop.get(`/api/partner/order/${r.id}`);
  assert.ok(!('pickupCode' in s) && !('deliveryCode' in s));
  assert.ok(!('shopInCode' in r.order) && !('shopOutCode' in r.order));
});

test('documents open only with a signed link, and only real images or PDFs are stored', async (t) => {
  const env = await start();
  t.after(env.stop);
  const a = await env.login('9000000066');
  const b = await env.login('9000000067');
  await fails(a.post('/api/files', { kind: 'ticket', data: Buffer.from('<script>').toString('base64') }), 400);
  const f = await a.post('/api/files', { kind: 'ticket', data: PNG });
  assert.equal((await env.call(null, 'GET', f.url)).status, 200);
  assert.equal((await env.call(null, 'GET', `/files/${f.id}`)).status, 403);
  assert.equal((await env.call(null, 'GET', f.url.slice(0, -3) + 'AAA')).status, 403);
  await fails(b.post('/api/tickets', { topic: 'Help', text: 'Please help', photo: f.id }), 403);
});

test('driver sign-up: incomplete is refused, approval opens the app, new documents need a new check', async (t) => {
  const env = await start();
  t.after(env.stop);
  const d = await env.login('9000000088', 'driver');
  await d.patch('/api/me', { name: 'New Driver' });
  await fails(d.post('/api/driver/submit'), 400, /driving licence/);
  await fails(d.post('/api/driver/online', { on: true, ...HOME }), 403);
  const file = async () => (await d.post('/api/files', { kind: 'driver_doc', data: PNG })).id;
  await fails(d.put('/api/driver', { pan: 'WRONG' }), 400);
  await d.put('/api/driver', {
    city: 'Bengaluru', vehicle: 'scooter', vehicleNo: 'ka01ab1234', licenceNo: 'KA0120200001234', pan: 'abcde1234f', aadhaarLast4: '1234',
    bankName: 'New Driver', bankAccount: '1234567890', bankIfsc: 'hdfc0001234', emergencyName: 'Sister', emergencyPhone: '9000000099',
    photo: await file(), doc_aadhaar: await file(), doc_pan: await file(), doc_licence: await file(), doc_rc: await file(),
  });
  assert.equal((await d.post('/api/driver/submit')).status, 'pending');
  const admin = await env.admin();
  const [p] = await admin.get('/api/admin/drivers?status=pending');
  assert.ok(p.docs.doc_aadhaar.url);
  await fails(admin.post(`/api/admin/drivers/${p.id}/status`, { status: 'rejected' }), 400);
  await admin.post(`/api/admin/drivers/${p.id}/status`, { status: 'approved' });
  assert.equal((await d.post('/api/driver/online', { on: true, ...HOME })).online, true);
  const changed = await d.put('/api/driver', { bankAccount: '9999999999' });
  assert.deepEqual([changed.status, changed.online], ['pending', false]);
});

test('shop sign-up: hidden until approved, then sets its own prices', async (t) => {
  const env = await start();
  t.after(env.stop);
  const o = await env.login('9000000089');
  await o.patch('/api/me', { name: 'Hotel Owner' });
  const s = await o.post('/api/partner', { kind: 'hotel', name: 'Test Palace' });
  await fails(o.post(`/api/partner/${s.id}/submit`), 400, /bank account/);
  const doc = (await o.post('/api/files', { kind: 'shop_doc', data: PNG })).id;
  await o.patch(`/api/partner/${s.id}`, { address: 'Test Road 1', ...HOME, bankName: 'Hotel Owner', bankAccount: '1234567890', bankIfsc: 'HDFC0001234', docId: doc });
  await o.post(`/api/partner/${s.id}/services`, { category: 'wash_fold', name: 'Guest laundry', unit: 'kg', price: 15000 });
  await o.post(`/api/partner/${s.id}/submit`);
  const c = await env.login('9000000001');
  const find = async () => (await c.get(`/api/shops?lat=${HOME.lat}&lng=${HOME.lng}`)).find((x) => x.name === 'Test Palace');
  assert.equal(await find(), undefined);
  await fails(c.get(`/api/shops/${s.id}`), 404);
  const admin = await env.admin();
  await admin.post(`/api/admin/shops/${s.id}/status`, { status: 'approved' });
  assert.equal((await find()).from.price, 15000);
  // Changing the place needs a new check; changing prices does not.
  const [svc] = await o.get(`/api/partner/${s.id}/services`);
  await o.patch(`/api/partner/${s.id}/services/${svc.id}`, { price: 17500 });
  assert.equal((await find()).from.price, 17500);
  await o.patch(`/api/partner/${s.id}`, { address: 'Somewhere else 5' });
  assert.equal(await find(), undefined);
});

test('shop list: filters, search, and out-of-range addresses', async (t) => {
  const env = await start();
  t.after(env.stop);
  const c = await env.login('9000000001');
  const list = (q) => c.get(`/api/shops?lat=${HOME.lat}&lng=${HOME.lng}&${q}`);
  assert.deepEqual([...new Set((await list('kind=hotel')).map((s) => s.kind))], ['hotel']);
  assert.ok((await list('q=sneaker')).every((s) => s.name === 'Sole & Stitch Care'));
  assert.equal((await list('sort=price'))[0].name, 'Bubble Lane Laundry');
  const iron = await list('sort=price&category=iron');
  assert.deepEqual([iron[0].name, iron[0].from.price], ['Steam & Crease', 900]);
  assert.equal((await c.get('/api/shops?lat=28.6&lng=77.2')).length, 0);
  await c.post('/api/addresses', { label: 'Delhi', house: '1', area: 'Connaught Place', lat: 28.6, lng: 77.2 });
  const [far] = await c.get('/api/addresses');
  const serviceId = (await c.get('/api/shops/1')).services[0].id;
  await fails(c.post('/api/quote', { shopId: 1, items: [{ serviceId, qty: 5 }], addressId: far.id }), 400, /too far/);
});

test('bookings are checked on the server: slots, minimum order, bad quantities', async (t) => {
  const env = await start();
  t.after(env.stop);
  const c = await env.login('9000000001');
  const [a] = await c.get('/api/addresses');
  const serviceId = (await c.get('/api/shops/1')).services.find((x) => x.name === 'Wash & fold').id;
  const book = (over) => c.post('/api/orders', { shopId: 1, items: [{ serviceId, qty: 4 }], addressId: a.id, payMethod: 'cash', ...over });
  await fails(book({ items: [{ serviceId, qty: 1 }] }), 400, /Minimum order/);
  await fails(book({ items: [{ serviceId, qty: -4 }] }), 400);
  await fails(book({ items: [] }), 400);
  await fails(book({ pickupStart: env.clock.t + 1234 }), 409, /no longer available/);
  await fails(book({ payMethod: 'free' }), 400);
  // Late evening: no pickup now, only slots for the next days.
  env.wait(12 * 60);
  const slots = await c.get('/api/shops/1/slots');
  assert.equal(slots.asap, null);
  assert.equal(slots.pickup[0].day, 'Tomorrow');
  await fails(book({}), 409);
});

test('chat reaches the other side only while the trip runs', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'accepted' });
  env.tick();
  const { offer } = await r.driver.get('/api/driver/home');
  await fails(r.driver.post(`/api/orders/${r.id}/chat/driver`, { text: 'hi' }), 403);
  await r.driver.post(`/api/driver/trips/${offer.id}/accept`);
  await r.customer.post(`/api/orders/${r.id}/chat/driver`, { text: 'Ring the bell twice' });
  const chat = await r.driver.get(`/api/orders/${r.id}/chat/driver`);
  assert.deepEqual([chat.me, chat.messages[0].text], ['driver', 'Ring the bell twice']);
  await r.shop.post(`/api/orders/${r.id}/chat/shop`, { text: 'We are open till 9' });
  assert.equal((await r.customer.get(`/api/orders/${r.id}/chat/shop`)).messages.length, 1);
});

test('deleting an account removes personal details and is blocked while work is open', async (t) => {
  const env = await start();
  t.after(env.stop);
  const r = await runOrder(env, { until: 'accepted' });
  await fails(r.customer.del('/api/me', {}), 409, /running orders/);
  await fails(r.shop.del('/api/me', {}), 409, /shop still has/);
  await r.customer.post(`/api/orders/${r.id}/cancel`);
  await fails(r.customer.del('/api/me', {}), 409, /wallet/);
  await r.customer.del('/api/me', { giveUpWallet: true });
  await fails(r.customer.get('/api/me'), 401);
  const u = env.db.get('SELECT * FROM users WHERE id = 1');
  assert.deepEqual([u.phone, u.name], [null, 'Deleted user']);
  assert.equal(JSON.parse(env.db.get('SELECT address FROM orders WHERE id = ?', r.id).address).house, '');
});

test('SOS opens an urgent request with the place; support can answer', async (t) => {
  const env = await start();
  t.after(env.stop);
  const d = await env.login('9000000010', 'driver');
  await d.post('/api/driver/sos', HOME);
  const admin = await env.admin();
  assert.equal((await admin.get('/api/admin/overview')).urgent, 1);
  const [k] = await admin.get('/api/admin/tickets');
  assert.match((await admin.get(`/api/admin/tickets/${k.id}`)).messages[0].text, /12\.9719,77\.6412/);
  await admin.post(`/api/admin/tickets/${k.id}/reply`, { text: 'Calling you now', close: true });
  assert.equal((await d.get(`/api/tickets/${k.id}`)).messages.length, 2);
});

test('settings are checked and take effect', async (t) => {
  const env = await start();
  t.after(env.stop);
  const admin = await env.admin();
  await fails(admin.put('/api/admin/settings', { commissionPct: 90 }), 400);
  await fails(admin.put('/api/admin/settings', { _secret: 'x' }), 400);
  await admin.put('/api/admin/settings', { commissionPct: 20 });
  const r = await runOrder(env);
  assert.equal((await r.shop.get('/api/partner/1/earnings')).balance, 27600 * 0.8);
  const csv = (await admin.post('/api/admin/payouts/run'), await env.call(admin.token, 'GET', '/api/admin/payouts.csv'));
  assert.match(csv.data, /"Bubble Lane Laundry"/);
});

test('the sample office password works only in demo mode', async () => {
  const { loadConfig } = await import('../src/config.js');
  assert.equal(loadConfig({ DEMO_MODE: 'true', ADMIN_PASSWORD: 'change-me' }).adminPassword, 'change-me');
  assert.equal(loadConfig({ DEMO_MODE: 'false', ADMIN_PASSWORD: 'change-me' }).adminPassword, '');
  assert.equal(loadConfig({ ADMIN_PASSWORD: 'my-own' }).adminPassword, 'my-own');
});
