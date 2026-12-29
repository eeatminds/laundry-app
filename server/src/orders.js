// The life of an order, from quote to delivery. Every status change goes through this file.
//
//   placed -> accepted -> picked_up -> at_shop -> (awaiting_approval) -> processing -> ready
//          -> out_for_delivery -> delivered            (or cancelled before pickup)

import { deliveryFee, driverFare, priceOrder, priceUnwashed } from './pricing.js';
import { asapSlot, findSlot, isOpen, slotsFor, whenLabel, workingTime } from './slots.js';
import { HOUR, MIN, bad, code, conflict, digits, distanceKm, missing, num, oneOf, rupees, str } from './util.js';

export const ACTIVE = ['placed', 'accepted', 'picked_up', 'at_shop', 'awaiting_approval', 'processing', 'ready', 'out_for_delivery'];
export const STAGES = ['washing', 'drying', 'ironing', 'packing'];

export function createOrders(ctx) {
  const { db, notify, now, tz } = ctx;

  const get = (id) => db.get('SELECT * FROM orders WHERE id = ?', id) || (() => { throw missing('Order'); })();
  const shopOf = (id) => db.get('SELECT * FROM shops WHERE id = ?', id);
  const itemsOf = (orderId) => db.all('SELECT * FROM order_items WHERE order_id = ? ORDER BY id', orderId);
  const liveTrip = (orderId) => db.get("SELECT * FROM trips WHERE order_id = ? AND status NOT IN ('completed','cancelled') ORDER BY id DESC", orderId);
  const isMember = (user) => user.member_until > now();

  function log(orderId, status, actor, note = '') {
    db.insert('order_events', { order_id: orderId, status, actor, note, at: now() });
  }
  const toCustomer = (o, title, body) => notify.send('customer', o.user_id, { title, body, link: `/order/${o.id}` });
  const toShop = (o, title, body) => {
    notify.send('customer', shopOf(o.shop_id).owner_id, { title, body, link: `/partner/order/${o.id}` });
  };
  /** Refresh every open screen that shows this order. */
  function touchAll(o) {
    notify.touch('customer', o.user_id);
    notify.touch('customer', shopOf(o.shop_id).owner_id);
    const t = liveTrip(o.id);
    if (t?.driver_id) notify.touch('driver', db.get('SELECT user_id FROM drivers WHERE id = ?', t.driver_id).user_id);
    notify.touch('admin');
  }
  const expectStatus = (o, ...allowed) => {
    if (!allowed.includes(o.status)) throw conflict(`This order is already "${o.status.replaceAll('_', ' ')}".`, 'status');
  };

  // --- coupons ------------------------------------------------------------
  function findCoupon(user, shopId, text, subtotal) {
    const c = db.get('SELECT * FROM coupons WHERE code = ? AND active = 1', String(text).trim());
    if (!c || (c.shop_id && c.shop_id !== shopId)) throw bad('This coupon code is not valid here.', 'coupon');
    if (c.ends_at && c.ends_at < now()) throw bad('This coupon has expired.', 'coupon');
    if (subtotal < c.min_order) throw bad(`Add ${rupees(c.min_order - subtotal)} more to use ${c.code}.`, 'coupon');
    const live = "status != 'cancelled'";
    if (c.first_order && db.get(`SELECT 1 FROM orders WHERE user_id = ? AND ${live}`, user.id)) throw bad('This coupon is only for your first order.', 'coupon');
    if (c.per_user && db.get(`SELECT COUNT(*) n FROM orders WHERE coupon_id = ? AND user_id = ? AND ${live}`, c.id, user.id).n >= c.per_user) {
      throw bad('You have already used this coupon.', 'coupon');
    }
    if (c.usage_limit && db.get(`SELECT COUNT(*) n FROM orders WHERE coupon_id = ? AND ${live}`, c.id).n >= c.usage_limit) {
      throw bad('This coupon has been fully used.', 'coupon');
    }
    return c;
  }

  // --- quote and place ------------------------------------------------------
  function readLines(shop, items) {
    if (!Array.isArray(items) || !items.length) throw bad('Add at least one item.');
    if (items.length > 60) throw bad('Too many different items in one order.');
    const seen = new Set();
    return items.map((it) => {
      const s = db.get('SELECT * FROM services WHERE id = ? AND shop_id = ? AND deleted = 0', Number(it.serviceId), shop.id);
      if (!s || !s.active) throw bad(`${s?.name || 'One item'} is not available any more. Remove it and try again.`, 'items');
      if (seen.has(s.id)) throw bad('The same item is listed twice.');
      seen.add(s.id);
      return { service_id: s.id, category: s.category, name: s.name, unit: s.unit, price: s.price, qty: readQty(it.qty, s.unit) };
    });
  }
  function readQty(value, unit, min = unit === 'kg' ? 0.5 : 1) {
    const q = num(value, 'Quantity', { min, max: 500, integer: unit !== 'kg' });
    return Math.round(q * 100) / 100;
  }

  function quote(user, body) {
    const settings = db.settings();
    const shop = db.get("SELECT * FROM shops WHERE id = ? AND status = 'approved'", Number(body.shopId));
    if (!shop) throw missing('Shop');
    const lines = readLines(shop, body.items);
    const express = Boolean(body.express);
    if (express && !shop.express) throw bad('This shop does not offer express service.');
    const address = body.addressId
      ? db.get('SELECT * FROM addresses WHERE id = ? AND user_id = ? AND deleted = 0', Number(body.addressId), user.id)
      : null;
    if (body.addressId && !address) throw missing('Address');
    const km = address ? distanceKm(address, shop) : 0;
    if (address && km > settings.radiusKm) throw bad('This address is too far from the shop. Choose another shop or address.', 'distance');
    const tip = num(body.tip || 0, 'Tip', { min: 0, max: 50000, integer: true });
    const subtotal = lines.reduce((s, l) => s + Math.round(l.price * l.qty), 0);
    let coupon = null;
    let couponError = '';
    if (body.coupon) {
      try { coupon = findCoupon(user, shop.id, body.coupon, subtotal); } catch (e) {
        if (e.code !== 'coupon') throw e;
        couponError = e.message;
      }
    }
    const bill = priceOrder({
      lines, shop, express, coupon, tip, settings, platformFee: settings.platformFee,
      delivery: deliveryFee({ km, isMember: isMember(user), subtotal, settings }),
    });
    return { shop, address, km, lines, express, coupon, couponError, bill, short: Math.max(0, shop.min_order - subtotal) };
  }

  const turnaround = (shop, express) => (express ? shop.express_hours : shop.turnaround_hours) * HOUR;

  function slotOptions(shop, express, pickupStart) {
    const t = now();
    const asap = asapSlot(shop, t, tz);
    const pickup = slotsFor(shop, t, tz);
    const chosen = pickupStart ? findSlot(pickup, pickupStart) : asap;
    const done = (chosen ? chosen.end : t) + turnaround(shop, express);
    const readyBy = workingTime(shop, done, tz);
    return { asap, pickup, readyBy, readyLabel: whenLabel(readyBy, t, tz), deliver: slotsFor(shop, t, tz, { from: done, days: 4 }) };
  }

  function place(user, body) {
    return db.tx(() => {
      const q = quote(user, body);
      if (!q.address) throw bad('Choose a pickup address.');
      if (q.couponError) throw bad(q.couponError, 'coupon');
      if (!q.shop.accepting) throw conflict('This shop is not taking orders right now.');
      if (q.short) throw bad(`Minimum order here is ${rupees(q.shop.min_order)}. Add ${rupees(q.short)} more.`);
      const method = oneOf(body.payMethod, 'Payment method', ['cash', 'online', 'wallet']);
      const wantsNow = !body.pickupStart;
      const options = slotOptions(q.shop, q.express, body.pickupStart);
      const slot = wantsNow ? options.asap : findSlot(options.pickup, body.pickupStart);
      if (!slot) throw conflict('That pickup time is no longer available. Pick another one.', 'slot');
      let back = null;
      if (body.deliverStart) {
        back = findSlot(options.deliver, body.deliverStart);
        if (!back) throw conflict('That return time is no longer available. Pick another one.', 'slot');
      }
      const a = q.address;
      const id = db.insert('orders', {
        code: uniqueCode(), user_id: user.id, shop_id: q.shop.id, status: 'placed',
        address: JSON.stringify({ label: a.label, house: a.house, area: a.area, landmark: a.landmark, lat: a.lat, lng: a.lng }),
        distance_km: q.km, express: q.express ? 1 : 0, asap: wantsNow ? 1 : 0, pickup_start: slot.start, pickup_end: slot.end,
        deliver_start: back?.start ?? null, deliver_by: back?.end ?? options.readyBy,
        prefs: JSON.stringify(readPrefs(body.prefs)), note: str(body.note, 'Note', { max: 300 }),
        estimate: q.bill.total, ...q.bill, coupon_id: q.coupon?.id ?? null, pay_method: method,
        pickup_code: digits(4), shop_in_code: digits(4), shop_out_code: digits(4), delivery_code: digits(4), created_at: now(),
      });
      for (const l of q.lines) db.insert('order_items', { order_id: id, est_qty: l.qty, ...l });
      const o = get(id);
      log(id, 'placed', 'customer');
      toShop(o, `New order ${o.code}`, `${q.lines.length} item type${q.lines.length > 1 ? 's' : ''}, about ${rupees(o.total)}. Pickup ${wantsNow ? 'now' : whenLabel(slot.start, now(), tz)}.`);
      touchAll(o);
      return o;
    });
  }
  function uniqueCode() {
    for (;;) {
      const c = code(6);
      if (!db.get('SELECT 1 FROM orders WHERE code = ?', c)) return c;
    }
  }
  function readPrefs(p = {}) {
    return {
      starch: Boolean(p?.starch), separateWhites: Boolean(p?.separateWhites), softener: Boolean(p?.softener),
      hang: Boolean(p?.hang), noFragrance: Boolean(p?.noFragrance),
    };
  }

  // --- trips ----------------------------------------------------------------
  function addTrip(o, leg, dispatchAt) {
    db.insert('trips', {
      order_id: o.id, leg, status: 'searching', distance_km: o.distance_km,
      fare: driverFare(o.distance_km, db.settings()), dispatch_at: dispatchAt, created_at: now(),
    });
    ctx.dispatch?.kick();
  }

  // --- shop actions -----------------------------------------------------------
  function accept(o) {
    return db.tx(() => {
      expectStatus(o, 'placed');
      db.update('orders', o.id, { status: 'accepted' });
      log(o.id, 'accepted', 'shop');
      const lead = db.settings().dispatchLeadMinutes * MIN;
      addTrip(o, 'pickup', o.asap ? now() : Math.max(now(), o.pickup_start - lead));
      toCustomer(o, 'Order accepted', `${shopOf(o.shop_id).name} accepted order ${o.code}. A driver will come for pickup ${o.asap ? 'soon' : whenLabel(o.pickup_start, now(), tz)}.`);
      touchAll(o);
    });
  }

  function reject(o, reason) {
    expectStatus(o, 'placed');
    cancel(o, 'shop', str(reason, 'Reason', { min: 3, max: 200 }));
  }

  /** Shop has counted and weighed the clothes: this fixes the final bill. */
  function weigh(o, body) {
    return db.tx(() => {
      expectStatus(o, 'at_shop');
      const shop = shopOf(o.shop_id);
      const settings = db.settings();
      if (!Array.isArray(body.lines) || !body.lines.length) throw bad('Enter the weight or count for each item.');
      const items = itemsOf(o.id);
      const byService = new Map(items.map((i) => [i.service_id, i]));
      const lines = [];
      const seen = new Set();
      for (const l of body.lines) {
        const sid = Number(l.serviceId);
        if (seen.has(sid)) throw bad('The same item is listed twice.');
        seen.add(sid);
        const known = byService.get(sid);
        const s = known || db.get('SELECT * FROM services WHERE id = ? AND shop_id = ? AND deleted = 0', sid, shop.id);
        if (!s) throw missing('Item');
        const qty = readQty(l.qty, s.unit, 0);
        lines.push({ price: s.price, unit: s.unit, qty, known, service: s });
      }
      for (const i of items) if (!seen.has(i.service_id)) throw bad(`Enter the weight or count for ${i.name} (0 if it was not sent).`);
      if (!lines.some((l) => l.qty > 0)) throw bad('At least one item must have a weight or count.');
      for (const l of lines) {
        if (l.known) db.update('order_items', l.known.id, { qty: l.qty });
        else if (l.qty > 0) {
          db.insert('order_items', {
            order_id: o.id, service_id: l.service.id, category: l.service.category, name: l.service.name,
            unit: l.service.unit, price: l.service.price, est_qty: 0, qty: l.qty,
          });
        }
      }
      const coupon = o.coupon_id ? db.get('SELECT * FROM coupons WHERE id = ?', o.coupon_id) : null;
      const bill = priceOrder({
        lines, shop, express: Boolean(o.express), coupon, tip: o.tip, settings,
        platformFee: o.platform_fee, delivery: o.delivery_fee,
      });
      db.update('orders', o.id, {
        ...bill, billed: 1, bags: body.bags ? num(body.bags, 'Bags', { min: 1, max: 50, integer: true }) : o.bags,
        weigh_note: str(body.note, 'Note', { max: 300 }), weigh_photo: ctx.files.claim(body.photo, shop.owner_id),
      });
      const limit = o.estimate + Math.round((o.estimate * settings.billTolerancePct) / 100);
      if (bill.total > limit) {
        db.update('orders', o.id, { status: 'awaiting_approval' });
        log(o.id, 'awaiting_approval', 'shop', `Final bill ${rupees(bill.total)}, estimate was ${rupees(o.estimate)}`);
        toCustomer(o, 'Please check your final bill', `Order ${o.code}: ${rupees(bill.total)} after weighing. The estimate was ${rupees(o.estimate)}. Approve it to start the wash.`);
      } else startWork(get(o.id), 'shop');
      touchAll(o);
    });
  }

  function startWork(o, actor) {
    db.update('orders', o.id, { status: 'processing', stage: 'washing' });
    log(o.id, 'processing', actor, `Final bill ${rupees(o.total)}`);
    settleFromWallet(o);
    const fresh = get(o.id);
    toCustomer(o, 'Your clothes are being washed', fresh.paid
      ? `Order ${o.code}: ${rupees(o.total)} paid from your wallet.`
      : `Order ${o.code}: final bill ${rupees(o.total)}.${o.pay_method === 'cash' ? ' Pay the driver on delivery.' : ' You can pay in the app now.'}`);
  }

  function settleFromWallet(o) {
    if (o.pay_method !== 'wallet' || o.paid) return;
    const user = db.get('SELECT * FROM users WHERE id = ?', o.user_id);
    if (user.wallet < o.total) return; // the customer is asked to top up or pay another way
    ctx.wallet.add(user.id, -o.total, `Paid for order ${o.code}`, o.id);
    markPaid(o, 'wallet');
  }
  function markPaid(o, via) {
    db.update('orders', o.id, { paid: 1, paid_via: via });
    log(o.id, 'paid', via === 'cash' ? 'driver' : 'customer', `${rupees(o.total)} by ${via}`);
  }

  function setStage(o, stage) {
    expectStatus(o, 'processing');
    db.update('orders', o.id, { stage: oneOf(stage, 'Stage', STAGES) });
    log(o.id, stage, 'shop');
    touchAll(o);
  }

  /** Shop marks the work done -> a driver is found for the return trip. */
  function markReady(o) {
    return db.tx(() => {
      expectStatus(o, 'processing');
      sendBack(o, 'shop', 'Your clothes are ready', `Order ${o.code} is done. We are finding a driver to bring it back.`);
    });
  }
  function sendBack(o, actor, title, body) {
    db.update('orders', o.id, { status: 'ready', stage: '' });
    log(o.id, 'ready', actor);
    const lead = db.settings().dispatchLeadMinutes * MIN;
    addTrip(o, 'delivery', o.deliver_start ? Math.max(now(), o.deliver_start - lead) : now());
    toCustomer(o, title, body);
    touchAll(o);
  }

  // --- customer actions ---------------------------------------------------------
  function approveBill(o) {
    return db.tx(() => {
      expectStatus(o, 'awaiting_approval');
      startWork(o, 'customer');
      toShop(o, `Bill approved for ${o.code}`, 'The customer approved the final bill. You can start the wash.');
      touchAll(o);
    });
  }
  function declineBill(o) {
    return db.tx(() => {
      expectStatus(o, 'awaiting_approval');
      db.update('orders', o.id, { ...priceUnwashed({ delivery: o.delivery_fee, platformFee: o.platform_fee, tip: o.tip }), unwashed: 1 });
      settleFromWallet(get(o.id));
      log(o.id, 'declined', 'customer', 'Final bill declined, clothes go back unwashed');
      sendBack(o, 'customer', 'We will return your clothes', `Order ${o.code}: your clothes come back unwashed. Only the delivery charge applies.`);
      toShop(o, `Bill declined for ${o.code}`, 'Do not wash. Pack the clothes, a driver will collect them.');
    });
  }

  function cancel(o, by, reason) {
    return db.tx(() => {
      expectStatus(o, 'placed', 'accepted');
      const trip = liveTrip(o.id);
      if (trip) {
        db.update('trips', trip.id, { status: 'cancelled' });
        const d = trip.driver_id && db.get('SELECT * FROM drivers WHERE id = ?', trip.driver_id);
        if (d && trip.status !== 'offered') {
          if (trip.status === 'arrived') {
            db.insert('driver_ledger', { driver_id: d.id, kind: 'trip', amount: trip.fare, order_id: o.id, note: 'Order cancelled after you arrived', at: now() });
          }
          notify.send('driver', d.user_id, {
            title: 'Pickup cancelled',
            body: `Order ${o.code} was cancelled.${trip.status === 'arrived' ? ' You are still paid for this trip.' : ''}`,
          });
        } else if (d) notify.touch('driver', d.user_id);
      }
      db.update('orders', o.id, { status: 'cancelled', cancelled_by: by, cancel_reason: reason });
      log(o.id, 'cancelled', by, reason);
      if (by !== 'customer') toCustomer(o, 'Order cancelled', `Order ${o.code} was cancelled: ${reason}`);
      if (by !== 'shop') toShop(o, `Order ${o.code} cancelled`, reason);
      touchAll(o);
    });
  }

  // --- driver hand-overs ----------------------------------------------------------
  function collected(o, trip, bags) {
    if (trip.leg === 'pickup') {
      db.update('orders', o.id, { status: 'picked_up', bags });
      log(o.id, 'picked_up', 'driver', `${bags} bag${bags > 1 ? 's' : ''}`);
      toCustomer(o, 'Clothes picked up', `${bags} bag${bags > 1 ? 's' : ''} on the way to ${shopOf(o.shop_id).name}.`);
      toShop(o, `Order ${o.code} is on the way`, `The driver picked up ${bags} bag${bags > 1 ? 's' : ''}.`);
    } else {
      db.update('orders', o.id, { status: 'out_for_delivery' });
      log(o.id, 'out_for_delivery', 'driver');
      toCustomer(o, 'On the way to you', `Order ${o.code} is out for delivery.${o.paid ? '' : ` Amount due: ${rupees(o.total)}.`}`);
    }
  }
  function reachedShop(o) {
    db.update('orders', o.id, { status: 'at_shop' });
    log(o.id, 'at_shop', 'driver');
    toCustomer(o, 'At the shop', `${shopOf(o.shop_id).name} has your clothes and will weigh them now.`);
    toShop(o, `Order ${o.code} arrived`, 'Weigh and count the clothes to fix the final bill.');
  }
  function delivered(o, cashPaid) {
    if (cashPaid) markPaid(o, 'cash');
    db.update('orders', o.id, { status: 'delivered', delivered_at: now() });
    log(o.id, 'delivered', 'driver');
    if (o.shop_earning) {
      db.insert('shop_ledger', { shop_id: o.shop_id, kind: 'order', amount: o.shop_earning, order_id: o.id, note: `Order ${o.code}`, at: now() });
    }
    if (o.tip) {
      // The tip is shared by the drivers who made the two trips.
      const drivers = db.all("SELECT driver_id FROM trips WHERE order_id = ? AND status = 'completed' ORDER BY id", o.id).map((t) => t.driver_id);
      drivers.forEach((d, i) => {
        const share = i ? Math.floor(o.tip / drivers.length) : o.tip - Math.floor(o.tip / drivers.length) * (drivers.length - 1);
        db.insert('driver_ledger', { driver_id: d, kind: 'tip', amount: share, order_id: o.id, note: `Tip, order ${o.code}`, at: now() });
      });
    }
    payReferral(o);
    toCustomer(o, 'Delivered', `Order ${o.code} is back with you. Tell us how it went.`);
    toShop(o, `Order ${o.code} delivered`, o.shop_earning ? `${rupees(o.shop_earning)} added to your earnings.` : 'Clothes returned unwashed.');
  }
  function payReferral(o) {
    const u = db.get('SELECT * FROM users WHERE id = ?', o.user_id);
    if (!u.referred_by || u.referral_paid || o.unwashed) return;
    const reward = db.settings().referralReward;
    db.update('users', u.id, { referral_paid: 1 });
    if (!reward) return;
    for (const id of [u.id, u.referred_by]) {
      ctx.wallet.add(id, reward, 'Referral reward');
      notify.send('customer', id, { title: 'Referral reward', body: `${rupees(reward)} added to your wallet.`, link: '/wallet' });
    }
  }

  // --- timers --------------------------------------------------------------------
  function expireUnanswered() {
    const wait = db.settings().acceptMinutes * MIN;
    const t = now();
    for (const o of db.all("SELECT * FROM orders WHERE status = 'placed' AND created_at < ?", t - wait)) {
      // A booking for a later slot gives the shop until the slot begins.
      if (o.asap || o.pickup_start <= t) cancel(o, 'system', 'The shop did not answer in time.');
    }
  }

  return {
    get, itemsOf, shopOf, liveTrip, log, touchAll, toCustomer, toShop, isMember, quote, slotOptions, place, accept, reject, weigh, setStage,
    markReady, approveBill, declineBill, cancel, collected, reachedShop, delivered, markPaid, expireUnanswered, addTrip,
    isOpen: (shop) => isOpen(shop, now(), tz),
  };
}
