// SQLite storage (Node's built-in node:sqlite, nothing to compile).
// Money is stored in paise and times as epoch milliseconds.

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, phone TEXT UNIQUE, name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
  wallet INTEGER NOT NULL DEFAULT 0, member_until INTEGER NOT NULL DEFAULT 0,
  referral_code TEXT NOT NULL UNIQUE, referred_by INTEGER REFERENCES users(id),
  referral_paid INTEGER NOT NULL DEFAULT 0, driver_referral_paid INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id), app TEXT NOT NULL,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS otps (
  phone TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0, sent_at INTEGER NOT NULL, sent_count INTEGER NOT NULL DEFAULT 1,
  window_start INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS push_tokens (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), app TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id), kind TEXT NOT NULL, mime TEXT NOT NULL,
  size INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), label TEXT NOT NULL, house TEXT NOT NULL,
  area TEXT NOT NULL, landmark TEXT NOT NULL DEFAULT '', lat REAL NOT NULL, lng REAL NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS shops (
  id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id), kind TEXT NOT NULL,
  name TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
  lat REAL, lng REAL, photo TEXT, open_time TEXT NOT NULL DEFAULT '09:00', close_time TEXT NOT NULL DEFAULT '20:00',
  days_off TEXT NOT NULL DEFAULT '[]', gstin TEXT NOT NULL DEFAULT '', doc_id TEXT, doc_licence TEXT,
  bank_name TEXT NOT NULL DEFAULT '', bank_account TEXT NOT NULL DEFAULT '', bank_ifsc TEXT NOT NULL DEFAULT '',
  min_order INTEGER NOT NULL DEFAULT 0, turnaround_hours INTEGER NOT NULL DEFAULT 48,
  express INTEGER NOT NULL DEFAULT 0, express_hours INTEGER NOT NULL DEFAULT 12, express_pct INTEGER NOT NULL DEFAULT 50,
  status TEXT NOT NULL DEFAULT 'draft', reject_reason TEXT NOT NULL DEFAULT '', accepting INTEGER NOT NULL DEFAULT 1,
  rating_sum INTEGER NOT NULL DEFAULT 0, rating_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shops_owner ON shops(owner_id);
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY, shop_id INTEGER NOT NULL REFERENCES shops(id), category TEXT NOT NULL, name TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '', unit TEXT NOT NULL, price INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_services_shop ON services(shop_id);

CREATE TABLE IF NOT EXISTS drivers (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id), city TEXT NOT NULL DEFAULT '',
  vehicle TEXT NOT NULL DEFAULT 'bike', vehicle_no TEXT NOT NULL DEFAULT '', licence_no TEXT NOT NULL DEFAULT '',
  pan TEXT NOT NULL DEFAULT '', aadhaar_last4 TEXT NOT NULL DEFAULT '',
  photo TEXT, doc_aadhaar TEXT, doc_pan TEXT, doc_licence TEXT, doc_rc TEXT,
  bank_name TEXT NOT NULL DEFAULT '', bank_account TEXT NOT NULL DEFAULT '', bank_ifsc TEXT NOT NULL DEFAULT '',
  emergency_name TEXT NOT NULL DEFAULT '', emergency_phone TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft', reject_reason TEXT NOT NULL DEFAULT '', online INTEGER NOT NULL DEFAULT 0,
  lat REAL, lng REAL, located_at INTEGER NOT NULL DEFAULT 0,
  rating_sum INTEGER NOT NULL DEFAULT 0, rating_count INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE, shop_id INTEGER REFERENCES shops(id),
  title TEXT NOT NULL, kind TEXT NOT NULL, value INTEGER NOT NULL, max_discount INTEGER NOT NULL DEFAULT 0,
  min_order INTEGER NOT NULL DEFAULT 0, first_order INTEGER NOT NULL DEFAULT 0, per_user INTEGER NOT NULL DEFAULT 1,
  usage_limit INTEGER NOT NULL DEFAULT 0, ends_at INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, user_id INTEGER NOT NULL REFERENCES users(id),
  shop_id INTEGER NOT NULL REFERENCES shops(id), status TEXT NOT NULL, stage TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL, distance_km REAL NOT NULL, express INTEGER NOT NULL DEFAULT 0,
  asap INTEGER NOT NULL DEFAULT 0, pickup_start INTEGER NOT NULL, pickup_end INTEGER NOT NULL,
  deliver_start INTEGER, deliver_by INTEGER NOT NULL,
  prefs TEXT NOT NULL DEFAULT '{}', note TEXT NOT NULL DEFAULT '',
  estimate INTEGER NOT NULL, subtotal INTEGER NOT NULL, express_fee INTEGER NOT NULL, discount INTEGER NOT NULL,
  coupon_id INTEGER REFERENCES coupons(id), shop_discount INTEGER NOT NULL DEFAULT 0,
  delivery_fee INTEGER NOT NULL, platform_fee INTEGER NOT NULL, tax INTEGER NOT NULL, tip INTEGER NOT NULL,
  rounding INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL, commission INTEGER NOT NULL, shop_earning INTEGER NOT NULL,
  billed INTEGER NOT NULL DEFAULT 0, unwashed INTEGER NOT NULL DEFAULT 0, weigh_note TEXT NOT NULL DEFAULT '', weigh_photo TEXT,
  pay_method TEXT NOT NULL, paid INTEGER NOT NULL DEFAULT 0, paid_via TEXT NOT NULL DEFAULT '', refunded INTEGER NOT NULL DEFAULT 0,
  bags INTEGER NOT NULL DEFAULT 0,
  pickup_code TEXT NOT NULL, shop_in_code TEXT NOT NULL, shop_out_code TEXT NOT NULL, delivery_code TEXT NOT NULL,
  cancel_reason TEXT NOT NULL DEFAULT '', cancelled_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL, delivered_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, id);
