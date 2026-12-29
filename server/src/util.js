// Small helpers shared by every module: errors, input checks, ids, distance and local time.

import { createHash, randomBytes, randomInt } from 'node:crypto';

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const bad = (message, code) => new HttpError(400, message, code);
export const denied = (message = 'You do not have access to this.') => new HttpError(403, message);
export const missing = (what = 'That') => new HttpError(404, `${what} was not found.`);
export const conflict = (message, code) => new HttpError(409, message, code);

// --- input checks -------------------------------------------------------
export function str(value, name, { min = 0, max = 200 } = {}) {
  const s = value === undefined || value === null ? '' : String(value).trim();
  if (s.length < min) throw bad(min === 1 ? `${name} is required.` : `${name} is too short.`);
  if (s.length > max) throw bad(`${name} is too long (${max} characters at most).`);
  return s;
}
export function num(value, name, { min = -Infinity, max = Infinity, integer = false } = {}) {
  const n = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
  if (!Number.isFinite(n)) throw bad(`${name} must be a number.`);
  if (integer && !Number.isInteger(n)) throw bad(`${name} must be a whole number.`);
  if (n < min) throw bad(`${name} must be at least ${min}.`);
  if (n > max) throw bad(`${name} must be at most ${max}.`);
  return n;
}
export function oneOf(value, name, options) {
  if (!options.includes(value)) throw bad(`${name} must be one of: ${options.join(', ')}.`);
  return value;
}
/** Indian mobile number in any common form -> 10 digits. */
export function phone(value) {
  let d = String(value ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (!/^[6-9]\d{9}$/.test(d)) throw bad('Enter a 10-digit mobile number.');
  return d;
}
export function clock(value, name) {
  const s = String(value ?? '');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw bad(`${name} must look like 09:00.`);
  return s;
}
export const minutesOf = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// --- ids and secrets ----------------------------------------------------
export const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');
export const token = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const digits = (n) => String(randomInt(0, 10 ** n)).padStart(n, '0');
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const code = (n) => Array.from({ length: n }, () => LETTERS[randomInt(LETTERS.length)]).join('');

// --- money: everything is stored in paise ---------------------------------
export const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// --- distance -------------------------------------------------------------
const ROAD_FACTOR = 1.3; // straight line -> rough road distance
export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)) * ROAD_FACTOR;
}
export const etaMinutes = (km) => Math.max(3, Math.round(km * 3 + 2));

// --- local time -----------------------------------------------------------
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

const formatters = new Map();
export function localParts(t, tz) {
  if (!formatters.has(tz)) {
    formatters.set(tz, new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
      weekday: 'short', hourCycle: 'h23',
    }));
  }
  const p = Object.fromEntries(formatters.get(tz).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return {
    y: Number(p.year), m: Number(p.month), d: Number(p.day),
    minutes: Number(p.hour) * 60 + Number(p.minute),
    weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday),
    date: `${p.year}-${p.month}-${p.day}`,
  };
}
/** Epoch ms of local midnight, `addDays` after the day that holds `t`. */
export function startOfDay(t, tz, addDays = 0) {
  const p = localParts(t, tz);
  const utcGuess = Date.UTC(p.y, p.m - 1, p.d + addDays);
  const seen = localParts(utcGuess, tz);
  const offset = Date.UTC(seen.y, seen.m - 1, seen.d) + seen.minutes * MIN - utcGuess;
  return utcGuess - offset;
}
/** The seven days ending today, or ending `back` weeks ago. */
export function weekOf(t, tz, back = 0) {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const days = Array.from({ length: 7 }, (_, i) => {
    const from = startOfDay(t, tz, i - 6 - back * 7);
    const p = localParts(from, tz);
    return { from, to: startOfDay(t, tz, i - 5 - back * 7), short: DAYS[p.weekday], label: `${p.d} ${MONTHS[p.m - 1]}` };
  });
  return { back, days, title: back ? `${days[0].label} – ${days[6].label}` : 'Last 7 days' };
}
export function timeLabel(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}
