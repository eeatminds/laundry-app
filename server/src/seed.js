// Sample shops, people and offers for demo mode. All names and numbers are made up.

import { deliveryFee, driverFare, priceOrder } from './pricing.js';
import { DAY, HOUR, MIN, code, distanceKm, startOfDay } from './util.js';

const PEOPLE = [
  { phone: '9000000001', name: 'Asha Rao' },
  { phone: '9000000002', name: 'Imran Khan' },
  { phone: '9000000003', name: 'Meera Nair' },
  { phone: '9000000010', name: 'Ravi Kumar' },
  { phone: '9000000011', name: 'Sunil Das' },
];
const SHOPS = [
  { owner: 1, kind: 'laundry', name: 'Bubble Lane Laundry', about: 'Neighbourhood laundry. Each order is washed on its own.', address: '12th Main, Indiranagar', lat: 12.9707, lng: 77.6389, turnaround_hours: 36, express: 1, express_hours: 8, express_pct: 40, min_order: 14900, stars: [46, 10],
    items: [['wash_fold', 'Wash & fold', 'kg', 69], ['wash_iron', 'Wash & steam iron', 'kg', 99], ['iron', 'Shirt or T-shirt', 'piece', 12], ['iron', 'Saree', 'piece', 60], ['dry_clean', 'Suit, 2 piece', 'piece', 349], ['dry_clean', 'Silk saree', 'piece', 299], ['home', 'Blanket, double', 'piece', 249]] },
  { owner: 2, kind: 'hotel', name: 'Hotel Marigold Court', about: 'In-house hotel laundry, open to the neighbourhood.', address: '100 Feet Road, Indiranagar', lat: 12.9779, lng: 77.6408, turnaround_hours: 24, express: 1, express_hours: 6, express_pct: 60, min_order: 29900, open_time: '07:00', close_time: '22:00', stars: [77, 16], gstin: '29ABCDE1234F1Z5',
    items: [['wash_fold', 'Wash & fold', 'kg', 119], ['wash_iron', 'Wash & press', 'kg', 169], ['dry_clean', 'Blazer', 'piece', 299], ['dry_clean', 'Suit, 2 piece', 'piece', 449], ['dry_clean', 'Evening dress', 'piece', 599], ['hotel_linen', 'Bed sheet', 'piece', 35], ['hotel_linen', 'Bath towel', 'piece', 22]] },
  { owner: 1, kind: 'laundry', name: 'Steam & Crease', about: 'Ironing specialists. Same evening for small orders.', address: 'CMH Road, Lakshmipuram', lat: 12.9786, lng: 77.6331, turnaround_hours: 12, express: 0, min_order: 9900, stars: [41, 10],
    items: [['iron', 'Shirt or T-shirt', 'piece', 9], ['iron', 'Trousers', 'piece', 10], ['iron', 'Saree', 'piece', 45], ['wash_iron', 'Wash & iron', 'kg', 89]] },
  { owner: 2, kind: 'hotel', name: 'The Banyan Residency', about: 'Hotel-grade wash for linen, uniforms and guest clothes.', address: 'Domlur Layout', lat: 12.9611, lng: 77.6387, turnaround_hours: 48, express: 1, express_hours: 12, express_pct: 50, min_order: 49900, open_time: '08:00', close_time: '21:00', stars: [35, 8],
    items: [['hotel_linen', 'Bed sheet', 'piece', 28], ['hotel_linen', 'Pillow cover', 'piece', 9], ['hotel_linen', 'Bath towel', 'piece', 18], ['hotel_linen', 'Table cloth', 'piece', 45], ['home', 'Curtain, per panel', 'piece', 120], ['wash_fold', 'Uniforms, wash & fold', 'kg', 95]] },
  { owner: 1, kind: 'laundry', name: 'Sole & Stitch Care', about: 'Shoes, bags and delicate pieces cleaned by hand.', address: 'HAL 2nd Stage', lat: 12.9663, lng: 77.6462, turnaround_hours: 72, express: 0, min_order: 0, stars: [24, 5],
    items: [['shoes', 'Sneakers', 'piece', 299], ['shoes', 'Leather shoes', 'piece', 399], ['shoes', 'Handbag', 'piece', 499], ['dry_clean', 'Leather jacket', 'piece', 899]] },
];

