// What a customer can do: find shops, book, follow, pay, rate.

import express from 'express';
import { ACTIVE } from './orders.js';
import { whenLabel } from './slots.js';
import { HOUR, MIN, bad, conflict, missing, num, oneOf, rupees, str } from './util.js';
import { CATEGORIES } from './views.js';

export function customerRoutes(ctx) {
  const { db, auth, orders, views, money, now, notify, tz } = ctx;
  const r = express.Router();
  r.use(auth.need('customer'));

  const mine = (req) => {
    const o = orders.get(Number(req.params.id));
    if (o.user_id !== req.user.id) throw missing('Order');
    return o;
  };
  const show = (res, id) => res.json(views.forCustomer(orders.get(id)));

  // --- addresses ----------------------------------------------------------
  const list = (userId) => db.all('SELECT id, label, house, area, landmark, lat, lng, is_default isDefault FROM addresses WHERE user_id = ? AND deleted = 0 ORDER BY is_default DESC, id DESC', userId).map((a) => ({ ...a, isDefault: Boolean(a.isDefault) }));
  const readAddress = (b) => ({
    label: str(b.label, 'Label', { min: 1, max: 30 }), house: str(b.house, 'Flat or house number', { min: 1, max: 120 }),
    area: str(b.area, 'Area or street', { min: 2, max: 160 }), landmark: str(b.landmark, 'Landmark', { max: 120 }),
    lat: num(b.lat, 'Map pin', { min: -90, max: 90 }), lng: num(b.lng, 'Map pin', { min: -180, max: 180 }),
  });
  const ownAddress = (req) => db.get('SELECT * FROM addresses WHERE id = ? AND user_id = ? AND deleted = 0', Number(req.params.id), req.user.id) || (() => { throw missing('Address'); })();
  const makeDefault = (userId, id) => db.run('UPDATE addresses SET is_default = (id = ?) WHERE user_id = ?', id, userId);

  r.get('/addresses', (req, res) => res.json(list(req.user.id)));
  r.post('/addresses', (req, res) => {
    db.tx(() => makeDefault(req.user.id, db.insert('addresses', { user_id: req.user.id, ...readAddress(req.body) })));
    res.json(list(req.user.id));
  });
  r.patch('/addresses/:id', (req, res) => {
    const a = ownAddress(req);
    db.tx(() => {
      if (req.body.house !== undefined) db.update('addresses', a.id, readAddress(req.body));
      if (req.body.isDefault) makeDefault(req.user.id, a.id);
    });
    res.json(list(req.user.id));
  });
  r.delete('/addresses/:id', (req, res) => {
    const a = ownAddress(req);
    db.tx(() => {
      db.update('addresses', a.id, { deleted: 1, is_default: 0 });
      const next = db.get('SELECT id FROM addresses WHERE user_id = ? AND deleted = 0 ORDER BY id DESC', req.user.id);
      if (a.is_default && next) makeDefault(req.user.id, next.id);
    });
    res.json(list(req.user.id));
  });

  // --- shops ------------------------------------------------------------------
  const SORTS = {
    near: (a, b) => a.km - b.km,
    rating: (a, b) => (b.rating || 0) - (a.rating || 0) || a.km - b.km,
    price: (a, b) => (a.from?.price ?? Infinity) - (b.from?.price ?? Infinity) || a.km - b.km,
    fast: (a, b) => (a.express ? a.expressHours : a.turnaroundHours) - (b.express ? b.expressHours : b.turnaroundHours) || a.km - b.km,
  };
  const live = (s) => s.open && s.accepting;
  const here = (req) => ({ lat: num(req.query.lat, 'Location'), lng: num(req.query.lng, 'Location') });
  /** Approved shops that sell something and are close enough. */
  const nearby = (req, opt = {}) => {
    const point = here(req);
    const radius = db.settings().radiusKm;
    return db.all("SELECT * FROM shops WHERE status = 'approved'").map((s) => views.shopCard(s, { point, userId: req.user.id, ...opt })).filter((s) => s.km <= radius && s.categories.length);
  };
  const itemCard = (x, s) => ({ ...views.service(x), sold: views.sold(x.id), shop: { id: s.id, name: s.name, kind: s.kind, rating: s.rating, km: s.km, live: live(s), hours: s.turnaroundHours } });
  const itemsOf = (s) => db.all('SELECT * FROM services WHERE shop_id = ? AND active = 1 AND deleted = 0', s.id).map((x) => itemCard(x, s));

  r.get('/shops', (req, res) => {
    const q = str(req.query.q, 'Search', { max: 60 }).toLowerCase();
    const sort = oneOf(req.query.sort || 'near', 'Sort', Object.keys(SORTS));
    const { category, kind } = req.query;
    const found = nearby(req, { category })
      .filter((s) => (!req.query.offers || s.offer) && (!req.query.open || live(s)))
      .filter((s) => (!kind || s.kind === kind) && (!category || s.categories.includes(category)) && (!req.query.express || s.express) && (!req.query.top || s.rating >= 4))
      .filter((s) => {
        if (!q) return true;
        if (`${s.name} ${s.address} ${s.about}`.toLowerCase().includes(q)) return true;
        return db.all('SELECT name FROM services WHERE shop_id = ? AND active = 1 AND deleted = 0', s.id).some((x) => x.name.toLowerCase().includes(q));
      })
      .sort(SORTS[sort]);
    // Open shops first. In the normal order, paid places (marked "Ad" in the app) come before the rest.
    const rank = (s) => (live(s) ? 0 : 2) + (sort === 'near' && s.featured ? 0 : 1);
    res.json(found.sort((a, b) => rank(a) - rank(b)));
  });

  /** What people near here order most, at most two items per shop so one shop cannot fill the row. */
  r.get('/popular', (req, res) => {
    // At most two items from a shop, and different kinds of work before the same kind again.
    const [taken, kinds] = [{}, {}];
    const more = (of, key) => (of[key] = (of[key] || 0) + 1);
    res.json(nearby(req).filter(live).flatMap(itemsOf)
      .sort((a, b) => b.sold - a.sold || (b.shop.rating || 0) - (a.shop.rating || 0) || a.shop.km - b.shop.km)
      .filter((x) => more(taken, x.shop.id) <= 2).map((x) => ({ x, turn: more(kinds, x.category) }))
      .sort((a, b) => a.turn - b.turn).slice(0, 10).map(({ x }) => x));
  });
  r.get('/search', (req, res) => {
    const q = str(req.query.q, 'Search', { min: 1, max: 60 }).toLowerCase();
    const shops = nearby(req).sort((a, b) => Number(live(b)) - Number(live(a)) || a.km - b.km);
    const names = new Map(CATEGORIES.map((c) => [c.id, c.name.toLowerCase()]));
    res.json({
      shops: shops.filter((s) => `${s.name} ${s.address} ${s.kind}`.toLowerCase().includes(q)).slice(0, 20),
      items: shops.flatMap(itemsOf).filter((x) => x.name.toLowerCase().includes(q) || names.get(x.category).includes(q))
        .sort((a, b) => Number(b.shop.live) - Number(a.shop.live) || b.sold - a.sold || a.price - b.price).slice(0, 40),
    });
  });
  const approved = (id) => db.get("SELECT * FROM shops WHERE id = ? AND status = 'approved'", Number(id)) || (() => { throw missing('Shop'); })();
  r.get('/shops/:id', (req, res) => {
    const s = approved(req.params.id);
    const point = req.query.lat ? { lat: num(req.query.lat, 'Location'), lng: num(req.query.lng, 'Location') } : null;
    const services = db.all('SELECT * FROM services WHERE shop_id = ? AND active = 1 AND deleted = 0 ORDER BY category, id', s.id).map((x) => ({ ...views.service(x), sold: views.sold(x.id) }));
    const top = services.filter((x) => x.sold >= 3).sort((a, b) => b.sold - a.sold).slice(0, 2).map((x) => x.id);
    res.json({
      ...views.shopCard(s, { point, userId: req.user.id }),
      services: services.map((x) => ({ ...x, best: top.includes(x.id) })),
      reviews: db.all('SELECT r.id, r.shop_stars stars, r.comment, r.reply, r.at, u.name FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.shop_id = ? ORDER BY r.id DESC LIMIT 20', s.id).map((x) => ({ ...x, name: x.name.split(' ')[0], when: views.when(x.at) })),
      coupons: liveCoupons().filter((c) => !c.shop_id || c.shop_id === s.id).map(views.coupon),
    });
  });
  r.get('/shops/:id/slots', (req, res) => {
    const s = approved(req.params.id);
    res.json(orders.slotOptions(s, req.query.express === '1' && Boolean(s.express), Number(req.query.pickup) || 0));
  });
  const liveCoupons = () => db.all('SELECT * FROM coupons WHERE active = 1 AND (ends_at = 0 OR ends_at > ?) ORDER BY shop_id IS NOT NULL, value DESC', now());
  r.get('/offers', (req, res) => {
    res.json(liveCoupons().map((c) => {
      const s = c.shop_id ? orders.shopOf(c.shop_id) : null;
      return (s && s.status !== 'approved') || !orders.canUse(req.user, c) ? null : { ...views.coupon(c), shopName: s?.name || '' };
    }).filter(Boolean));
  });

  r.get('/favourites', (req, res) => {
    res.json(db.all("SELECT s.* FROM favourites f JOIN shops s ON s.id = f.shop_id WHERE f.user_id = ? AND s.status = 'approved'", req.user.id).map((s) => views.shopCard(s, { userId: req.user.id })));
  });
  r.post('/favourites/:id', (req, res) => {
    db.run('INSERT OR IGNORE INTO favourites (user_id, shop_id) VALUES (?, ?)', req.user.id, approved(req.params.id).id);
    res.json({ ok: true });
  });
  r.delete('/favourites/:id', (req, res) => {
    db.run('DELETE FROM favourites WHERE user_id = ? AND shop_id = ?', req.user.id, Number(req.params.id));
    res.json({ ok: true });
  });

  // --- booking --------------------------------------------------------------------
  r.post('/quote', (req, res) => {
    const q = orders.quote(req.user, req.body);
    const { subtotal, express_fee, discount, delivery_fee, platform_fee, tax, tip, rounding, total } = q.bill;
    res.json({
      lines: q.lines.map((l) => ({ serviceId: l.service_id, name: l.name, unit: l.unit, price: l.price, qty: l.qty })),
      bill: { subtotal, expressFee: express_fee, discount, deliveryFee: delivery_fee, platformFee: platform_fee, tax, tip, rounding, total },
      coupon: q.coupon ? views.coupon(q.coupon) : null, couponError: q.couponError,
      offers: orders.couponsFor(req.user, q).map((x) => ({ ...views.coupon(x.coupon), saves: x.saves, more: x.more })), short: q.short, km: Math.round(q.km * 10) / 10,
    });
  });
  r.post('/orders', (req, res) => show(res, orders.place(req.user, req.body).id));
  r.get('/orders', (req, res) => {
    // A private order leaves the list three hours after it is finished.
    const rows = db.all('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 100', req.user.id)
      .filter((o) => !o.hidden || ACTIVE.includes(o.status) || now() - (o.delivered_at || o.created_at) < 3 * HOUR);
    res.json(rows.map((o) => ({ ...views.order(o, { full: false }), active: ACTIVE.includes(o.status), rated: db.get('SELECT shop_stars n FROM reviews WHERE order_id = ?', o.id)?.n || 0 })));
  });
  r.get('/orders/:id', (req, res) => show(res, mine(req).id));
  r.post('/orders/:id/cancel', (req, res) => {
    const o = mine(req);
    orders.cancel(o, 'customer', str(req.body.reason || 'Changed my mind', 'Reason', { max: 200 }));
    show(res, o.id);
  });
  r.post('/orders/:id/door', (req, res) => { const o = mine(req); orders.setDoor(o, req.body.door); show(res, o.id); });
  r.post('/orders/:id/approve', (req, res) => { const o = mine(req); orders.approveBill(o); show(res, o.id); });
  r.post('/orders/:id/decline', (req, res) => { const o = mine(req); orders.declineBill(o); show(res, o.id); });
  r.post('/orders/:id/pay', async (req, res) => {
    const o = mine(req);
    if (o.paid) throw conflict('This order is already paid.');
    if (!o.billed || o.status === 'awaiting_approval' || o.status === 'cancelled') throw conflict('You can pay once the shop has weighed your clothes.');
    if (req.body.method === 'wallet') {
      db.tx(() => {
        if (req.user.wallet < o.total) throw conflict(`Your wallet has ${rupees(req.user.wallet)}. Add ${rupees(o.total - req.user.wallet)} more.`, 'wallet');
        money.wallet.add(req.user.id, -o.total, `Paid for order ${o.code}`, o.id);
        orders.markPaid(o, 'wallet');
        orders.touchAll(o);
      });
      return res.json({ paid: true });
    }
    res.json(await money.start(req.user.id, 'order', o.id, o.total));
  });
  r.post('/orders/:id/review', (req, res) => {
    const o = mine(req);
    if (o.status !== 'delivered') throw conflict('You can rate an order after delivery.');
    const shopStars = num(req.body.shopStars, 'Shop rating', { min: 1, max: 5, integer: true });
    const driverStars = req.body.driverStars ? num(req.body.driverStars, 'Driver rating', { min: 1, max: 5, integer: true }) : null;
    const comment = str(req.body.comment, 'Comment', { max: 500 });
    db.tx(() => {
      if (db.get('SELECT 1 FROM reviews WHERE order_id = ?', o.id)) throw conflict('You have already rated this order.');
      const trip = db.get("SELECT driver_id FROM trips WHERE order_id = ? AND leg = 'delivery' AND status = 'completed'", o.id);
      db.insert('reviews', { order_id: o.id, user_id: req.user.id, shop_id: o.shop_id, driver_id: trip?.driver_id ?? null, shop_stars: shopStars, driver_stars: driverStars, comment, at: now() });
      db.run('UPDATE shops SET rating_sum = rating_sum + ?, rating_count = rating_count + 1 WHERE id = ?', shopStars, o.shop_id);
      if (driverStars && trip) db.run('UPDATE drivers SET rating_sum = rating_sum + ?, rating_count = rating_count + 1 WHERE id = ?', driverStars, trip.driver_id);
      notify.send('customer', orders.shopOf(o.shop_id).owner_id, { title: `${shopStars}-star rating`, body: comment || `Order ${o.code}`, link: '/partner/reviews' });
    });
    show(res, o.id);
  });

  // --- pickups that repeat --------------------------------------------------------------
  const EVERY = { 7: 'Every week', 14: 'Every 2 weeks' };
  const schedules = (userId) => db.all('SELECT * FROM schedules WHERE user_id = ? ORDER BY id DESC', userId).map((x) => {
    const b = JSON.parse(x.body);
    const a = db.get('SELECT label FROM addresses WHERE id = ? AND deleted = 0', b.addressId);
    return {
      id: x.id, active: Boolean(x.active), every: EVERY[x.every_days], nextLabel: whenLabel(x.next_at, now(), tz), lastNote: x.last_note, address: a?.label || 'Deleted address',
      shop: { id: x.shop_id, name: orders.shopOf(x.shop_id).name },
      items: b.items.map((i) => { const v = db.get('SELECT name, unit FROM services WHERE id = ?', i.serviceId); return `${v.name}, ${i.qty}${v.unit === 'kg' ? ' kg' : ''}`; }),
    };
  });
  const mySchedule = (req) => db.get('SELECT * FROM schedules WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id) || (() => { throw missing('Repeat pickup'); })();
  r.get('/schedules', (req, res) => res.json(schedules(req.user.id)));
  r.patch('/schedules/:id', (req, res) => {
    const x = mySchedule(req);
    const patch = {};
    if (req.body.skip) patch.next_at = orders.later(x.next_at, x.every_days);
    if (req.body.active !== undefined) {
      patch.active = req.body.active ? 1 : 0;
      // Switched on again after a break: go on from the next date that is still ahead.
      let next = x.next_at;
      while (req.body.active && next < now() + 30 * MIN) next = orders.later(next, x.every_days);
      patch.next_at = next;
    }
    db.update('schedules', x.id, patch);
    res.json(schedules(req.user.id));
  });
  r.delete('/schedules/:id', (req, res) => {
    db.run('DELETE FROM schedules WHERE id = ?', mySchedule(req).id);
    res.json(schedules(req.user.id));
  });

  // --- wallet and membership --------------------------------------------------------
  r.get('/wallet', (req, res) => {
    res.json({ balance: req.user.wallet, entries: db.all('SELECT id, amount, note, at FROM wallet_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 100', req.user.id).map((e) => ({ ...e, when: views.when(e.at) })) });
  });
  r.post('/wallet/topup', async (req, res) => {
    const amount = num(req.body.amount, 'Amount', { min: 1000, max: 1000000, integer: true });
    res.json(await money.start(req.user.id, 'wallet', req.user.id, amount));
  });
  r.post('/membership', async (req, res) => {
    const price = db.settings().memberPrice;
    if (req.body.method === 'wallet') {
      if (req.user.wallet < price) throw bad(`Your wallet has ${rupees(req.user.wallet)}. Plus costs ${rupees(price)}.`, 'wallet');
      money.membershipFromWallet(req.user.id);
      return res.json({ paid: true });
    }
    res.json(await money.start(req.user.id, 'membership', req.user.id, price));
  });

  return r;
}