CREATE INDEX IF NOT EXISTS idx_orders_shop ON orders(shop_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), service_id INTEGER NOT NULL,
  category TEXT NOT NULL, name TEXT NOT NULL, unit TEXT NOT NULL, price INTEGER NOT NULL,
  est_qty REAL NOT NULL, qty REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);
CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), status TEXT NOT NULL,
  actor TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_order ON order_events(order_id);
CREATE TABLE IF NOT EXISTS trips (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), leg TEXT NOT NULL, status TEXT NOT NULL,
  driver_id INTEGER REFERENCES drivers(id), distance_km REAL NOT NULL, fare INTEGER NOT NULL, bonus INTEGER NOT NULL DEFAULT 0,
  dispatch_at INTEGER NOT NULL, offer_expires INTEGER NOT NULL DEFAULT 0, passed TEXT NOT NULL DEFAULT '[]',
  passed_reset_at INTEGER NOT NULL DEFAULT 0, photo TEXT, code_attempts INTEGER NOT NULL DEFAULT 0,
  code_locked_until INTEGER NOT NULL DEFAULT 0, alerted INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, assigned_at INTEGER, collected_at INTEGER, completed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_trips_order ON trips(order_id);
CREATE INDEX IF NOT EXISTS idx_trips_driver ON trips(driver_id, status);
CREATE INDEX IF NOT EXISTS idx_trips_status ON trips(status);

CREATE TABLE IF NOT EXISTS driver_ledger (
  id INTEGER PRIMARY KEY, driver_id INTEGER NOT NULL REFERENCES drivers(id), kind TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0, cash INTEGER NOT NULL DEFAULT 0,
  order_id INTEGER, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dledger ON driver_ledger(driver_id, at);
CREATE TABLE IF NOT EXISTS shop_ledger (
  id INTEGER PRIMARY KEY, shop_id INTEGER NOT NULL REFERENCES shops(id), kind TEXT NOT NULL,
  amount INTEGER NOT NULL, order_id INTEGER, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sledger ON shop_ledger(shop_id, at);
CREATE TABLE IF NOT EXISTS wallet_ledger (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), amount INTEGER NOT NULL,
  note TEXT NOT NULL, order_id INTEGER, at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wledger ON wallet_ledger(user_id, id);
CREATE TABLE IF NOT EXISTS payouts (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, ref_id INTEGER NOT NULL, amount INTEGER NOT NULL, cash_kept INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL, utr TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, paid_at INTEGER
);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), purpose TEXT NOT NULL, ref_id INTEGER NOT NULL,
  amount INTEGER NOT NULL, status TEXT NOT NULL, provider TEXT NOT NULL, provider_order TEXT NOT NULL DEFAULT '',
  provider_payment TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, paid_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_payments_provider ON payments(provider_order);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id), user_id INTEGER NOT NULL,
  shop_id INTEGER NOT NULL, driver_id INTEGER, shop_stars INTEGER NOT NULL, driver_stars INTEGER,
  comment TEXT NOT NULL DEFAULT '', reply TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_shop ON reviews(shop_id, id);
CREATE TABLE IF NOT EXISTS favourites (
  user_id INTEGER NOT NULL, shop_id INTEGER NOT NULL, PRIMARY KEY (user_id, shop_id)
);
CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), channel TEXT NOT NULL,
  sender TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chats ON chats(order_id, channel, id);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), role TEXT NOT NULL, order_id INTEGER,
  topic TEXT NOT NULL, status TEXT NOT NULL, urgent INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ticket_messages (
  id INTEGER PRIMARY KEY, ticket_id INTEGER NOT NULL REFERENCES tickets(id), sender TEXT NOT NULL,
  text TEXT NOT NULL, photo TEXT, at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), app TEXT NOT NULL,
  title TEXT NOT NULL, body TEXT NOT NULL, link TEXT NOT NULL DEFAULT '', read INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications ON notifications(user_id, app, id);

