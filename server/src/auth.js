// Login by phone number and one-time code; admin login by password.

import { DAY, HttpError, MIN, bad, code, digits, oneOf, phone as readPhone, sha256, str, token } from './util.js';

const SESSION = 90 * DAY;
const ADMIN_SESSION = 1 * DAY;

export function createAuth({ db, config, notify, now, logger }) {
  // Counts tries per address, for codes and for the admin password.
  const hits = new Map();
  function limit(bucket, max, windowMs) {
    const t = now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until < t) hits.delete(k);
    const h = hits.get(bucket);
    if (!h || h.until < t) return void hits.set(bucket, { n: 1, until: t + windowMs });
    if (++h.n > max) throw new HttpError(429, 'Too many tries. Please wait a few minutes.');
  }

  async function sendCode(rawPhone, ip) {
    const phone = readPhone(rawPhone);
    limit(`otp:${ip}`, 20, 15 * MIN);
    const t = now();
    const old = db.get('SELECT * FROM otps WHERE phone = ?', phone);
    if (old && t - old.sent_at < 30_000) throw new HttpError(429, 'A code was just sent. Wait 30 seconds before asking again.');
    const fresh = !old || t - old.window_start > 60 * MIN;
    if (!fresh && old.sent_count >= 5) throw new HttpError(429, 'Too many codes for this number. Try again in an hour.');
    const otp = digits(6);
    db.run(
      `INSERT INTO otps (phone, code_hash, expires_at, attempts, sent_at, sent_count, window_start) VALUES (?, ?, ?, 0, ?, 1, ?)
       ON CONFLICT(phone) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0,
         sent_at = excluded.sent_at, sent_count = ?, window_start = ?`,
      phone, sha256(`${phone}:${otp}`), t + 10 * MIN, t, t, fresh ? 1 : old.sent_count + 1, fresh ? t : old.window_start,
    );
    try {
      await notify.sendOtp(phone, otp);
    } catch (e) {
      logger.error(e.message);
      throw new HttpError(503, 'We could not send the SMS right now. Please try again later.');
    }
    return config.demo ? { demoCode: otp } : {};
  }

  function verify({ phone: rawPhone, code: given, app }, ip) {
    const phone = readPhone(rawPhone);
    oneOf(app, 'App', ['customer', 'driver']);
    limit(`verify:${ip}`, 40, 15 * MIN);
    const row = db.get('SELECT * FROM otps WHERE phone = ?', phone);
    if (!row || row.expires_at < now()) throw bad('This code has expired. Ask for a new one.');
    if (row.attempts >= 5) throw new HttpError(429, 'Too many wrong codes. Ask for a new one.');
    if (sha256(`${phone}:${String(given || '').trim()}`) !== row.code_hash) {
      db.run('UPDATE otps SET attempts = attempts + 1 WHERE phone = ?', phone);
      throw bad('That code is not right.');
    }
    db.run('UPDATE otps SET expires_at = 0 WHERE phone = ?', phone);
    let user = db.get('SELECT * FROM users WHERE phone = ?', phone);
    if (!user) {
      let ref;
      do ref = code(6); while (db.get('SELECT 1 FROM users WHERE referral_code = ?', ref));
      const id = db.insert('users', { phone, referral_code: ref, created_at: now() });
      user = db.get('SELECT * FROM users WHERE id = ?', id);
    }
    if (user.blocked) throw new HttpError(403, 'This account is blocked. Please contact support.');
    return { token: open(user.id, app, SESSION), needsName: !user.name };
  }

  function open(userId, app, life) {
    const t = token();
    db.run('INSERT INTO sessions (token_hash, user_id, app, created_at, expires_at) VALUES (?, ?, ?, ?, ?)', sha256(t), userId, app, now(), now() + life);
    return t;
  }

  function adminLogin(password, ip) {
    if (!config.adminPassword) throw new HttpError(503, 'Set ADMIN_PASSWORD in the .env file first.');
    limit(`admin:${ip}`, 8, 15 * MIN);
    if (sha256(str(password, 'Password', { max: 500 })) !== sha256(config.adminPassword)) throw new HttpError(401, 'Wrong password.');
    return open(null, 'admin', ADMIN_SESSION);
  }

  /** token -> { app, userId } or null */
  function identify(raw) {
    if (!raw) return null;
    const s = db.get('SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?', sha256(raw), now());
    if (!s) return null;
    if (s.app !== 'admin' && db.get('SELECT blocked FROM users WHERE id = ?', s.user_id)?.blocked) return null;
    return { app: s.app, userId: s.user_id };
  }
  const bearer = (req) => (req.headers.authorization || '').replace(/^Bearer /, '');

  const need = (app) => (req, res, next) => {
    const who = identify(bearer(req));
    if (!who || (app === 'any' ? who.app === 'admin' : who.app !== app)) return next(new HttpError(401, 'Please log in.'));
    req.app_ = who.app;
    if (who.userId) req.user = db.get('SELECT * FROM users WHERE id = ?', who.userId);
    next();
  };
  const logout = (req) => db.run('DELETE FROM sessions WHERE token_hash = ?', sha256(bearer(req)));

  return { sendCode, verify, adminLogin, identify, need, logout };
}