/** `history` adds two weeks of made-up past orders, so charts, best sellers and reviews are not empty. */
export function seedDemo({ db, now, tz }, { history = false } = {}) {
  if (db.get('SELECT 1 FROM users')) return;
  db.tx(() => {
    const users = PEOPLE.map((p) => db.insert('users', { ...p, referral_code: code(6), created_at: now() }));
    db.insert('addresses', { user_id: users[0], label: 'Home', house: '204, Lake View Apartments', area: '5th Cross, Indiranagar', landmark: 'Opposite the park', lat: 12.9719, lng: 77.6412, is_default: 1 });
    db.run('UPDATE users SET wallet = 25000 WHERE id = ?', users[0]);
    db.insert('wallet_ledger', { user_id: users[0], amount: 25000, note: 'Welcome money (demo)', at: now() });
    const shopIds = SHOPS.map(({ owner, items, stars, ...s }) => {
      const id = db.insert('shops', {
        open_time: '08:00', close_time: '21:00', ...s, owner_id: users[owner], phone: PEOPLE[owner].phone, status: 'approved',
        bank_name: PEOPLE[owner].name, bank_account: '000111222333', bank_ifsc: 'DEMO0000001', rating_sum: stars[0], rating_count: stars[1], created_at: now(),
      });
      for (const [category, name, unit, price] of items) db.insert('services', { shop_id: id, category, name, unit, price: price * 100 });
      return id;
    });
    for (const [i, vehicle_no] of [[3, 'KA03AB1234'], [4, 'KA05CD5678']]) {
      db.insert('drivers', {
        user_id: users[i], city: 'Bengaluru', vehicle: 'bike', vehicle_no, status: 'approved', lat: 12.9735, lng: 77.6395, rating_sum: 47, rating_count: 10,
        bank_name: PEOPLE[i].name, bank_account: '000444555666', bank_ifsc: 'DEMO0000001', emergency_name: 'Family', emergency_phone: '9000000099', created_at: now(),
      });
    }
    const coupon = (c) => db.insert('coupons', { per_user: 1, ends_at: now() + 90 * DAY, created_at: now(), ...c });
    coupon({ code: 'FIRST50', title: '50% off your first order, up to ₹100', kind: 'pct', value: 50, max_discount: 10000, first_order: 1 });
    coupon({ code: 'FREERIDE', title: 'Free pickup and delivery above ₹299', kind: 'delivery', value: 0, min_order: 29900, per_user: 3 });
    coupon({ code: 'BUBBLE20', shop_id: shopIds[0], title: '20% off above ₹400', kind: 'pct', value: 20, max_discount: 15000, min_order: 40000, per_user: 5 });
    coupon({ code: 'MARIGOLD75', shop_id: shopIds[1], title: 'Flat ₹75 off above ₹600', kind: 'flat', value: 7500, min_order: 60000, per_user: 5 });
    if (history) addHistory({ db, now, tz }, shopIds);
  });
}

