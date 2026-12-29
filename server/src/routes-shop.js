// What a hotel or laundry owner can do: set up the shop, set prices, work on orders, see money.

import express from 'express';
import { CATEGORIES } from './views.js';
import { DAY, bad, clock, conflict, minutesOf, missing, num, oneOf, phone, startOfDay, str } from './util.js';

const TABS = {
  new: ['placed'],
  pickup: ['accepted', 'picked_up'],
  work: ['at_shop', 'awaiting_approval', 'processing'],
  ready: ['ready', 'out_for_delivery'],
  done: ['delivered', 'cancelled'],
};

export function shopRoutes(ctx) {
  const { db, auth, orders, views, files, money, now, notify, tz } = ctx;
  const r = express.Router();
  r.use(auth.need('customer'));

  const own = (req) => {
    const s = db.get("SELECT * FROM shops WHERE id = ? AND owner_id = ? AND status != 'closed'", Number(req.params.sid), req.user.id);
    if (!s) throw missing('Shop');
    return s;
  };

  r.get('/', (req, res) => res.json(db.all("SELECT * FROM shops WHERE owner_id = ? AND status != 'closed' ORDER BY id", req.user.id).map(views.ownShop)));

  function readShop(b, userId, old = {}) {
    const p = {};
    const put = (key, col, read) => { if (b[key] !== undefined) p[col] = read(b[key]); };
    put('kind', 'kind', (v) => oneOf(v, 'Type', ['hotel', 'laundry']));
    put('name', 'name', (v) => str(v, 'Shop name', { min: 2, max: 60 }));
    put('about', 'about', (v) => str(v, 'About', { max: 300 }));
    put('phone', 'phone', phone);
    put('address', 'address', (v) => str(v, 'Address', { min: 5, max: 200 }));
    put('lat', 'lat', (v) => num(v, 'Map pin', { min: -90, max: 90 }));
    put('lng', 'lng', (v) => num(v, 'Map pin', { min: -180, max: 180 }));
    put('photoId', 'photo', (v) => files.claim(v, userId));
    put('docId', 'doc_id', (v) => files.claim(v, userId));
    put('docLicence', 'doc_licence', (v) => files.claim(v, userId));
    put('openTime', 'open_time', (v) => clock(v, 'Opening time'));
    put('closeTime', 'close_time', (v) => clock(v, 'Closing time'));
    put('daysOff', 'days_off', (v) => {
      if (!Array.isArray(v) || v.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw bad('Weekly holidays are not valid.');
      if (new Set(v).size > 6) throw bad('The shop must be open at least one day a week.');
      return JSON.stringify([...new Set(v)]);
    });
    put('gstin', 'gstin', (v) => {
      const g = str(v, 'GST number', { max: 15 }).toUpperCase();
      if (g && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(g)) throw bad('That GST number does not look right. Leave it empty if you do not have one.');
      return g;
    });
    put('bankName', 'bank_name', (v) => str(v, 'Account holder', { min: 2, max: 80 }));
    put('bankAccount', 'bank_account', readAccount);
    put('bankIfsc', 'bank_ifsc', readIfsc);
    put('minOrder', 'min_order', (v) => num(v, 'Minimum order', { min: 0, max: 1000000, integer: true }));
    put('turnaroundHours', 'turnaround_hours', (v) => num(v, 'Ready in', { min: 2, max: 240, integer: true }));
    put('express', 'express', (v) => (v ? 1 : 0));
    put('expressHours', 'express_hours', (v) => num(v, 'Express ready in', { min: 1, max: 72, integer: true }));
    put('expressPct', 'express_pct', (v) => num(v, 'Express extra', { min: 0, max: 200, integer: true }));
    const open = p.open_time || old.open_time || '09:00';
    const close = p.close_time || old.close_time || '20:00';
    if (minutesOf(close) - minutesOf(open) < 120) throw bad('The shop must be open for at least two hours a day.');
    return p;
  }

  r.post('/', (req, res) => {
    const p = readShop(req.body, req.user.id);
    if (!p.kind || !p.name) throw bad('Type and shop name are required.');
    if (db.get("SELECT COUNT(*) n FROM shops WHERE owner_id = ? AND status != 'closed'", req.user.id).n >= 20) throw bad('Please contact support to add more outlets.');
    const id = db.insert('shops', { owner_id: req.user.id, phone: req.user.phone, ...p, created_at: now() });
    res.json(views.ownShop(orders.shopOf(id)));
  });
  r.patch('/:sid', (req, res) => {
    const s = own(req);
    const p = readShop(req.body, req.user.id, s);
    // Name, place and bank details of a live shop are checked again by the office.
    const sensitive = ['kind', 'name', 'address', 'lat', 'lng', 'gstin', 'bank_name', 'bank_account', 'bank_ifsc', 'doc_id', 'doc_licence'];
    if (s.status === 'approved' && sensitive.some((k) => k in p && p[k] !== s[k])) p.status = 'pending';
    db.update('shops', s.id, p);
    if (p.status) notify.touch('admin');
    res.json(views.ownShop(orders.shopOf(s.id)));
  });
  r.post('/:sid/submit', (req, res) => {
    const s = own(req);
    if (!['draft', 'rejected'].includes(s.status)) throw conflict('This shop has already been sent for approval.');
    const need = [['address', 'address'], ['lat', 'map pin'], ['phone', 'phone number'], ['bank_account', 'bank account'], ['bank_ifsc', 'IFSC code'], ['bank_name', 'account holder name'], ['doc_id', 'ID proof of the owner']];
    const gaps = need.filter(([k]) => !s[k]).map(([, label]) => label);
    if (!db.get('SELECT 1 FROM services WHERE shop_id = ? AND deleted = 0 AND active = 1', s.id)) gaps.push('at least one service with a price');
    if (gaps.length) throw bad(`Still missing: ${gaps.join(', ')}.`);
    db.update('shops', s.id, { status: 'pending', reject_reason: '' });
    notify.touch('admin');
    res.json(views.ownShop(orders.shopOf(s.id)));
  });
  r.post('/:sid/accepting', (req, res) => {
    const s = own(req);
    db.update('shops', s.id, { accepting: req.body.on ? 1 : 0 });
    res.json(views.ownShop(orders.shopOf(s.id)));
  });

  // --- services and prices -------------------------------------------------------------
  const services = (id) => db.all('SELECT * FROM services WHERE shop_id = ? AND deleted = 0 ORDER BY category, id', id).map(views.service);
  function readService(b, partial = false) {
    const p = {};
    const put = (key, read) => { if (b[key] !== undefined || !partial) p[key] = read(b[key]); };
    put('category', (v) => oneOf(v, 'Category', CATEGORIES.map((c) => c.id)));
    put('name', (v) => str(v, 'Item name', { min: 2, max: 60 }));
    put('note', (v) => str(v, 'Note', { max: 140 }));
    put('unit', (v) => oneOf(v, 'Unit', ['kg', 'piece']));
    put('price', (v) => num(v, 'Price', { min: 100, max: 5000000, integer: true }));
    if (b.active !== undefined) p.active = b.active ? 1 : 0;
    return p;
  }
  const ownService = (s, id) => db.get('SELECT * FROM services WHERE id = ? AND shop_id = ? AND deleted = 0', Number(id), s.id) || (() => { throw missing('Item'); })();
  r.get('/:sid/services', (req, res) => res.json(services(own(req).id)));
  r.post('/:sid/services', (req, res) => {
    const s = own(req);
    const list = Array.isArray(req.body) ? req.body : [req.body];
    if (list.length > 40) throw bad('Too many items at once.');
    db.tx(() => list.forEach((b) => db.insert('services', { shop_id: s.id, ...readService(b) })));
    res.json(services(s.id));
  });
  r.patch('/:sid/services/:id', (req, res) => {
    const s = own(req);
    db.update('services', ownService(s, req.params.id).id, readService(req.body, true));
    res.json(services(s.id));
  });
  r.delete('/:sid/services/:id', (req, res) => {
    const s = own(req);
    db.update('services', ownService(s, req.params.id).id, { deleted: 1 });
    res.json(services(s.id));
  });

  // --- orders -----------------------------------------------------------------------------
  r.get('/:sid/orders', (req, res) => {
    const s = own(req);
    const tab = oneOf(req.query.tab || 'new', 'Tab', Object.keys(TABS));
    const count = (t) => db.get(`SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND status IN (${TABS[t].map(() => '?').join(',')})`, s.id, ...TABS[t]).n;
    const rows = db.all(`SELECT * FROM orders WHERE shop_id = ? AND status IN (${TABS[tab].map(() => '?').join(',')}) ORDER BY ${tab === 'done' ? 'id DESC' : 'deliver_by'} LIMIT 100`, s.id, ...TABS[tab]);
    res.json({ counts: { new: count('new'), pickup: count('pickup'), work: count('work'), ready: count('ready') }, orders: rows.map((o) => views.forShop(o, false)) });
  });
  // One order, addressed by its own number so a notification can open it directly.
  const ownOrder = (req) => {
    const o = orders.get(Number(req.params.id));
    if (orders.shopOf(o.shop_id).owner_id !== req.user.id) throw missing('Order');
    return o;
  };
  const show = (res, id) => res.json(views.forShop(orders.get(id)));
  r.get('/order/:id', (req, res) => show(res, ownOrder(req).id));
  const act = (name, fn) => r.post(`/order/:id/${name}`, (req, res) => { const o = ownOrder(req); fn(o, req.body); show(res, o.id); });
  act('accept', (o) => orders.accept(o));
  act('reject', (o, b) => orders.reject(o, b.reason));
  act('weigh', (o, b) => orders.weigh(o, b));
  act('stage', (o, b) => orders.setStage(o, b.stage));
  act('ready', (o) => orders.markReady(o));

  // --- money and numbers ------------------------------------------------------------------
  r.get('/:sid/earnings', (req, res) => {
    const s = own(req);
    const since = startOfDay(now(), tz, -6);
    const days = Array.from({ length: 7 }, (_, i) => {
      const from = startOfDay(now(), tz, i - 6);
      const row = db.get("SELECT COUNT(*) n, COALESCE(SUM(shop_earning), 0) amount FROM orders WHERE shop_id = ? AND status = 'delivered' AND delivered_at >= ? AND delivered_at < ?", s.id, from, from + DAY);
      return { label: views.when(from).split(',')[0], short: new Date(from + DAY / 2).toLocaleDateString('en-IN', { weekday: 'short', timeZone: tz }), orders: row.n, amount: row.amount };
    });
    const all = db.get("SELECT COUNT(*) n, SUM(status = 'cancelled') cancelled FROM orders WHERE shop_id = ? AND created_at >= ?", s.id, startOfDay(now(), tz, -29));
    res.json({
      balance: money.shopBalance(s.id), days, week: days.reduce((t, d) => t + d.amount, 0),
      month: { orders: all.n, cancelled: all.cancelled || 0 },
      top: db.all("SELECT i.name, SUM(i.price * i.qty) amount, SUM(i.qty) qty, i.unit FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.shop_id = ? AND o.status = 'delivered' AND o.unwashed = 0 AND o.delivered_at >= ? GROUP BY i.name, i.unit ORDER BY amount DESC LIMIT 5", s.id, Math.min(since, startOfDay(now(), tz, -29))),
      ledger: db.all('SELECT id, kind, amount, note, at FROM shop_ledger WHERE shop_id = ? ORDER BY id DESC LIMIT 60', s.id).map((e) => ({ ...e, when: views.when(e.at) })),
      payouts: db.all("SELECT id, amount, status, utr, created_at FROM payouts WHERE kind = 'shop' AND ref_id = ? ORDER BY id DESC LIMIT 20", s.id).map((p) => ({ ...p, when: views.when(p.created_at) })),
    });
  });

  r.get('/:sid/reviews', (req, res) => {
    const s = own(req);
    res.json({
      rating: views.rating(s), count: s.rating_count,
      reviews: db.all('SELECT r.id, r.shop_stars stars, r.comment, r.reply, r.at, u.name, o.code FROM reviews r JOIN users u ON u.id = r.user_id JOIN orders o ON o.id = r.order_id WHERE r.shop_id = ? ORDER BY r.id DESC LIMIT 100', s.id).map((x) => ({ ...x, name: x.name.split(' ')[0], when: views.when(x.at) })),
      complaints: db.all("SELECT t.id, t.topic, t.status, o.id orderId, o.code, t.created_at, (SELECT text FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.id LIMIT 1) text FROM tickets t JOIN orders o ON o.id = t.order_id WHERE o.shop_id = ? AND t.user_id = o.user_id ORDER BY t.id DESC LIMIT 50", s.id).map((t) => ({ ...t, when: views.when(t.created_at) })),
    });
  });
  r.post('/:sid/reviews/:id/reply', (req, res) => {
    const s = own(req);
    const review = db.get('SELECT * FROM reviews WHERE id = ? AND shop_id = ?', Number(req.params.id), s.id);
    if (!review) throw missing('Review');
    db.update('reviews', review.id, { reply: str(req.body.text, 'Reply', { min: 1, max: 500 }) });
    res.json({ ok: true });
  });

  // --- the shop's own offers ----------------------------------------------------------------
  const coupons = (id) => db.all('SELECT * FROM coupons WHERE shop_id = ? ORDER BY id DESC', id).map((c) => ({ ...views.coupon(c), used: db.get("SELECT COUNT(*) n FROM orders WHERE coupon_id = ? AND status != 'cancelled'", c.id).n }));
  r.get('/:sid/coupons', (req, res) => res.json(coupons(own(req).id)));
  r.post('/:sid/coupons', (req, res) => {
    const s = own(req);
    ctx.saveCoupon({ ...req.body, kind: oneOf(req.body.kind, 'Type', ['pct', 'flat']) }, s.id);
    res.json(coupons(s.id));
  });
  r.post('/:sid/coupons/:id/active', (req, res) => {
    const s = own(req);
    db.run('UPDATE coupons SET active = ? WHERE id = ? AND shop_id = ?', req.body.on ? 1 : 0, Number(req.params.id), s.id);
    res.json(coupons(s.id));
  });

  return r;
}

const readAccount = (v) => {
  const a = str(v, 'Bank account', { max: 18 }).replace(/\s/g, '');
  if (!/^\d{9,18}$/.test(a)) throw bad('The bank account number should have 9 to 18 digits.');
  return a;
};
const readIfsc = (v) => {
  const c = str(v, 'IFSC code', { max: 11 }).toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(c)) throw bad('The IFSC code should look like HDFC0001234.');
  return c;
};
export const bank = { readAccount, readIfsc };
