// Login, profile, files, notifications, chat and support: used by both apps.

import express from 'express';
import { CATEGORIES } from './views.js';
import { bad, conflict, denied, missing, num, oneOf, str } from './util.js';
import { ACTIVE } from './orders.js';

export function commonRoutes(ctx) {
  const { db, auth, config, files, notify, now, orders, views, money } = ctx;
  const r = express.Router();
  const ip = (req) => req.ip || 'unknown';
  const any = auth.need('any');

  r.get('/config', (req, res) => {
    const s = db.settings();
    res.json({
      demo: config.demo, categories: CATEGORIES, supportPhone: s.supportPhone, onlinePay: Boolean(money.provider()),
      member: { price: s.memberPrice, days: s.memberDays, minOrder: s.memberMinOrder }, referralReward: s.referralReward,
      driverReferral: { bonus: s.driverReferralBonus, trips: s.driverReferralTrips }, commissionPct: s.commissionPct, radiusKm: s.radiusKm, adPricePerDay: s.adPricePerDay,
      demoPoint: config.demo ? { lat: 12.9719, lng: 77.6412 } : null,
    });
  });

  r.post('/auth/otp', async (req, res) => res.json(await auth.sendCode(req.body?.phone, ip(req))));
  r.post('/auth/verify', (req, res) => res.json(auth.verify(req.body || {}, ip(req))));
  r.post('/auth/admin', (req, res) => res.json({ token: auth.adminLogin(req.body?.password, ip(req)) }));
  r.post('/logout', any, (req, res) => {
    if (req.body?.pushToken) db.run('DELETE FROM push_tokens WHERE token = ? AND user_id = ?', String(req.body.pushToken), req.user.id);
    auth.logout(req);
    res.json({ ok: true });
  });

  r.get('/me', any, (req, res) => {
    const unread = db.get('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND app = ? AND read = 0', req.user.id, req.app_).n;
    res.json({ ...views.me(req.user), unread });
  });
  r.patch('/me', any, (req, res) => {
    const u = req.user;
    const patch = {};
    if (req.body.name !== undefined) patch.name = str(req.body.name, 'Name', { min: 2, max: 60 });
    if (req.body.email !== undefined) {
      patch.email = str(req.body.email, 'Email', { max: 120 });
      if (patch.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.email)) throw bad('That email address does not look right.');
    }
    if (req.body.referral) {
      // Only new people can use a friend's code.
      if (u.referred_by) throw bad('You have already used a referral code.');
      const friend = db.get('SELECT id FROM users WHERE referral_code = ? AND deleted = 0', str(req.body.referral, 'Referral code', { max: 12 }).toUpperCase());
      if (!friend || friend.id === u.id) throw bad('That referral code is not right.');
      if (db.get('SELECT 1 FROM orders WHERE user_id = ?', u.id)) throw bad('Referral codes work only before your first order.');
      patch.referred_by = friend.id;
    }
    db.update('users', u.id, patch);
    res.json(views.me(db.get('SELECT * FROM users WHERE id = ?', u.id)));
  });

  /** Both app stores require a way to delete the account from inside the app. */
  r.delete('/me', any, (req, res) => {
    const u = req.user;
    const marks = ACTIVE.map(() => '?').join(',');
    if (db.get(`SELECT 1 FROM orders WHERE user_id = ? AND status IN (${marks})`, u.id, ...ACTIVE)) throw conflict('Finish or cancel your running orders first.');
    if (db.get(`SELECT 1 FROM orders o JOIN shops s ON s.id IN (o.shop_id, o.work_shop_id) WHERE s.owner_id = ? AND o.status IN (${marks})`, u.id, ...ACTIVE)) throw conflict('Your shop still has running orders.');
    const d = db.get('SELECT * FROM drivers WHERE user_id = ?', u.id);
    if (d) {
      if (db.get("SELECT 1 FROM trips WHERE driver_id = ? AND status IN ('offered','assigned','arrived','collected')", d.id)) throw conflict('Finish your running trip first.');
      const b = money.driverBalance(d.id);
      if (b.owed || b.cash) throw conflict('Settle your earnings and cash in hand first. Contact support for help.');
    }
    for (const s of db.all('SELECT id FROM shops WHERE owner_id = ?', u.id)) if (money.shopBalance(s.id)) throw conflict('Your shop still has money to be paid out. Contact support for help.');
    if (u.wallet && !req.body?.giveUpWallet) throw conflict('You still have money in your wallet.', 'wallet');
    db.tx(() => {
      db.run("UPDATE shops SET status = 'closed', photo = NULL, phone = '', bank_name = '', bank_account = '', bank_ifsc = '', doc_id = NULL, doc_licence = NULL WHERE owner_id = ?", u.id);
      db.run("UPDATE partnerships SET status = 'ended' WHERE hotel_id IN (SELECT id FROM shops WHERE owner_id = ?1) OR laundry_id IN (SELECT id FROM shops WHERE owner_id = ?1)", u.id);
      if (d) {
        db.update('drivers', d.id, {
          status: 'closed', online: 0, licence_no: '', pan: '', aadhaar_last4: '', bank_name: '', bank_account: '', bank_ifsc: '', emergency_name: '', emergency_phone: '',
          photo: null, doc_aadhaar: null, doc_pan: null, doc_licence: null, doc_rc: null, lat: null, lng: null,
        });
      }
      files.removeAllOf(u.id);
      for (const t of ['addresses', 'favourites', 'push_tokens', 'notifications', 'sessions', 'schedules']) db.run(`DELETE FROM ${t} WHERE user_id = ?`, u.id);
      db.run("UPDATE orders SET address = json_set(address, '$.house', '', '$.landmark', '') WHERE user_id = ?", u.id);
      db.update('users', u.id, { phone: null, name: 'Deleted user', email: '', wallet: 0, deleted: 1 });
    });
    res.json({ ok: true });
  });

  r.post('/push-token', any, (req, res) => {
    const t = str(req.body.token, 'Token', { min: 10, max: 200 });
    if (!/^Expo(nent)?PushToken\[/.test(t)) throw bad('Not a push token.');
    db.run('INSERT INTO push_tokens (token, user_id, app, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(token) DO UPDATE SET user_id = excluded.user_id, app = excluded.app', t, req.user.id, req.app_, now());
    res.json({ ok: true });
  });

  r.post('/files', any, (req, res) => {
    const id = files.save(req.user.id, req.body);
    res.json({ id, url: files.url(id) });
  });

  r.get('/notifications', any, (req, res) => {
    res.json(db.all('SELECT id, title, body, link, read, at FROM notifications WHERE user_id = ? AND app = ? ORDER BY id DESC LIMIT 60', req.user.id, req.app_).map((n) => ({ ...n, when: views.when(n.at) })));
  });
  r.post('/notifications/read', any, (req, res) => {
    db.run('UPDATE notifications SET read = 1 WHERE user_id = ? AND app = ?', req.user.id, req.app_);
    res.json({ ok: true });
  });

  // --- chat on an order: customer <-> driver, customer <-> shop, shop <-> driver ------
  function chatSide(req) {
    const channel = oneOf(req.params.channel, 'Chat', ['driver', 'shop', 'shopdriver']);
    const o = orders.get(Number(req.params.id));
    // The driver talks to whoever has the clothes; the customer talks to the shop they booked.
    const shop = channel === 'shopdriver' ? orders.workShopOf(o) : orders.shopOf(o.shop_id);
    const trip = orders.liveTrip(o.id);
    const driverUser = trip?.driver_id && trip.status !== 'offered' ? db.get('SELECT user_id FROM drivers WHERE id = ?', trip.driver_id).user_id : null;
    let me = null;
    if (req.app_ === 'driver') {
      if (driverUser === req.user.id && channel !== 'shop') me = 'driver';
    } else if (o.user_id === req.user.id && channel !== 'shopdriver') me = 'customer';
    else if (shop.owner_id === req.user.id && channel !== 'driver') me = 'shop';
    if (!me) throw denied('This chat is closed.');
    const other = { driver: { customer: 'driver', driver: 'customer' }, shop: { customer: 'shop', shop: 'customer' }, shopdriver: { shop: 'driver', driver: 'shop' } }[channel][me];
    const target = other === 'driver' ? ['driver', driverUser] : other === 'shop' ? ['customer', shop.owner_id] : ['customer', o.user_id];
    return { o, channel, me, other, target, shop, open: ACTIVE.includes(o.status) && Boolean(target[1]) };
  }
  // A new driver must not read what was said to the one before.
  const since = (c) => (c.channel === 'shop' ? 0 : orders.liveTrip(c.o.id)?.assigned_at || now());
  r.get('/orders/:id/chat/:channel', any, (req, res) => {
    const c = chatSide(req);
    const names = { customer: 'Customer', shop: c.shop.name, driver: 'Driver' };
    res.json({
      me: c.me, with: names[c.other], code: c.o.code, open: c.open,
      messages: db.all('SELECT id, sender, text, at FROM chats WHERE order_id = ? AND channel = ? AND at >= ? ORDER BY id', c.o.id, c.channel, since(c)).map((m) => ({ ...m, when: views.when(m.at) })),
    });
  });
  r.post('/orders/:id/chat/:channel', any, (req, res) => {
    const c = chatSide(req);
    if (!c.open) throw conflict('This chat is closed.');
    const text = str(req.body.text, 'Message', { min: 1, max: 500 });
    db.insert('chats', { order_id: c.o.id, channel: c.channel, sender: c.me, text, at: now() });
    const [app, userId] = c.target;
    const names = { customer: 'Customer', shop: c.shop.name, driver: 'Driver' };
    notify.send(app, userId, { title: `${names[c.me]} · ${c.o.code}`, body: text, link: `/chat/${c.o.id}/${c.channel}` });
    notify.touch(req.app_, req.user.id);
    res.json({ ok: true });
  });

  // --- support -----------------------------------------------------------------------
  const ticketView = (t) => ({ id: t.id, topic: t.topic, status: t.status, urgent: Boolean(t.urgent), orderId: t.order_id, when: views.when(t.created_at) });
  const myTicket = (req) => {
    const t = db.get('SELECT * FROM tickets WHERE id = ? AND user_id = ? AND role = ?', Number(req.params.id), req.user.id, req.app_);
    if (!t) throw missing('Request');
    return t;
  };
  r.get('/tickets', any, (req, res) => res.json(db.all('SELECT * FROM tickets WHERE user_id = ? AND role = ? ORDER BY id DESC', req.user.id, req.app_).map(ticketView)));
  r.post('/tickets', any, (req, res) => {
    const topic = str(req.body.topic, 'Topic', { min: 3, max: 80 });
    const text = str(req.body.text, 'Details', { min: 3, max: 1000 });
    let orderId = null;
    if (req.body.orderId) {
      const o = orders.get(num(req.body.orderId, 'Order', { integer: true }));
      const mine = req.app_ === 'driver'
        ? db.get('SELECT 1 FROM trips t JOIN drivers d ON d.id = t.driver_id WHERE t.order_id = ? AND d.user_id = ?', o.id, req.user.id)
        : [o.user_id, orders.shopOf(o.shop_id).owner_id, orders.workShopOf(o).owner_id].includes(req.user.id);
      if (!mine) throw denied();
      orderId = o.id;
    }
    const id = db.tx(() => {
      const t = db.insert('tickets', { user_id: req.user.id, role: req.app_, order_id: orderId, topic, status: 'open', created_at: now() });
      db.insert('ticket_messages', { ticket_id: t, sender: 'user', text, photo: files.claim(req.body.photo, req.user.id), at: now() });
      return t;
    });
    notify.touch('admin');
    res.json({ id });
  });
  r.get('/tickets/:id', any, (req, res) => {
    const t = myTicket(req);
    res.json({ ...ticketView(t), messages: db.all('SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id', t.id).map((m) => ({ id: m.id, sender: m.sender, text: m.text, photo: files.url(m.photo), when: views.when(m.at) })) });
  });
  r.post('/tickets/:id/messages', any, (req, res) => {
    const t = myTicket(req);
    db.insert('ticket_messages', { ticket_id: t.id, sender: 'user', text: str(req.body.text, 'Message', { min: 1, max: 1000 }), photo: files.claim(req.body.photo, req.user.id), at: now() });
    db.update('tickets', t.id, { status: 'open' });
    notify.touch('admin');
    notify.touch(req.app_, req.user.id);
    res.json({ ok: true });
  });

  return r;
}