const REVIEWS = [
  [5, 'Shirts came back crisp and on hangers.'], [5, 'Picked up on time, back the next day.'], [4, 'Good wash. One sock went missing but they found it.'], [5, 'The blanket smells fresh and feels soft again.'],
  [4, 'Clean and neatly folded.'], [5, 'My silk saree looks new.'], [3, 'Fine, but a little late.'], [5, 'Very careful with the collar stains.'], [4, 'Fair price for the weight.'], [5, 'Quick reply when I asked about a stain.'],
];
function addHistory({ db, now, tz }, shopIds) {
  // A small fixed-number generator: the demo looks the same every time.
  let n = 7;
  const next = (max) => { n = (n * 16807) % 2147483647; return n % max; };
  const settings = db.settings();
  const people = [['Nisha Patel', 12.9745, 77.6432], ['Arjun Menon', 12.9688, 77.6401], ['Fatima Sheikh', 12.9762, 77.6377], ['David Thomas', 12.9671, 77.6433], ['Kavya Reddy', 12.9731, 77.6362]].map(([name, lat, lng], i) => ({
    id: db.insert('users', { phone: `900000002${i}`, name, referral_code: code(6), created_at: now() - 30 * DAY }), lat, lng,
  }));
  const drivers = db.all('SELECT id FROM drivers ORDER BY id').map((d) => d.id);
  const today = startOfDay(now(), tz);
  for (let i = 0; i < 64; i++) {
    const shop = db.get('SELECT * FROM shops WHERE id = ?', shopIds[[0, 1, 0, 2, 1, 0, 3, 4][i % 8]]);
    const u = people[next(people.length)];
    const done = Math.min(today - (13 - Math.floor(i / 4.6)) * DAY + (10 + next(9)) * HOUR + next(60) * MIN, now() - (70 - i) * MIN);
    const services = db.all('SELECT * FROM services WHERE shop_id = ? ORDER BY id', shop.id);
    const picked = [services[next(2)], ...(next(3) ? [] : [services[2 + next(services.length - 2)]])];
    const lines = picked.map((x) => ({ x, price: x.price, qty: x.unit === 'kg' ? 3 + next(8) / 2 : 2 + next(6) }));
    const km = distanceKm(u, shop);
    const bill = priceOrder({ lines, shop, express: false, coupon: null, tip: next(3) ? 0 : 2000, settings, platformFee: settings.platformFee, delivery: deliveryFee({ km, isMember: false, subtotal: 0, settings }) });
    const start = done - (shop.turnaround_hours + 4) * HOUR;
    const id = db.insert('orders', {
      code: code(6), user_id: u.id, shop_id: shop.id, status: 'delivered', address: JSON.stringify({ label: 'Home', house: '', area: 'Indiranagar', landmark: '', lat: u.lat, lng: u.lng }),
      distance_km: km, pickup_start: start, pickup_end: start + 2 * HOUR, deliver_by: done, estimate: bill.total, ...bill, billed: 1, pay_method: 'online', paid: 1, paid_via: 'online', bags: 1,
      pickup_code: '0000', shop_in_code: '0000', shop_out_code: '0000', delivery_code: '0000', created_at: start - HOUR, delivered_at: done,
    });
    for (const l of lines) db.insert('order_items', { order_id: id, service_id: l.x.id, category: l.x.category, name: l.x.name, unit: l.x.unit, price: l.price, est_qty: l.qty, qty: l.qty });
    db.insert('order_events', { order_id: id, status: 'delivered', actor: 'driver', at: done });
    db.insert('shop_ledger', { shop_id: shop.id, kind: 'order', amount: bill.shop_earning, order_id: id, note: 'Past order', at: done });
    const driver = drivers[next(drivers.length)];
    for (const [leg, at] of [['pickup', start + HOUR], ['delivery', done]]) {
      const fare = driverFare(km, settings);
      db.insert('trips', { order_id: id, leg, status: 'completed', driver_id: driver, distance_km: km, fare, dispatch_at: at - HOUR, created_at: at - HOUR, assigned_at: at - HOUR / 2, completed_at: at });
      db.insert('driver_ledger', { driver_id: driver, kind: 'trip', amount: fare, order_id: id, note: leg === 'pickup' ? 'Pickup' : 'Delivery', at });
    }
    if (bill.tip) db.insert('driver_ledger', { driver_id: driver, kind: 'tip', amount: bill.tip, order_id: id, note: 'Tip', at: done });
    if (i % 3 === 0) {
      const [stars, comment] = REVIEWS[(i / 3) % REVIEWS.length];
      db.insert('reviews', { order_id: id, user_id: u.id, shop_id: shop.id, driver_id: driver, shop_stars: stars, driver_stars: 5, comment, at: done + HOUR });
      db.run('UPDATE shops SET rating_sum = rating_sum + ?, rating_count = rating_count + 1 WHERE id = ?', stars, shop.id);
    }
  }
  // Money earned more than a week ago has already been paid out.
  const week = today - 7 * DAY;
  for (const [kind, table, col, ids] of [['shop', 'shop_ledger', 'shop_id', shopIds], ['driver', 'driver_ledger', 'driver_id', drivers]]) {
    for (const ref of ids) {
      const amount = db.get(`SELECT COALESCE(SUM(amount), 0) n FROM ${table} WHERE ${col} = ? AND at < ?`, ref, week).n;
      if (!amount) continue;
      const id = db.insert('payouts', { kind, ref_id: ref, amount, status: 'paid', utr: `DEMO${1000 + ref}`, created_at: week, paid_at: week });
      db.insert(table, { [col]: ref, kind: 'payout', amount: -amount, note: `Payout ${id}`, at: week });
    }
  }
  db.insert('partnerships', { hotel_id: shopIds[1], laundry_id: shopIds[0], share_pct: 65, status: 'active', created_at: week });
  db.update('shops', shopIds[1], { featured_until: now() + 14 * DAY });
}
