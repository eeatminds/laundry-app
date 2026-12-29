// The office: approvals, live orders, offers, support, payouts, settings.

import express from 'express';
import { DEFAULT_SETTINGS } from './db.js';
import { ACTIVE } from './orders.js';
import { ON_TRIP } from './dispatch.js';
import { DAY, bad, clock, conflict, missing, num, oneOf, rupees, startOfDay, str } from './util.js';

const marks = (list) => list.map(() => '?').join(',');

export function adminRoutes(ctx) {
  const { db, auth, orders, dispatch, views, files, money, now, notify, tz } = ctx;
  const r = express.Router();
  r.use(auth.need('admin'));
  const one = (table, id, what) => db.get(`SELECT * FROM ${table} WHERE id = ?`, Number(id)) || (() => { throw missing(what); })();
  const page = (req) => [100, Math.max(0, Number(req.query.page) || 0) * 100];

  r.get('/overview', (req, res) => {
    const today = startOfDay(now(), tz);
    const day = (from) => db.get(
      `SELECT COUNT(*) placed, SUM(status = 'delivered') delivered, SUM(status = 'cancelled') cancelled FROM orders WHERE created_at >= ? AND created_at < ?`, from, from + DAY);
    const money30 = db.get(
      `SELECT COALESCE(SUM(total), 0) sales, COALESCE(SUM(commission + delivery_fee + platform_fee + rounding - (discount - shop_discount)), 0) ours, COUNT(*) n
       FROM orders WHERE status = 'delivered' AND delivered_at >= ?`, startOfDay(now(), tz, -29));
    const paidDrivers = db.get("SELECT COALESCE(SUM(amount), 0) n FROM driver_ledger WHERE kind IN ('trip','bonus') AND at >= ?", startOfDay(now(), tz, -29)).n;
    const ads = -db.get("SELECT COALESCE(SUM(amount), 0) n FROM shop_ledger WHERE kind = 'ad' AND at >= ?", startOfDay(now(), tz, -29)).n;
    res.json({
      today: { ...day(today), sales: db.get("SELECT COALESCE(SUM(total), 0) n FROM orders WHERE status = 'delivered' AND delivered_at >= ?", today).n },
      month: { ...money30, ads, driverPay: paidDrivers, margin: money30.ours + ads - paidDrivers },
      days: Array.from({ length: 14 }, (_, i) => {
        const from = startOfDay(now(), tz, i - 13);
        return { label: views.when(from).split(',')[0], ...day(from) };
      }),
      active: db.get(`SELECT COUNT(*) n FROM orders WHERE status IN (${marks(ACTIVE)})`, ...ACTIVE).n,
      driversOnline: db.get('SELECT COUNT(*) n FROM drivers WHERE online = 1').n,
      pendingDrivers: db.get("SELECT COUNT(*) n FROM drivers WHERE status = 'pending'").n,
      pendingShops: db.get("SELECT COUNT(*) n FROM shops WHERE status = 'pending'").n,
      openTickets: db.get("SELECT COUNT(*) n FROM tickets WHERE status = 'open'").n,
      urgent: db.get("SELECT COUNT(*) n FROM tickets WHERE status = 'open' AND urgent = 1").n,
      pendingPayouts: db.get("SELECT COUNT(*) n FROM payouts WHERE status = 'pending'").n,
      stuck: db.all("SELECT t.id tripId, t.leg, o.id orderId, o.code, t.dispatch_at FROM trips t JOIN orders o ON o.id = t.order_id WHERE t.status = 'searching' AND t.alerted = 1").map((t) => ({ ...t, waiting: Math.round((now() - t.dispatch_at) / 60000) })),
    });
  });

  // --- drivers and shops -------------------------------------------------------------
  const setStatus = (table, req, notifyApp, ownerCol, what) => {
    const row = one(table, req.params.id, what);
    const status = oneOf(req.body.status, 'Status', ['approved', 'rejected', 'suspended']);
    const reason = status === 'approved' ? '' : str(req.body.reason, 'Reason', { min: 3, max: 300 });
    if (row.status === 'draft' || row.status === 'closed') throw conflict('This application is not complete yet.');
    if (table === 'drivers' && status !== 'approved' && db.get(`SELECT 1 FROM trips WHERE driver_id = ? AND status IN ${ON_TRIP}`, row.id)) throw conflict('This driver is on a trip. Move the trip to another driver first.');
    db.update(table, row.id, { status, reject_reason: reason, ...(table === 'drivers' && status !== 'approved' ? { online: 0 } : {}) });
    const text = {
      approved: { title: 'You are approved', body: table === 'drivers' ? 'Go online to get your first trip.' : `${row.name} is live. Customers can book now.` },
      rejected: { title: 'Please correct your details', body: reason },
      suspended: { title: 'Account on hold', body: reason },
    }[status];
    notify.send(notifyApp, row[ownerCol], { ...text, link: table === 'drivers' ? '/' : '/partner' });
  };
  r.get('/drivers', (req, res) => {
    const status = req.query.status || '';
    res.json(db.all(`SELECT * FROM drivers WHERE status NOT IN ('draft','closed') ${status ? 'AND status = ?' : ''} ORDER BY status = 'pending' DESC, id DESC LIMIT ? OFFSET ?`, ...(status ? [status] : []), ...page(req)).map((d) => ({
      ...views.driver(d), ...money.driverBalance(d.id), trips: db.get("SELECT COUNT(*) n FROM trips WHERE driver_id = ? AND status = 'completed'", d.id).n,
      busy: Boolean(db.get(`SELECT 1 FROM trips WHERE driver_id = ? AND status IN ${ON_TRIP}`, d.id)),
    })));
  });
  r.post('/drivers/:id/status', (req, res) => { setStatus('drivers', req, 'driver', 'user_id', 'Driver'); res.json({ ok: true }); });
  r.post('/drivers/:id/cash', (req, res) => {
    const d = one('drivers', req.params.id, 'Driver');
    const amount = num(req.body.amount, 'Amount', { min: 1, max: Math.max(1, dispatch.cashInHand(d.id)), integer: true });
    db.insert('driver_ledger', { driver_id: d.id, kind: 'deposit', cash: -amount, note: 'Cash handed in at the office', at: now() });
    notify.send('driver', d.user_id, { title: 'Cash received', body: `The office received ${rupees(amount)} from you.`, link: '/earnings' });
    res.json({ ok: true });
  });
  r.get('/shops', (req, res) => {
    const status = req.query.status || '';
    res.json(db.all(`SELECT * FROM shops WHERE status NOT IN ('draft','closed') ${status ? 'AND status = ?' : ''} ORDER BY status = 'pending' DESC, id DESC LIMIT ? OFFSET ?`, ...(status ? [status] : []), ...page(req)).map((s) => ({
      ...views.ownShop(s), balance: money.shopBalance(s.id), owner: db.get('SELECT name, phone FROM users WHERE id = ?', s.owner_id),
      orders: db.get("SELECT COUNT(*) n FROM orders WHERE shop_id = ? AND status = 'delivered'", s.id).n,
      services: db.all('SELECT * FROM services WHERE shop_id = ? AND deleted = 0', s.id).map(views.service),
    })));
  });
  r.post('/shops/:id/status', (req, res) => { setStatus('shops', req, 'customer', 'owner_id', 'Shop'); res.json({ ok: true }); });

  // --- orders -------------------------------------------------------------------------
  r.get('/orders', (req, res) => {
    const where = [];
    const args = [];
    if (req.query.view === 'active') { where.push(`o.status IN (${marks(ACTIVE)})`); args.push(...ACTIVE); }
    if (req.query.view === 'done') where.push("o.status IN ('delivered','cancelled')");
    if (req.query.q) {
      where.push('(o.code LIKE ? OR u.phone LIKE ? OR u.name LIKE ? OR s.name LIKE ?)');
      args.push(...Array(4).fill(`%${str(req.query.q, 'Search', { max: 60 })}%`));
    }
    const rows = db.all(`SELECT o.*, u.name uname, u.phone uphone FROM orders o JOIN users u ON u.id = o.user_id JOIN shops s ON s.id = o.shop_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.id DESC LIMIT ? OFFSET ?`, ...args, ...page(req));
    res.json(rows.map((o) => ({ ...views.order(o, { full: false }), customer: { name: o.uname, phone: o.uphone } })));
  });
  const orderView = (id) => {
    const o = orders.get(Number(id));
    const u = db.get('SELECT id, name, phone FROM users WHERE id = ?', o.user_id);
    return {
      ...views.order(o), customer: u, address: JSON.parse(o.address), commission: o.commission, shopEarning: o.shop_earning, partnerShare: orders.workShare(o),
      trips: db.all('SELECT * FROM trips WHERE order_id = ? ORDER BY id', o.id).map((t) => ({ id: t.id, leg: t.leg, status: t.status, fare: t.fare, bonus: t.bonus, photo: files.url(t.photo), driverId: t.driver_id, driver: t.driver_id ? db.get('SELECT u.name, u.phone FROM drivers d JOIN users u ON u.id = d.user_id WHERE d.id = ?', t.driver_id) : null })),
      // The office can read out a code when a phone is dead.
      codes: { pickup: o.pickup_code, shopIn: o.shop_in_code, shopOut: o.shop_out_code, delivery: o.delivery_code },
    };
  };
  r.get('/orders/:id', (req, res) => res.json(orderView(req.params.id)));
  r.post('/orders/:id/cancel', (req, res) => {
    orders.cancel(orders.get(Number(req.params.id)), 'office', str(req.body.reason, 'Reason', { min: 3, max: 200 }));
    res.json(orderView(req.params.id));
  });
  r.post('/trips/:id/assign', (req, res) => {
    dispatch.assignByHand(req.params.id, req.body.driverId);
    res.json({ ok: true });
  });
  r.post('/orders/:id/refund', (req, res) => {
    const o = orders.get(Number(req.params.id));
    const amount = num(req.body.amount, 'Amount', { min: 100, integer: true });
    if (!o.paid) throw conflict('This order has not been paid.');
    if (o.refunded + amount > o.total) throw bad(`At most ${rupees(o.total - o.refunded)} can still be refunded.`);
    const fromShop = Boolean(req.body.chargeShop);
    db.tx(() => {
      db.update('orders', o.id, { refunded: o.refunded + amount });
      money.wallet.add(o.user_id, amount, `Refund for order ${o.code}`, o.id);
      if (fromShop) db.insert('shop_ledger', { shop_id: o.shop_id, kind: 'refund', amount: -amount, order_id: o.id, note: `Refund to customer, order ${o.code}`, at: now() });
      orders.log(o.id, 'refund', 'office', rupees(amount));
      orders.toCustomer(o, 'Refund added', `${rupees(amount)} for order ${o.code} is in your wallet.`);
      if (fromShop) orders.toShop(o, 'Refund charged', `${rupees(amount)} for order ${o.code} was taken from your earnings.`);
    });
    res.json(orderView(o.id));
  });

  // --- customers ------------------------------------------------------------------------
  r.get('/customers', (req, res) => {
    const q = `%${str(req.query.q, 'Search', { max: 60 })}%`;
    res.json(db.all(
      `SELECT u.id, u.name, u.phone, u.wallet, u.member_until, u.blocked, u.created_at,
         (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) orders,
         (SELECT COALESCE(SUM(total), 0) FROM orders o WHERE o.user_id = u.id AND o.status = 'delivered') spent
       FROM users u WHERE u.deleted = 0 AND (u.name LIKE ? OR u.phone LIKE ?) ORDER BY u.id DESC LIMIT ? OFFSET ?`, q, q, ...page(req),
    ).map((u) => ({ ...u, blocked: Boolean(u.blocked), member: u.member_until > now(), joined: views.when(u.created_at) })));
  });
  r.post('/customers/:id/block', (req, res) => {
    const u = one('users', req.params.id, 'Customer');
    db.update('users', u.id, { blocked: req.body.on ? 1 : 0 });
    if (req.body.on) db.run('DELETE FROM sessions WHERE user_id = ?', u.id);
    res.json({ ok: true });
  });

  // --- offers -----------------------------------------------------------------------------
  const coupons = () => db.all('SELECT * FROM coupons ORDER BY id DESC').map((c) => ({ ...views.coupon(c), shopName: c.shop_id ? orders.shopOf(c.shop_id).name : '', used: db.get("SELECT COUNT(*) n FROM orders WHERE coupon_id = ? AND status != 'cancelled'", c.id).n }));
  r.get('/coupons', (req, res) => res.json(coupons()));
  r.post('/coupons', (req, res) => { ctx.saveCoupon(req.body, null); res.json(coupons()); });
  r.post('/coupons/:id/active', (req, res) => { db.update('coupons', one('coupons', req.params.id, 'Coupon').id, { active: req.body.on ? 1 : 0 }); res.json(coupons()); });

  // --- support ------------------------------------------------------------------------------
  const ticket = (t) => {
    const u = db.get('SELECT name, phone FROM users WHERE id = ?', t.user_id);
    return { id: t.id, topic: t.topic, status: t.status, urgent: Boolean(t.urgent), role: t.role, orderId: t.order_id, orderCode: t.order_id ? orders.get(t.order_id).code : '', user: u, when: views.when(t.created_at) };
  };
  r.get('/tickets', (req, res) => {
    const status = oneOf(req.query.status || 'open', 'Status', ['open', 'answered', 'closed']);
    res.json(db.all('SELECT * FROM tickets WHERE status = ? ORDER BY urgent DESC, id DESC LIMIT ? OFFSET ?', status, ...page(req)).map(ticket));
  });
  r.get('/tickets/:id', (req, res) => {
    const t = one('tickets', req.params.id, 'Request');
    res.json({ ...ticket(t), messages: db.all('SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id', t.id).map((m) => ({ id: m.id, sender: m.sender, text: m.text, photo: files.url(m.photo), when: views.when(m.at) })) });
  });
  r.post('/tickets/:id/reply', (req, res) => {
    const t = one('tickets', req.params.id, 'Request');
    const text = str(req.body.text, 'Reply', { max: 1000 });
    if (!text && !req.body.close) throw bad('Write a reply.');
    db.tx(() => {
      if (text) db.insert('ticket_messages', { ticket_id: t.id, sender: 'office', text, at: now() });
      db.update('tickets', t.id, { status: req.body.close ? 'closed' : 'answered' });
      notify.send(t.role, t.user_id, { title: req.body.close ? 'Your request is closed' : 'Support replied', body: text || t.topic, link: `/help/${t.id}` });
    });
    res.json({ ok: true });
  });

  // --- payouts ---------------------------------------------------------------------------------
  const payee = (p) => (p.kind === 'shop'
    ? db.get('SELECT s.name, s.bank_name bankName, s.bank_account bankAccount, s.bank_ifsc bankIfsc FROM shops s WHERE s.id = ?', p.ref_id)
    : db.get('SELECT u.name, d.bank_name bankName, d.bank_account bankAccount, d.bank_ifsc bankIfsc FROM drivers d JOIN users u ON u.id = d.user_id WHERE d.id = ?', p.ref_id));
  const payouts = (status) => db.all(`SELECT * FROM payouts ${status ? 'WHERE status = ?' : ''} ORDER BY status = 'pending' DESC, id DESC LIMIT 500`, ...(status ? [status] : [])).map((p) => ({ id: p.id, kind: p.kind, amount: p.amount, cashKept: p.cash_kept, status: p.status, utr: p.utr, when: views.when(p.created_at), ...payee(p) }));
  r.get('/payouts', (req, res) => res.json(payouts()));
  r.post('/payouts/run', (req, res) => res.json({ created: money.runPayouts() }));
  r.post('/payouts/:id/finish', (req, res) => {
    const ok = Boolean(req.body.ok);
    money.finishPayout(Number(req.params.id), ok, ok ? str(req.body.utr, 'Bank reference (UTR)', { min: 4, max: 40 }) : '');
    res.json(payouts());
  });
  r.get('/payouts.csv', (req, res) => {
    // A leading quote stops a spreadsheet from running a name that starts with = + - or @.
    const cell = (v) => `"${String(v ?? '').replace(/^([=+\-@\t])/, "'$1").replaceAll('"', '""')}"`;
    const rows = payouts('pending').map((p) => [p.id, p.kind, p.name, p.bankName, p.bankAccount, p.bankIfsc, (p.amount / 100).toFixed(2)].map(cell).join(','));
    res.type('text/csv').attachment('payouts.csv').send(['Payout,Type,Name,Account holder,Account number,IFSC,Amount', ...rows].join('\r\n'));
  });

  // --- settings ----------------------------------------------------------------------------------
  const RULES = {
    supportPhone: (v) => str(v, 'Support phone', { max: 20 }), radiusKm: [1, 100], commissionPct: [0, 60], gstPct: [0, 40], platformFee: [0, 10000],
    deliveryBase: [0, 100000], deliveryBaseKm: [0, 50], deliveryPerKm: [0, 20000], billTolerancePct: [0, 100], acceptMinutes: [2, 240],
    dispatchLeadMinutes: [0, 180], offerSeconds: [15, 300], driverRadiusKm: [1, 100], maxTripsPerDriver: [1, 5], driverBase: [0, 100000], driverPerKm: [0, 20000],
    peakFrom: (v) => clock(v, 'Peak start'), peakTo: (v) => clock(v, 'Peak end'), peakBonus: [0, 100000], driverCashLimit: [0, 10000000],
    driverReferralBonus: [0, 1000000], driverReferralTrips: [1, 1000], referralReward: [0, 100000], memberPrice: [100, 1000000], memberDays: [1, 400], memberMinOrder: [0, 1000000],
    adPricePerDay: [0, 1000000],
    dailyTargets: (v) => {
      if (!Array.isArray(v) || v.length > 6) throw bad('Daily targets are not valid.');
      return v.map((t) => ({ trips: num(t.trips, 'Trips', { min: 1, max: 100, integer: true }), bonus: num(t.bonus, 'Bonus', { min: 0, max: 1000000, integer: true }) })).sort((a, b) => a.trips - b.trips);
    },
  };
  const WHOLE = new Set(Object.keys(DEFAULT_SETTINGS).filter((k) => !['radiusKm', 'driverRadiusKm', 'deliveryBaseKm', 'gstPct', 'commissionPct', 'billTolerancePct'].includes(k)));
  r.get('/settings', (req, res) => res.json(db.settings()));
  r.put('/settings', (req, res) => {
    const patch = {};
    for (const [k, v] of Object.entries(req.body)) {
      const rule = RULES[k];
      if (!rule) throw bad(`Unknown setting: ${k}`);
      patch[k] = typeof rule === 'function' ? rule(v) : num(v, k, { min: rule[0], max: rule[1], integer: WHOLE.has(k) });
    }
    db.saveSettings(patch);
    res.json(db.settings());
  });

  return r;
}
