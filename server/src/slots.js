// Opening hours and bookable time slots.

import { DAY, MIN, localParts, minutesOf, startOfDay, timeLabel } from './util.js';

const SLOT = 120; // minutes
const LEAD = 30; // a slot can be booked until this many minutes before it starts
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Open right now by the clock (whether it is taking orders is a separate switch). */
export function isOpen(shop, now, tz) {
  const p = localParts(now, tz);
  if (JSON.parse(shop.days_off).includes(p.weekday)) return false;
  return p.minutes >= minutesOf(shop.open_time) && p.minutes < minutesOf(shop.close_time);
}

export function dayLabel(t, now, tz) {
  const p = localParts(t, tz);
  if (p.date === localParts(now, tz).date) return 'Today';
  if (p.date === localParts(now + DAY, tz).date) return 'Tomorrow';
  return `${DAY_NAMES[p.weekday]} ${p.d} ${MONTHS[p.m - 1]}`;
}

export function whenLabel(t, now, tz) {
  return `${dayLabel(t, now, tz)}, ${timeLabel(localParts(t, tz).minutes)}`;
}

/** Two-hour windows inside the shop's opening hours, starting after `from`, over `days` open days. */
export function slotsFor(shop, now, tz, { from = now, days = 5 } = {}) {
  const off = JSON.parse(shop.days_off);
  const open = minutesOf(shop.open_time);
  const close = minutesOf(shop.close_time);
  const earliest = Math.max(from, now + LEAD * MIN);
  const out = [];
  for (let i = 0, used = 0; i < 21 && used < days; i++) {
    const midnight = startOfDay(from, tz, i);
    if (off.includes(localParts(midnight, tz).weekday)) continue;
    const slots = [];
    for (let m = open; m + 60 <= close; m += SLOT) {
      const end = Math.min(m + SLOT, close);
      const start = midnight + m * MIN;
      if (start < earliest) continue;
      slots.push({ start, end: midnight + end * MIN, label: `${timeLabel(m)} – ${timeLabel(end)}` });
    }
    if (slots.length) {
      out.push({ day: dayLabel(midnight, now, tz), slots });
      used++;
    }
  }
  return out;
}

/** A finish time a person can use: rounded up to the half hour, and never while the shop is closed. */
export function workingTime(shop, t, tz) {
  const half = 30 * MIN;
  const at = Math.ceil(t / half) * half;
  if (isOpen(shop, at, tz) || localParts(at, tz).minutes === minutesOf(shop.close_time) && isOpen(shop, at - MIN, tz)) return at;
  for (let i = 0; i < 8; i++) {
    const opens = startOfDay(at, tz, i) + minutesOf(shop.open_time) * MIN;
    if (opens > at && isOpen(shop, opens, tz)) return opens + SLOT * MIN;
  }
  return at;
}

export function asapSlot(shop, now, tz) {
  if (!isOpen(shop, now, tz)) return null;
  const left = minutesOf(shop.close_time) - localParts(now, tz).minutes;
  if (left < 60) return null;
  return { start: now, end: now + 45 * MIN, label: 'Now, within 45 min' };
}

export function findSlot(days, start) {
  for (const d of days) for (const s of d.slots) if (s.start === start) return s;
  return null;
}
