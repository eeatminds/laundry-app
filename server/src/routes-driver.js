// What a driver can do: sign up with documents, go online, take trips, see money.

import express from 'express';
import { bank } from './routes-shop.js';
import { ON_TRIP } from './dispatch.js';
import { DAY, HOUR, HttpError, bad, conflict, distanceKm, num, oneOf, phone, startOfDay, str, weekOf } from './util.js';

const DOCS = ['photo', 'doc_aadhaar', 'doc_pan', 'doc_licence', 'doc_rc'];

export function driverRoutes(ctx) {
  const { db, auth, config, dispatch, views, files, money, now, notify, tz } = ctx;
  const r = express.Router();
  r.use(auth.need('driver'));
  r.use((req, res, next) => {
    req.driver = db.get('SELECT * FROM drivers WHERE user_id = ?', req.user.id);
    if (!req.driver) {
      const id = db.insert('drivers', { user_id: req.user.id, created_at: now() });
      req.driver = db.get('SELECT * FROM drivers WHERE id = ?', id);
    }
    next();
  });
  const fresh = (req) => db.get('SELECT * FROM drivers WHERE id = ?', req.driver.id);
  const show = (req, res) => res.json(views.driver(fresh(req)));
  const working = (req, res, next) => next(req.driver.status === 'approved' ? undefined : new HttpError(403, 'Your account is not approved yet.'));

  r.get('/', show);
  r.put('/', (req, res) => {
    const b = req.body;
    const p = {};
    const put = (key, col, read) => { if (b[key] !== undefined) p[col] = read(b[key]); };
    put('city', 'city', (v) => str(v, 'City', { min: 2, max: 60 }));
    put('vehicle', 'vehicle', (v) => oneOf(v, 'Vehicle', ['bike', 'scooter', 'electric', 'cycle', 'auto', 'van']));
    put('vehicleNo', 'vehicle_no', (v) => str(v, 'Vehicle number', { max: 15 }).toUpperCase());
    put('licenceNo', 'licence_no', (v) => str(v, 'Licence number', { max: 20 }).toUpperCase());
    put('pan', 'pan', (v) => {
      const s = str(v, 'PAN', { max: 10 }).toUpperCase();
      if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(s)) throw bad('The PAN should look like ABCDE1234F.');
      return s;
    });
    put('aadhaarLast4', 'aadhaar_last4', (v) => {
      const s = str(v, 'Aadhaar', { max: 4 });
      if (!/^\d{4}$/.test(s)) throw bad('Enter only the last 4 digits of the Aadhaar number.');
      return s;
    });
    put('bankName', 'bank_name', (v) => str(v, 'Account holder', { min: 2, max: 80 }));
    put('bankAccount', 'bank_account', bank.readAccount);
    put('bankIfsc', 'bank_ifsc', bank.readIfsc);
    put('emergencyName', 'emergency_name', (v) => str(v, 'Emergency contact', { min: 2, max: 60 }));
    put('emergencyPhone', 'emergency_phone', phone);
    for (const k of DOCS) put(k, k, (v) => files.claim(v, req.user.id));
    const d = req.driver;
    if (d.status === 'approved' && Object.keys(p).some((k) => !k.startsWith('emergency') && p[k] !== d[k])) {
      if (db.get(`SELECT 1 FROM trips WHERE driver_id = ? AND status IN ${ON_TRIP}`, d.id)) throw conflict('Finish your running trip before changing these details.');
      Object.assign(p, { status: 'pending', online: 0 });
      notify.touch('admin');
    }
    db.update('drivers', d.id, p);
    show(req, res);
  });
  r.post('/submit', (req, res) => {
    const d = req.driver;
    if (!['draft', 'rejected'].includes(d.status)) throw conflict('Your details have already been sent.');
    const motor = d.vehicle !== 'cycle';
    const need = [
      [req.user.name, 'your name'], [d.city, 'city'], [d.photo, 'your photo'], [d.aadhaar_last4 && d.doc_aadhaar, 'Aadhaar'], [d.pan && d.doc_pan, 'PAN card'],
      [!motor || (d.licence_no && d.doc_licence), 'driving licence'], [!motor || (d.vehicle_no && d.doc_rc), 'vehicle number and RC'],
      [d.bank_account && d.bank_ifsc && d.bank_name, 'bank details'], [d.emergency_phone && d.emergency_name, 'emergency contact'],
    ];
    const gaps = need.filter(([ok]) => !ok).map(([, label]) => label);
    if (gaps.length) throw bad(`Still missing: ${gaps.join(', ')}.`);
    db.update('drivers', d.id, { status: 'pending', reject_reason: '' });
    notify.touch('admin');
    show(req, res);
  });

  // --- working -----------------------------------------------------------------------
  const point = (b) => ({ lat: num(b.lat, 'Location', { min: -90, max: 90 }), lng: num(b.lng, 'Location', { min: -180, max: 180 }), located_at: now() });
  /** In the demo, a driver with no shop around is put among the sample shops. So a real phone works in any city. */
  const place = (b) => {
    const p = point(b);
    if (!config.demoPoint) return p;
    const reach = db.settings().driverRadiusKm;
    const near = db.all("SELECT lat, lng FROM shops WHERE status = 'approved' AND lat IS NOT NULL").some((s) => distanceKm(p, s) <= reach);
    return near ? p : { ...p, ...config.demoPoint };
  };
  r.post('/online', working, (req, res) => {
    const d = req.driver;
    if (req.body.on) {
      db.update('drivers', d.id, { online: 1, ...place(req.body) });
      dispatch.kick();
    } else {
      if (db.get(`SELECT 1 FROM trips WHERE driver_id = ? AND status IN ${ON_TRIP}`, d.id)) throw conflict('Finish your running trip before going offline.');
      for (const t of db.all("SELECT id FROM trips WHERE driver_id = ? AND status = 'offered'", d.id)) dispatch.decline(d, t.id);
      db.update('drivers', d.id, { online: 0 });
    }
    show(req, res);
  });
  r.post('/location', working, (req, res) => {
    const d = req.driver;
    if (d.online) {
      db.update('drivers', d.id, place(req.body));
      for (const t of db.all(`SELECT o.user_id FROM trips t JOIN orders o ON o.id = t.order_id WHERE t.driver_id = ? AND t.status IN ${ON_TRIP}`, d.id)) notify.touch('customer', t.user_id, 'location');
    }
    res.json({ online: Boolean(d.online) });
  });

  const sumSince = (id, from, kinds) => db.get(`SELECT COALESCE(SUM(amount), 0) n FROM driver_ledger WHERE driver_id = ? AND at >= ? AND kind IN (${kinds.map(() => '?').join(',')})`, id, from, ...kinds).n;
  const EARN = ['trip', 'tip', 'bonus'];
  r.get('/home', (req, res) => {
    const d = req.driver;
    const s = db.settings();
    const today = startOfDay(now(), tz);
    const trips = db.all(`SELECT * FROM trips WHERE driver_id = ? AND (status = 'offered' OR status IN ${ON_TRIP}) ORDER BY id`, d.id).map(views.forDriver);
    res.json({
      driver: views.driver(d), offer: trips.find((t) => t.status === 'offered') || null, trips: trips.filter((t) => t.status !== 'offered'),
      today: { trips: dispatch.tripsToday(d), earned: sumSince(d.id, today, EARN) },
      targets: s.dailyTargets, peak: { from: s.peakFrom, to: s.peakTo, bonus: s.peakBonus, now: dispatch.peakBonus() > 0 },
      cash: { inHand: dispatch.cashInHand(d.id), limit: s.driverCashLimit },
    });
  });
  /** Where trips start: waiting now or due within two hours, and how busy each place was this week. */
  r.get('/busy', working, (req, res) => {
    const d = req.driver;
    const radius = db.settings().driverRadiusKm;
    const count = (sql, ...args) => new Map(db.all(sql, ...args).map((x) => [x.id, x.n]));
    const waiting = count("SELECT COALESCE(o.work_shop_id, o.shop_id) id, COUNT(*) n FROM trips t JOIN orders o ON o.id = t.order_id WHERE t.status IN ('searching','offered') AND t.dispatch_at <= ? GROUP BY 1", now() + 2 * HOUR);
    const recent = count('SELECT COALESCE(work_shop_id, shop_id) id, COUNT(*) n FROM orders WHERE created_at >= ? GROUP BY 1', now() - 7 * DAY);
    res.json(db.all("SELECT id, name, address, lat, lng FROM shops WHERE status = 'approved' AND lat IS NOT NULL")
      .map((s) => ({ ...s, km: d.lat == null ? null : Math.round(distanceKm(d, s) * 10) / 10, waiting: waiting.get(s.id) || 0, recent: recent.get(s.id) || 0 }))
      .filter((s) => (s.waiting || s.recent) && (s.km === null || s.km <= radius)).sort((a, b) => b.waiting - a.waiting || b.recent - a.recent).slice(0, 10));
  });
  const act = (name, fn) => r.post(`/trips/:id/${name}`, working, (req, res) => { fn(req.driver, req.params.id, req.body || {}); res.json({ ok: true }); });
  act('accept', dispatch.accept);
  act('decline', dispatch.decline);
  act('arrived', dispatch.arrived);
  act('collect', dispatch.collect);
  act('complete', dispatch.complete);
  act('release', (d, id, b) => dispatch.release(d, id, str(b.reason, 'Reason', { min: 3, max: 200 })));

  const own = (req) => {
    const t = db.get('SELECT * FROM trips WHERE id = ? AND driver_id = ?', Number(req.params.id), req.driver.id);
    if (!t) throw new HttpError(404, 'This trip is no longer yours.');
    return t;
  };
  r.get('/trips/:id', (req, res) => res.json(views.forDriver(own(req))));
  r.get('/trips', (req, res) => res.json(db.all("SELECT * FROM trips WHERE driver_id = ? AND status = 'completed' ORDER BY completed_at DESC LIMIT 100", req.driver.id).map(views.forDriver)));

  // --- money ---------------------------------------------------------------------------
  r.get('/earnings', (req, res) => {
    const d = req.driver;
    const b = money.driverBalance(d.id);
    const w = weekOf(now(), tz, num(req.query.back || 0, 'Week', { min: 0, max: 52, integer: true }));
    const days = w.days.map(({ from, to, label, short }) => ({
      label, short,
      amount: db.get("SELECT COALESCE(SUM(amount), 0) n FROM driver_ledger WHERE driver_id = ? AND at >= ? AND at < ? AND kind IN ('trip','tip','bonus')", d.id, from, to).n,
      trips: db.get("SELECT COUNT(*) n FROM trips WHERE driver_id = ? AND status = 'completed' AND completed_at >= ? AND completed_at < ?", d.id, from, to).n,
    }));
    const part = (kind) => db.get('SELECT COALESCE(SUM(amount), 0) n FROM driver_ledger WHERE driver_id = ? AND kind = ? AND at >= ? AND at < ?', d.id, kind, w.days[0].from, w.days[6].to).n;
    res.json({
      owed: b.owed, cash: b.cash, payable: Math.max(0, b.owed - b.cash), cashLimit: db.settings().driverCashLimit, days,
      title: w.title, week: { trips: part('trip'), tips: part('tip'), bonus: part('bonus') },
      ledger: db.all('SELECT id, kind, amount, cash, note, at FROM driver_ledger WHERE driver_id = ? ORDER BY id DESC LIMIT 80', d.id).map((e) => ({ ...e, when: views.when(e.at) })),
      payouts: db.all("SELECT id, amount, status, utr, created_at FROM payouts WHERE kind = 'driver' AND ref_id = ? ORDER BY id DESC LIMIT 20", d.id).map((p) => ({ ...p, when: views.when(p.created_at) })),
    });
  });
  r.post('/cashout', working, (req, res) => {
    if (db.get("SELECT 1 FROM payouts WHERE kind = 'driver' AND ref_id = ? AND status = 'pending'", req.driver.id)) throw conflict('A payout is already on its way.');
    if (!money.createPayout('driver', req.driver.id)) throw bad('There is nothing to pay out after your cash in hand.');
    notify.touch('admin');
    res.json({ ok: true });
  });
  r.post('/deposit', working, async (req, res) => {
    const cash = dispatch.cashInHand(req.driver.id);
    if (cash <= 0) throw bad('You have no cash to deposit.');
    res.json(await money.start(req.user.id, 'deposit', req.driver.id, num(req.body.amount || cash, 'Amount', { min: 100, max: cash, integer: true })));
  });

  /** Emergency: an urgent request with the last known place, on top of the 112 call the app makes. */
  r.post('/sos', (req, res) => {
    const d = req.driver;
    const place = req.body.lat ? point(req.body) : d;
    const trip = db.get(`SELECT order_id FROM trips WHERE driver_id = ? AND status IN ${ON_TRIP}`, d.id);
    db.tx(() => {
      const t = db.insert('tickets', { user_id: req.user.id, role: 'driver', order_id: trip?.order_id ?? null, topic: 'SOS: driver needs help', status: 'open', urgent: 1, created_at: now() });
      const where = place.lat == null ? 'Place not known.' : `Place: https://www.google.com/maps?q=${place.lat},${place.lng}`;
      db.insert('ticket_messages', { ticket_id: t, sender: 'user', text: `Emergency button pressed. ${where} Emergency contact: ${d.emergency_name || '-'} ${d.emergency_phone || ''}`, at: now() });
    });
    notify.touch('admin');
    res.json({ ok: true });
  });

  return r;
}
