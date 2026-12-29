// Sample shops, people and offers for demo mode. All names and numbers are made up.

import { DAY, code } from './util.js';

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

export function seedDemo({ db, now }) {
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
  });
}
