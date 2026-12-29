// Everything that tells a person something: live screen refresh (WebSocket), the in-app
// notification list, phone push (Expo) and login codes by SMS (MSG91).

import { WebSocketServer } from 'ws';

export function createNotifier({ db, config, logger, now, fetchImpl = fetch }) {
  const sockets = new Map(); // key ("customer:12", "driver:7", "admin") -> Set of sockets
  const key = (app, userId) => (app === 'admin' ? 'admin' : `${app}:${userId}`);

  /** Tell open screens of this person to reload. */
  function touch(app, userId, what = 'any') {
    for (const ws of sockets.get(key(app, userId)) || []) {
      if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'changed', what }));
    }
  }

  function send(app, userId, { title, body, link = '' }) {
    db.insert('notifications', { user_id: userId, app, title, body, link, at: now() });
    touch(app, userId);
    push(app, userId, { title, body, link });
  }

  function push(app, userId, { title, body, link }) {
    const tokens = db.all('SELECT token FROM push_tokens WHERE user_id = ? AND app = ?', userId, app).map((r) => r.token);
    if (!tokens.length) return;
    const messages = tokens.map((to) => ({ to, title, body, data: { link }, sound: 'default', priority: 'high', channelId: 'orders' }));
    fetchImpl('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(10_000),
    })
      .then((r) => r.json())
      .then(({ data = [] }) => {
        data.forEach((ticket, i) => {
          if (ticket.details?.error === 'DeviceNotRegistered') db.run('DELETE FROM push_tokens WHERE token = ?', tokens[i]);
        });
      })
      .catch((e) => logger.warn(`Push failed: ${e.message}`));
  }

  async function sendOtp(phone, otp) {
    if (config.demo) return;
    if (!config.msg91.authKey || !config.msg91.templateId) throw new Error('SMS is not set up: MSG91_AUTH_KEY and MSG91_TEMPLATE_ID are empty.');
    const q = new URLSearchParams({ template_id: config.msg91.templateId, mobile: `91${phone}`, otp });
    const res = await fetchImpl(`https://api.msg91.com/api/v5/otp?${q}`, {
      method: 'POST',
      headers: { authkey: config.msg91.authKey, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || out.type !== 'success') throw new Error(`MSG91 refused the message: ${out.message || res.status}`);
  }

  /** `identify(token)` returns { app, userId } or null. */
  function attach(server, identify) {
    const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
    wss.on('connection', (ws) => {
      let k = null;
      const timer = setTimeout(() => k || ws.close(4001, 'Login needed'), 10_000);
      ws.on('error', () => {});
      ws.on('message', (raw) => {
        if (k) return;
        let who = null;
        try { who = identify(JSON.parse(raw).token); } catch { /* not JSON */ }
        if (!who) return ws.close(4001, 'Login needed');
        k = key(who.app, who.userId);
        if (!sockets.has(k)) sockets.set(k, new Set());
        sockets.get(k).add(ws);
        ws.send('{"type":"ready"}');
      });
      ws.on('close', () => {
        clearTimeout(timer);
        sockets.get(k)?.delete(ws);
        if (!sockets.get(k)?.size) sockets.delete(k);
      });
    });
    const beat = setInterval(() => wss.clients.forEach((ws) => ws.ping()), 30_000);
    beat.unref();
    return () => { clearInterval(beat); wss.clients.forEach((ws) => ws.terminate()); wss.close(); };
  }

  return { touch, send, sendOtp, attach };
}
