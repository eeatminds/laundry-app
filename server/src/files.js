// Photos and documents. Files are private: they open only through a signed link that expires.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOUR, bad, denied, missing, oneOf, token } from './util.js';

const MAX = 8 * 1024 * 1024;
export const KINDS = ['shop', 'shop_doc', 'driver_doc', 'profile', 'order', 'ticket'];

/** Looks at the bytes, not at what the sender says the file is. */
function sniff(buf) {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  return null;
}

export function createFiles({ db, config, now, secret }) {
  const dir = join(config.dataDir, 'files');
  mkdirSync(dir, { recursive: true });
  const sign = (id, exp) => createHmac('sha256', secret).update(`${id}.${exp}`).digest('base64url');

  function check(id, exp, sig) {
    const good = Buffer.from(sign(id, exp));
    const given = Buffer.from(String(sig || ''));
    if (good.length !== given.length || !timingSafeEqual(good, given) || Number(exp) < now()) throw denied('This link has expired. Open it again from the app.');
  }

  return {
    save(userId, { kind, data }) {
      oneOf(kind, 'Kind', KINDS);
      const buf = Buffer.from(String(data || '').replace(/^data:[^,]*,/, ''), 'base64');
      if (!buf.length) throw bad('The file is empty.');
      if (buf.length > MAX) throw bad('The file is too big (8 MB at most).');
      const mime = sniff(buf);
      if (!mime) throw bad('Use a JPG, PNG, WebP or PDF file.');
      const id = token(18);
      writeFileSync(join(dir, id), buf);
      db.insert('files', { id, user_id: userId, kind, mime, size: buf.length, created_at: now() });
      return id;
    },
    /** Checks that a file id sent by a client belongs to that person. */
    claim(id, userId) {
      if (!id) return null;
      const f = db.get('SELECT id FROM files WHERE id = ? AND user_id = ?', String(id), userId);
      if (!f) throw denied('That photo does not belong to you.');
      return f.id;
    },
    /** Account deleted: its documents and photos go too. */
    removeAllOf(userId) {
      for (const f of db.all('SELECT id FROM files WHERE user_id = ?', userId)) rmSync(join(dir, f.id), { force: true });
      db.run('DELETE FROM files WHERE user_id = ?', userId);
    },
    url(id) {
      if (!id) return null;
      // Rounded so the link stays the same for a while and pictures can be cached.
      const exp = (Math.floor(now() / HOUR) + 7) * HOUR;
      return `/files/${id}?e=${exp}&s=${sign(id, exp)}`;
    },
    /** A private page, such as a bill, that a browser can open without logging in. */
    link(path) {
      const exp = (Math.floor(now() / HOUR) + 7) * HOUR;
      return `${path}?e=${exp}&s=${sign(path, exp)}`;
    },
    check,
    open(id, exp, sig) {
      check(id, exp, sig);
      const f = db.get('SELECT * FROM files WHERE id = ?', id);
      if (!f) throw missing('File');
      return { mime: f.mime, body: readFileSync(join(dir, f.id)) };
    },
  };
}
