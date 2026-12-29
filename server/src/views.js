// Turns database rows into what each kind of person is allowed to see.

import { whenLabel } from './slots.js';
import { DAY, distanceKm, etaMinutes, localParts, timeLabel } from './util.js';

export const CATEGORIES = [
  { id: 'wash_fold', name: 'Wash & fold', icon: 'wash' },
  { id: 'wash_iron', name: 'Wash & iron', icon: 'washiron' },
  { id: 'iron', name: 'Ironing', icon: 'iron' },
  { id: 'dry_clean', name: 'Dry clean', icon: 'dryclean' },
  { id: 'home', name: 'Bedding & home', icon: 'bedding' },
  { id: 'shoes', name: 'Shoes & bags', icon: 'shoe' },
  { id: 'hotel_linen', name: 'Hotel linen', icon: 'linen' },
];
const firstName = (name) => (name || 'Customer').split(' ')[0];

export function createViews(ctx) {
  const { db, files, now, tz, orders } = ctx;
  const rating = (r) => (r.rating_count ? Math.round((r.rating_sum / r.rating_count) * 10) / 10 : null);
  const when = (t) => (t ? whenLabel(t, now(), tz) : null);

  const me = (u) => ({
    id: u.id, phone: u.phone, name: u.name, email: u.email, wallet: u.wallet,
    memberUntil: u.member_until > now() ? u.member_until : 0, memberUntilLabel: u.member_until > now() ? when(u.member_until) : '',
    referralCode: u.referral_code, saved: db.get("SELECT COALESCE(SUM(discount), 0) n FROM orders WHERE user_id = ? AND status = 'delivered'", u.id).n,
  });

  /** How often each item was ordered in the last 60 days. Counted again every five minutes. */
  let counted = { at: -1, map: new Map() };
  function sold(serviceId) {
    const at = Math.floor(now() / 300_000);
    if (counted.at !== at) {
      const rows = db.all("SELECT i.service_id id, COUNT(*) n FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.status != 'cancelled' AND o.created_at > ? GROUP BY i.service_id", now() - 60 * DAY);
      counted = { at, map: new Map(rows.map((r) => [r.id, r.n])) };
    }
    return counted.map.get(serviceId) || 0;
  }

  const service = (s) => ({ id: s.id, category: s.category, name: s.name, note: s.note, unit: s.unit, price: s.price, active: Boolean(s.active), photo: files.url(s.photo), photoId: s.photo });
  const coupon = (c) => ({
    id: c.id, code: c.code, title: c.title, kind: c.kind, value: c.value, maxDiscount: c.max_discount, minOrder: c.min_order,
    firstOrder: Boolean(c.first_order), perUser: c.per_user, usageLimit: c.usage_limit, endsAt: c.ends_at, active: Boolean(c.active), shopId: c.shop_id,
  });

  function shopCard(s, { point = null, userId = null, category = null } = {}) {
    const km = point && s.lat != null ? distanceKm(point, s) : null;
    const prices = db.all('SELECT category, unit, MIN(price) price FROM services WHERE shop_id = ? AND active = 1 AND deleted = 0 GROUP BY category, unit', s.id);
    // "From" price: of the chosen category when there is one, otherwise per kg if the shop has it.
    const shown = category ? prices.filter((p) => p.category === category) : prices;
    const kg = shown.filter((p) => p.unit === 'kg').sort((a, b) => a.price - b.price)[0];
    const piece = shown.filter((p) => p.unit === 'piece').sort((a, b) => a.price - b.price)[0];
    const best = db.get('SELECT * FROM coupons WHERE shop_id = ? AND active = 1 AND (ends_at = 0 OR ends_at > ?) ORDER BY value DESC', s.id, now());
    const open = orders.isOpen(s);
    return {
      id: s.id, name: s.name, kind: s.kind, about: s.about, address: s.address, lat: s.lat, lng: s.lng, photo: files.url(s.photo),
      rating: rating(s), ratingCount: s.rating_count, km: km === null ? null : Math.round(km * 10) / 10,
      open, accepting: Boolean(s.accepting), hours: `${timeLabel(mins(s.open_time))} – ${timeLabel(mins(s.close_time))}`,
      from: kg || piece || null, categories: [...new Set(prices.map((p) => p.category))],
      minOrder: s.min_order, turnaroundHours: s.turnaround_hours, express: Boolean(s.express), expressHours: s.express_hours, expressPct: s.express_pct,
      offer: best?.title || '', deal: best ? { kind: best.kind, value: best.value, maxDiscount: best.max_discount, minOrder: best.min_order } : null,
      featured: s.featured_until > now(), favourite: userId ? Boolean(db.get('SELECT 1 FROM favourites WHERE user_id = ? AND shop_id = ?', userId, s.id)) : false,
    };
  }
  const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

  /** Everything the owner sees and edits. */
  const ownShop = (s) => ({
    ...shopCard(s), phone: s.phone, openTime: s.open_time, closeTime: s.close_time, daysOff: JSON.parse(s.days_off), gstin: s.gstin,
    docId: s.doc_id, docIdUrl: files.url(s.doc_id), docLicence: s.doc_licence, docLicenceUrl: files.url(s.doc_licence), photoId: s.photo,
    bankName: s.bank_name, bankAccount: s.bank_account, bankIfsc: s.bank_ifsc, status: s.status, rejectReason: s.reject_reason,
    autoAccept: Boolean(s.auto_accept), featuredUntil: s.featured_until > now() ? when(s.featured_until) : '',
  });

  const driver = (d, u = db.get('SELECT * FROM users WHERE id = ?', d.user_id)) => ({
    id: d.id, name: u.name, phone: u.phone, city: d.city, vehicle: d.vehicle, vehicleNo: d.vehicle_no, licenceNo: d.licence_no, pan: d.pan,
    aadhaarLast4: d.aadhaar_last4, bankName: d.bank_name, bankAccount: d.bank_account, bankIfsc: d.bank_ifsc,
    emergencyName: d.emergency_name, emergencyPhone: d.emergency_phone, status: d.status, rejectReason: d.reject_reason,
    online: Boolean(d.online), lat: d.lat, lng: d.lng, rating: rating(d), ratingCount: d.rating_count,
    docs: Object.fromEntries(['photo', 'doc_aadhaar', 'doc_pan', 'doc_licence', 'doc_rc'].map((k) => [k, d[k] ? { id: d[k], url: files.url(d[k]) } : null])),
  });

  const bill = (o) => ({
    subtotal: o.subtotal, expressFee: o.express_fee, discount: o.discount, deliveryFee: o.delivery_fee, platformFee: o.platform_fee,
    tax: o.tax, tip: o.tip, rounding: o.rounding, total: o.total,
  });
  const items = (o) => orders.itemsOf(o.id).map((i) => ({ serviceId: i.service_id, category: i.category, name: i.name, unit: i.unit, price: i.price, estQty: i.est_qty, qty: i.qty }));
  const timeline = (o) => db.all('SELECT status, actor, note, at FROM order_events WHERE order_id = ? ORDER BY id', o.id).map((e) => ({ ...e, when: when(e.at) }));

  function order(o, { full = true } = {}) {
    const s = orders.shopOf(o.shop_id);
    const work = o.work_shop_id ? orders.workShopOf(o) : null;
    const out = {
      id: o.id, code: o.code, status: o.status, stage: o.stage, express: Boolean(o.express), asap: Boolean(o.asap),
      pickupLabel: o.asap ? 'As soon as possible' : `${when(o.pickup_start)} – ${timeLabel(localParts(o.pickup_end, tz).minutes)}`,
      returnLabel: o.deliver_start ? `${when(o.deliver_start)} – ${timeLabel(localParts(o.deliver_by, tz).minutes)}` : `By ${when(o.deliver_by)}`,
      createdAt: o.created_at, createdLabel: when(o.created_at), deliveredLabel: when(o.delivered_at),
      shop: { id: s.id, name: s.name, kind: s.kind, phone: s.phone, address: s.address, lat: s.lat, lng: s.lng, photo: files.url(s.photo) },
      total: o.total, estimate: o.estimate, billed: Boolean(o.billed), unwashed: Boolean(o.unwashed), payMethod: o.pay_method, paid: Boolean(o.paid), paidVia: o.paid_via,
      washedBy: work ? { id: work.id, name: work.name, address: work.address, lat: work.lat, lng: work.lng } : null, private: Boolean(o.hidden),
      bags: o.bags, cancelReason: o.cancel_reason, cancelledBy: o.cancelled_by, refunded: o.refunded,
      itemSummary: orders.itemsOf(o.id).map((i) => i.name).join(', '),
    };
    if (!full) return out;
    const trip = orders.liveTrip(o.id);
    return {
      ...out, items: items(o), bill: bill(o), timeline: timeline(o), prefs: JSON.parse(o.prefs), note: o.note, door: JSON.parse(o.door), weighNote: o.weigh_note, weighPhoto: files.url(o.weigh_photo),
      trip: trip ? { id: trip.id, leg: trip.leg, status: trip.status === 'offered' ? 'searching' : trip.status, scheduledLabel: trip.dispatch_at > now() ? when(trip.dispatch_at) : null, driver: tripDriver(trip, o) } : null,
    };
  }
  function tripDriver(trip, o) {
    if (!trip.driver_id || trip.status === 'offered') return null;
    const d = db.get('SELECT d.*, u.name, u.phone FROM drivers d JOIN users u ON u.id = d.user_id WHERE d.id = ?', trip.driver_id);
    const shop = orders.workShopOf(o);
    const home = JSON.parse(o.address);
    const goingHome = (trip.leg === 'pickup') === (trip.status !== 'collected');
    const target = goingHome ? home : shop;
    return {
      name: d.name, phone: d.phone, photo: files.url(d.photo), vehicle: d.vehicle, vehicleNo: d.vehicle_no, rating: rating(d),
      lat: d.lat, lng: d.lng, etaMin: d.lat == null || trip.status === 'arrived' ? null : etaMinutes(distanceKm(d, target)), heading: goingHome ? 'customer' : 'shop',
    };
  }

  function forCustomer(o) {
    const review = db.get('SELECT shop_stars shopStars, driver_stars driverStars, comment, reply FROM reviews WHERE order_id = ?', o.id) || null;
    return {
      ...order(o), address: JSON.parse(o.address), review,
      pickupCode: ['placed', 'accepted'].includes(o.status) ? o.pickup_code : null,
      deliveryCode: ['ready', 'out_for_delivery'].includes(o.status) ? o.delivery_code : null,
      canCancel: ['placed', 'accepted'].includes(o.status), canPay: Boolean(o.billed) && !o.paid && !['awaiting_approval', 'delivered', 'cancelled'].includes(o.status),
      billRise: Math.max(0, o.total - o.estimate), billUrl: o.billed && o.status !== 'cancelled' ? files.link(`/bill/${o.id}`) : null,
    };
  }
  /** What an owner sees. A hotel that gave the work away only watches; the laundry doing it sees its own share. */
  function forShop(o, userId, full = true) {
    const front = orders.shopOf(o.shop_id).owner_id === userId;
    const work = orders.workShopOf(o).owner_id === userId;
    const u = db.get('SELECT name, phone FROM users WHERE id = ?', o.user_id);
    const done = ['delivered', 'cancelled'].includes(o.status);
    const base = { ...order(o, { full }), earning: o.shop_earning, commission: o.commission, customer: { name: firstName(u.name), phone: done ? null : u.phone, area: JSON.parse(o.address).area } };
    const hotel = base.shop;
    delete base.shop;
    base.canDecide = front;
    base.canWork = work;
    base.partnerShare = orders.workShare(o);
    if (o.work_shop_id) base.earning = front && work ? o.shop_earning : front ? o.shop_earning - base.partnerShare : base.partnerShare;
    if (!front) {
      // The laundry deals with the hotel, not with the hotel's customer.
      Object.assign(base, { from: { name: hotel.name, phone: hotel.phone }, commission: 0, bill: null, total: 0, estimate: 0 });
      base.customer.phone = null;
    }
    if (!full) return base;
    return {
      ...base,
      shopInCode: work && o.status === 'picked_up' ? o.shop_in_code : null,
      shopOutCode: work && o.status === 'ready' ? o.shop_out_code : null,
      catalog: work && o.status === 'at_shop' ? db.all('SELECT * FROM services WHERE shop_id = ? AND active = 1 AND deleted = 0 ORDER BY category, id', o.shop_id).map(service) : [],
      partners: front && o.status === 'placed' ? partnersOf(o.shop_id).map((p) => ({ ...p, gets: orders.shareAt(o, p.share) })) : [],
    };
  }
  const partnersOf = (hotelId) => db.all("SELECT s.id, s.name, p.share_pct share FROM partnerships p JOIN shops s ON s.id = p.laundry_id WHERE p.hotel_id = ? AND p.status = 'active' AND s.status = 'approved' ORDER BY s.name", hotelId);

  function forDriver(trip) {
    const o = orders.get(trip.order_id);
    const s = orders.workShopOf(o);
    const a = JSON.parse(o.address);
    const u = db.get('SELECT name, phone FROM users WHERE id = ?', o.user_id);
    const offer = trip.status === 'offered';
    const over = ['completed', 'cancelled'].includes(trip.status);
    const customer = {
      kind: 'customer', name: firstName(u.name), area: a.area,
      ...(offer || over ? {} : { phone: u.phone, address: [a.house, a.area].filter(Boolean).join(', '), landmark: a.landmark, lat: a.lat, lng: a.lng, door: JSON.parse(o.door) }),
    };
    const shop = { kind: 'shop', name: s.name, area: s.address, phone: s.phone, address: s.address, lat: s.lat, lng: s.lng };
    const from = trip.leg === 'pickup' ? customer : shop;
    const to = trip.leg === 'pickup' ? shop : customer;
    const d = db.get('SELECT * FROM drivers WHERE id = ?', trip.driver_id);
    return {
      id: trip.id, orderId: o.id, code: o.code, leg: trip.leg, status: trip.status, fare: trip.fare, bonus: trip.bonus, tip: o.tip,
      km: Math.round(trip.distance_km * 10) / 10,
      toStartKm: d?.lat != null ? Math.round(distanceKm(d, ctx.dispatch.startPoint(trip, o)) * 10) / 10 : null,
      at: offer || d?.lat == null ? null : { lat: d.lat, lng: d.lng },
      from, to, bags: o.bags, express: Boolean(o.express), items: orders.itemsOf(o.id).length,
      secondsLeft: offer ? Math.max(0, Math.ceil((trip.offer_expires - now()) / 1000)) : null,
      cashDue: trip.leg === 'delivery' && !o.paid ? o.total : 0, prepaid: Boolean(o.paid), when: when(trip.completed_at || trip.assigned_at),
    };
  }

  return { sold, me, service, coupon, shopCard, ownShop, driver, order, forCustomer, forShop, forDriver, when, rating };
}
