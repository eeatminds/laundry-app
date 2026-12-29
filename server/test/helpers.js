import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seedDemo } from '../src/seed.js';

// Monday 5 January 2026, 10:00 in India.
export const START = Date.UTC(2026, 0, 5, 4, 30);
export const HOME = { lat: 12.9719, lng: 77.6412 };
export const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

export async function start(overrides = {}) {
  const clock = { t: START };
  const errors = [];
  const config = {
    demo: true, demoPoint: HOME, dataDir: mkdtempSync(join(tmpdir(), 'laundry-')), timezone: 'Asia/Kolkata', publicUrl: '', adminPassword: 'office-pass', trustProxy: 0,
    msg91: { authKey: '', templateId: '' }, razorpay: { keyId: '', keySecret: '', webhookSecret: '' }, ...overrides.config,
  };
  const db = openDb(':memory:');
  const { app, ctx } = createApp({ db, config, now: () => clock.t, logger: { ...console, error: (e) => errors.push(e), warn() {} }, fetchImpl: overrides.fetchImpl });
  if (overrides.seed !== false) seedDemo(ctx);
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const call = async (token, method, path, body) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, data, headers: res.headers };
  };
  const as = (token) => {
    const f = (method) => async (path, body) => {
      const r = await call(token, method, path, body);
      if (r.status >= 400) throw Object.assign(new Error(`${method} ${path}: ${r.status} ${r.data.error}`), { status: r.status, code: r.data.code, text: r.data.error });
      return r.data;
    };
    return { token, get: f('GET'), post: f('POST'), patch: f('PATCH'), put: f('PUT'), del: f('DELETE') };
  };
  const login = async (phone, app = 'customer') => {
    clock.t += 31_000;
    const { demoCode } = await as().post('/api/auth/otp', { phone });
    return as((await as().post('/api/auth/verify', { phone, code: demoCode, app })).token);
  };
  const admin = async () => as((await as().post('/api/auth/admin', { password: 'office-pass' })).token);
  return { clock, db, ctx, config, errors, base, call, as, login, admin, stop: () => server.close(), tick: () => ctx.dispatch.tick(), wait: (min) => { clock.t += min * 60_000; } };
}

/** Books, and carries the order up to `until`. Returns everybody involved. */
export async function runOrder(env, { until = 'delivered', order = {}, qty = 4, weighed = qty } = {}) {
  const customer = await env.login('9000000001');
  const shop = await env.login('9000000002');
  const driver = await env.login('9000000010', 'driver');
  await driver.post('/api/driver/online', { on: true, ...HOME });
  const s = await customer.get('/api/shops/1');
  const [address] = await customer.get('/api/addresses');
  const serviceId = s.services.find((x) => x.name === 'Wash & fold').id;
  const placed = await customer.post('/api/orders', { shopId: 1, items: [{ serviceId, qty }], addressId: address.id, payMethod: 'cash', ...order });
  const id = placed.id;
  const out = { customer, shop, driver, id, serviceId, address };
  const see = () => customer.get(`/api/orders/${id}`);
  const trip = async () => { env.tick(); return (await driver.get('/api/driver/home')).offer; };
  const steps = {
    placed: async () => {},
    accepted: () => shop.post(`/api/partner/order/${id}/accept`),
    at_shop: async () => {
      const t = await trip();
      out.pickupTrip = t.id;
      await driver.post(`/api/driver/trips/${t.id}/accept`);
      await driver.post(`/api/driver/trips/${t.id}/arrived`);
      await driver.post(`/api/driver/trips/${t.id}/collect`, { code: (await see()).pickupCode, bags: 2 });
      await driver.post(`/api/driver/trips/${t.id}/complete`, { code: (await shop.get(`/api/partner/order/${id}`)).shopInCode });
    },
    weighed: () => shop.post(`/api/partner/order/${id}/weigh`, { lines: [{ serviceId, qty: weighed }] }),
    ready: () => shop.post(`/api/partner/order/${id}/ready`),
    out_for_delivery: async () => {
      const t = await trip();
      out.deliveryTrip = t.id;
      await driver.post(`/api/driver/trips/${t.id}/accept`);
      await driver.post(`/api/driver/trips/${t.id}/arrived`);
      await driver.post(`/api/driver/trips/${t.id}/collect`, { code: (await shop.get(`/api/partner/order/${id}`)).shopOutCode, bags: 2 });
    },
    delivered: async () => driver.post(`/api/driver/trips/${out.deliveryTrip}/complete`, { code: (await see()).deliveryCode, cashCollected: true }),
  };
  for (const [name, step] of Object.entries(steps)) {
    await step();
    if (name === until) break;
  }
  out.order = await see();
  return out;
}

export const fails = async (promise, status, pattern) => {
  try { await promise; } catch (e) {
    if (e.status !== status) throw e;
    if (pattern && !pattern.test(e.text)) throw new Error(`Expected ${pattern}, got: ${e.text}`);
    return e;
  }
  throw new Error(`Expected the call to fail with ${status}, but it worked.`);
};