-- A pickup that books itself again every week or two.
CREATE TABLE IF NOT EXISTS schedules (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), shop_id INTEGER NOT NULL REFERENCES shops(id),
  body TEXT NOT NULL, every_days INTEGER NOT NULL, next_at INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1,
  last_note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_schedules_next ON schedules(active, next_at);
-- A hotel that takes orders and a laundry that does the washing for it.
CREATE TABLE IF NOT EXISTS partnerships (
  id INTEGER PRIMARY KEY, hotel_id INTEGER NOT NULL REFERENCES shops(id), laundry_id INTEGER NOT NULL REFERENCES shops(id),
  share_pct INTEGER NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, UNIQUE (hotel_id, laundry_id)
);
`;

// Columns that came after the first version, added to older databases when the server starts.
const ADDED = [
  ['services', 'photo', 'TEXT'],
  ['shops', 'auto_accept', 'INTEGER NOT NULL DEFAULT 0'],
  ['shops', 'featured_until', 'INTEGER NOT NULL DEFAULT 0'],
  ['orders', 'hidden', 'INTEGER NOT NULL DEFAULT 0'],
  ['orders', 'door', "TEXT NOT NULL DEFAULT '[]'"],
  ['orders', 'work_shop_id', 'INTEGER'], // the partner laundry that washes it, when it is not the shop itself
  ['orders', 'work_share_pct', 'INTEGER NOT NULL DEFAULT 0'],
];

// Everything the operator can change on the admin Settings page.
export const DEFAULT_SETTINGS = {
  supportPhone: '',
  radiusKm: 10, // how far from the customer a shop may be
  commissionPct: 15, // our share of the laundry charge
  gstPct: 18, // added only for shops that gave a GST number
  platformFee: 500,
  deliveryBase: 3000, // covers pickup + return for the first deliveryBaseKm
  deliveryBaseKm: 2,
  deliveryPerKm: 800,
  billTolerancePct: 10, // a final bill above estimate by more than this needs the customer's OK
  acceptMinutes: 15, // shop must accept within this time
  dispatchLeadMinutes: 20, // look for a driver this long before the slot
  offerSeconds: 40,
  driverRadiusKm: 12,
  maxTripsPerDriver: 1,
  driverBase: 2000,
  driverPerKm: 700,
  peakFrom: '18:00',
  peakTo: '21:00',
  peakBonus: 1000,
  dailyTargets: [{ trips: 6, bonus: 6000 }, { trips: 12, bonus: 15000 }],
  driverCashLimit: 300000,
  driverReferralBonus: 50000,
  driverReferralTrips: 20,
  referralReward: 5000,
  memberPrice: 9900,
  memberDays: 30,
  memberMinOrder: 19900,
  adPricePerDay: 9900, // a shop's place at the top of the list, taken from its earnings
};

export function openDb(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  raw.exec(SCHEMA);
  for (const [table, column, type] of ADDED) {
    if (!raw.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column)) raw.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
  raw.exec('CREATE INDEX IF NOT EXISTS idx_orders_work ON orders(work_shop_id, status); CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);');
  const cache = new Map();
  const stmt = (sql) => {
    if (!cache.has(sql)) cache.set(sql, raw.prepare(sql));
    return cache.get(sql);
  };
  let depth = 0;
  const db = {
    get: (sql, ...args) => stmt(sql).get(...args),
    all: (sql, ...args) => stmt(sql).all(...args),
    run: (sql, ...args) => stmt(sql).run(...args),
    insert(table, row) {
      const keys = Object.keys(row);
      const sql = `INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`;
      return Number(stmt(sql).run(...Object.values(row)).lastInsertRowid);
    },
    update(table, id, row) {
      const keys = Object.keys(row);
      if (!keys.length) return;
      stmt(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(row), id);
    },
    /** Runs fn in one transaction; everything rolls back if it throws. Nested calls join the outer one. */
    tx(fn) {
      if (depth) return fn();
      raw.exec('BEGIN IMMEDIATE');
      depth = 1;
      try {
        const out = fn();
        raw.exec('COMMIT');
        return out;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        depth = 0;
      }
    },
    close: () => raw.close(),
  };

  let settings = null;
  db.settings = () => {
    if (!settings) {
      settings = { ...DEFAULT_SETTINGS };
      for (const r of db.all('SELECT key, value FROM settings')) if (r.key in DEFAULT_SETTINGS) settings[r.key] = JSON.parse(r.value);
    }
    return settings;
  };
  db.saveSettings = (patch) => {
    db.tx(() => {
      for (const [k, v] of Object.entries(patch)) {
        db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', k, JSON.stringify(v));
      }
    });
    settings = null;
  };
  return db;
}
