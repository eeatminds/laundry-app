// Finds a driver for every trip: offers it to the nearest free driver, waits for an answer,
// then tries the next one. Also holds everything a driver does during a trip.

import { MIN, bad, conflict, denied, distanceKm, etaMinutes, localParts, minutesOf, num, rupees, startOfDay } from './util.js';

const LOCATION_FRESH = 15 * MIN;
const ASK_AGAIN = 2 * MIN;
const ALERT_AFTER = 10 * MIN;
export const ON_TRIP = "('assigned','arrived','collected')";

export function createDispatch(ctx) {
  const { db, notify, now, tz, orders } = ctx;
  const driver = (id) => db.get('SELECT * FROM drivers WHERE id = ?', id);
  const cashInHand = (id) => db.get('SELECT COALESCE(SUM(cash), 0) c FROM driver_ledger WHERE driver_id = ?', id).c;
  const startPoint = (trip, o) => (trip.leg === 'pickup' ? JSON.parse(o.address) : orders.workShopOf(o));

  function peakBonus() {
    const s = db.settings();
    const m = localParts(now(), tz).minutes;
    return m >= minutesOf(s.peakFrom) && m < minutesOf(s.peakTo) ? s.peakBonus : 0;
  }

  function candidates(trip, o) {
    const s = db.settings();
    const passed = JSON.parse(trip.passed);
    const from = startPoint(trip, o);
    const mayCollect = trip.leg === 'delivery' && !o.paid ? o.total : 0;
    return db
      .all(
        `SELECT d.*, (SELECT COUNT(*) FROM trips t WHERE t.driver_id = d.id AND (t.status = 'offered' OR t.status IN ${ON_TRIP})) busy
         FROM drivers d WHERE d.status = 'approved' AND d.online = 1 AND d.located_at > ?`,
        now() - LOCATION_FRESH,
      )
      .filter((d) => d.busy < s.maxTripsPerDriver && !passed.includes(d.id))
      .filter((d) => !mayCollect || cashInHand(d.id) + mayCollect <= s.driverCashLimit)
      .map((d) => ({ ...d, km: distanceKm(d, from) }))
      .filter((d) => d.km <= s.driverRadiusKm)
      .sort((a, b) => a.km - b.km);
  }

  function pass(trip, driverId) {
    const passed = [...new Set([...JSON.parse(trip.passed), driverId])];
    db.update('trips', trip.id, { status: 'searching', driver_id: null, offer_expires: 0, bonus: 0, passed: JSON.stringify(passed), passed_reset_at: now() + ASK_AGAIN });
  }

  function tick() {
    const t = now();
    orders.expireUnanswered();
    orders.runSchedules();
    for (const trip of db.all("SELECT * FROM trips WHERE status = 'offered' AND offer_expires <= ?", t)) {
      pass(trip, trip.driver_id);
      notify.touch('driver', driver(trip.driver_id).user_id);
    }
    for (const trip of db.all("SELECT * FROM trips WHERE status = 'searching' AND dispatch_at <= ? ORDER BY dispatch_at", t)) {
      const o = orders.get(trip.order_id);
      const best = candidates(trip, o)[0];
      if (best) {
        db.update('trips', trip.id, {
          status: 'offered', driver_id: best.id, bonus: peakBonus(), offer_expires: t + db.settings().offerSeconds * 1000,
        });
        notify.send('driver', best.user_id, {
          title: trip.leg === 'pickup' ? 'New pickup' : 'New delivery',
          body: `${rupees(trip.fare + peakBonus())} · ${best.km.toFixed(1)} km away. Open the app to accept.`, link: '/',
        });
        continue;
      }
      // Everyone nearby said no: ask them again after a short break.
      if (trip.passed !== '[]' && trip.passed_reset_at <= t) db.update('trips', trip.id, { passed: '[]' });
      if (!trip.alerted && t - trip.dispatch_at > ALERT_AFTER) {
        db.update('trips', trip.id, { alerted: 1 });
        notify.touch('admin');
      }
    }
  }

  // Run soon after something changed, outside the current transaction.
  let queued = false;
  function kick() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      try { tick(); } catch (e) { ctx.logger.error(`Dispatch failed: ${e.stack}`); }
    });
  }

  // --- what a driver does ------------------------------------------------------
  function tripFor(d, tripId, ...statuses) {
    const trip = db.get('SELECT * FROM trips WHERE id = ?', Number(tripId));
    if (!trip || trip.driver_id !== d.id) throw denied('This trip is not assigned to you.');
    if (!statuses.includes(trip.status)) throw conflict('This trip has already moved on. Refresh the screen.', 'status');
    return trip;
  }

  function accept(d, tripId) {
    db.tx(() => {
      const trip = tripFor(d, tripId, 'offered');
      if (trip.offer_expires <= now()) throw conflict('This offer has expired.', 'expired');
      assign(trip, d);
    });
  }
  function assign(trip, d) {
    db.update('trips', trip.id, { status: 'assigned', driver_id: d.id, assigned_at: now(), offer_expires: 0 });
    const o = orders.get(trip.order_id);
    const name = db.get('SELECT name FROM users WHERE id = ?', d.user_id).name;
    orders.log(o.id, trip.leg === 'pickup' ? 'driver_pickup' : 'driver_delivery', 'driver', name);
    if (trip.leg === 'pickup') orders.toCustomer(o, 'Driver on the way', `${name} is coming to pick up your clothes. Keep the bags ready.`);
    else orders.toWork(o, `Driver coming for ${o.code}`, `${name} will collect the finished order.`);
    orders.touchAll(o);
  }
  function decline(d, tripId) {
    const trip = tripFor(d, tripId, 'offered');
    pass(trip, d.id);
    kick();
  }
  /** Driver gives up before taking the clothes. */
  function release(d, tripId, reason) {
    db.tx(() => {
      const trip = tripFor(d, tripId, 'assigned', 'arrived');
      const o = orders.get(trip.order_id);
      pass(trip, d.id);
      orders.log(o.id, 'driver_changed', 'driver', reason);
      orders.touchAll(o);
    });
    kick();
  }
  function arrived(d, tripId) {
    const trip = tripFor(d, tripId, 'assigned');
    db.update('trips', trip.id, { status: 'arrived' });
    const o = orders.get(trip.order_id);
    if (trip.leg === 'pickup') orders.toCustomer(o, 'Driver is at your door', `Give the pickup code ${o.pickup_code} when you hand over the bags.`);
    else orders.toWork(o, `Driver is here for ${o.code}`, 'Hand over the bags and give the driver the shop code.');
    orders.touchAll(o);
  }

  /** Right code -> true. Wrong codes are counted and lock the trip for a while. */
  function checkCode(trip, given, expected) {
    if (trip.code_locked_until > now()) throw conflict('Too many wrong codes. Wait 5 minutes or call support.', 'locked');
    if (String(given ?? '').trim() === expected) return;
    const tries = trip.code_attempts + 1;
    db.update('trips', trip.id, tries >= 5 ? { code_attempts: 0, code_locked_until: now() + 5 * MIN } : { code_attempts: tries });
    throw bad('That code is not right. Ask again and re-enter it.', 'code');
  }

  function collect(d, tripId, body) {
    const trip = tripFor(d, tripId, 'arrived');
    const o = orders.get(trip.order_id);
    checkCode(trip, body.code, trip.leg === 'pickup' ? o.pickup_code : o.shop_out_code);
    db.tx(() => {
      const bags = num(body.bags, 'Number of bags', { min: 1, max: 50, integer: true });
      if (trip.leg === 'delivery' && o.bags && bags !== o.bags && !body.bagsConfirmed) {
        throw conflict(`This order has ${o.bags} bag${o.bags > 1 ? 's' : ''}. Check with the shop.`, 'bags');
      }
      db.update('trips', trip.id, { status: 'collected', collected_at: now(), photo: ctx.files.claim(body.photo, d.user_id), code_attempts: 0 });
      orders.collected(o, trip, bags);
      orders.touchAll(o);
    });
  }

  function complete(d, tripId, body) {
    const trip = tripFor(d, tripId, 'collected');
    const o = orders.get(trip.order_id);
    checkCode(trip, body.code, trip.leg === 'pickup' ? o.shop_in_code : o.delivery_code);
    db.tx(() => {
      const cashDue = trip.leg === 'delivery' && !o.paid;
      if (cashDue && !body.cashCollected) throw conflict(`Collect ${rupees(o.total)} in cash first, or ask the customer to pay in the app.`, 'cash');
      db.update('trips', trip.id, { status: 'completed', completed_at: now() });
      db.insert('driver_ledger', { driver_id: d.id, kind: 'trip', amount: trip.fare, order_id: o.id, note: `${trip.leg === 'pickup' ? 'Pickup' : 'Delivery'} ${o.code}`, at: now() });
      if (trip.bonus) db.insert('driver_ledger', { driver_id: d.id, kind: 'bonus', amount: trip.bonus, order_id: o.id, note: 'Peak hour bonus', at: now() });
      if (cashDue) db.insert('driver_ledger', { driver_id: d.id, kind: 'cash', cash: o.total, order_id: o.id, note: `Cash for ${o.code}`, at: now() });
      payTargets(d);
      if (trip.leg === 'pickup') orders.reachedShop(o);
      else orders.delivered(o, cashDue);
      orders.touchAll(o);
      notify.touch('driver', d.user_id);
    });
    kick();
  }

  const tripsToday = (d) => db.get("SELECT COUNT(*) n FROM trips WHERE driver_id = ? AND status = 'completed' AND completed_at >= ?", d.id, startOfDay(now(), tz)).n;

  function payTargets(d) {
    const s = db.settings();
    const hit = s.dailyTargets.find((t) => t.trips === tripsToday(d));
    if (hit) {
      db.insert('driver_ledger', { driver_id: d.id, kind: 'bonus', amount: hit.bonus, note: `Daily target: ${hit.trips} trips`, at: now() });
      notify.send('driver', d.user_id, { title: 'Daily target reached', body: `${hit.trips} trips done. ${rupees(hit.bonus)} bonus added.`, link: '/earnings' });
    }
    // Bonus for the driver who brought this driver in.
    const u = db.get('SELECT * FROM users WHERE id = ?', d.user_id);
    if (u.referred_by && !u.driver_referral_paid) {
      const friend = db.get("SELECT * FROM drivers WHERE user_id = ? AND status = 'approved'", u.referred_by);
      const total = db.get("SELECT COUNT(*) n FROM trips WHERE driver_id = ? AND status = 'completed'", d.id).n;
      if (friend && total >= s.driverReferralTrips) {
        db.update('users', u.id, { driver_referral_paid: 1 });
        db.insert('driver_ledger', { driver_id: friend.id, kind: 'bonus', amount: s.driverReferralBonus, note: `Referral: ${u.name}`, at: now() });
        notify.send('driver', friend.user_id, { title: 'Referral bonus', body: `${u.name} finished ${total} trips. ${rupees(s.driverReferralBonus)} added.`, link: '/earnings' });
      }
    }
  }

  /** Admin picks the driver by hand. */
  function assignByHand(tripId, driverId) {
    db.tx(() => {
      const trip = db.get('SELECT * FROM trips WHERE id = ?', Number(tripId));
      if (!trip || !['searching', 'offered', 'assigned', 'arrived'].includes(trip.status)) throw conflict('This trip can no longer be reassigned.');
      const d = driver(Number(driverId));
      if (!d || d.status !== 'approved') throw bad('Pick an approved driver.');
      if (trip.driver_id === d.id && trip.status !== 'offered') return;
      const before = trip.driver_id && driver(trip.driver_id);
      assign(trip, d);
      notify.send('driver', d.user_id, { title: 'Trip assigned to you', body: 'The office gave you a trip. Open the app to see it.', link: '/' });
      if (before) notify.send('driver', before.user_id, { title: 'Trip moved', body: 'The office gave your trip to another driver.', link: '/' });
    });
  }

  return {
    tick, kick, accept, decline, release, arrived, collect, complete, assignByHand, cashInHand, tripsToday, peakBonus, startPoint,
    etaFor: (d, point) => etaMinutes(distanceKm(d, point)),
  };
}
