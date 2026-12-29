// Wallet, online payments (Razorpay, or a test page in demo mode), membership and payouts.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { DAY, HttpError, bad, conflict, missing, rupees, token } from './util.js';

const same = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

export function createMoney(ctx) {
  const { db, config, now, notify, logger, fetchImpl = fetch } = ctx;

  const wallet = {
    add(userId, amount, note, orderId = null) {
      db.tx(() => {
        const u = db.get('SELECT wallet FROM users WHERE id = ?', userId);
        if (u.wallet + amount < 0) throw conflict('Not enough money in the wallet.', 'wallet');
        db.run('UPDATE users SET wallet = wallet + ? WHERE id = ?', amount, userId);
        db.insert('wallet_ledger', { user_id: userId, amount, note, order_id: orderId, at: now() });
      });
      notify.touch('customer', userId);
    },
  };

  // --- payments ---------------------------------------------------------------
  const provider = () => (config.razorpay.keyId && config.razorpay.keySecret ? 'razorpay' : config.demo ? 'test' : null);

  /** purpose: order | wallet | membership | deposit (driver hands in cash) */
  async function start(userId, purpose, refId, amount) {
    const p = provider();
    if (!p) throw new HttpError(503, 'Online payment is not set up yet. Please pay in cash.');
    if (amount < 100) throw bad('The smallest online payment is ₹1.');
    const id = token(24);
    let providerOrder = '';
    if (p === 'razorpay') {
      const auth = Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');
      const res = await fetchImpl('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
        body: JSON.stringify({ amount, currency: 'INR', receipt: id.slice(0, 40), notes: { purpose } }),
        signal: AbortSignal.timeout(15_000),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        logger.error(`Razorpay order failed: ${out.error?.description || res.status}`);
        throw new HttpError(502, 'The payment service did not respond. Please try again.');
      }
      providerOrder = out.id;
    }
    db.insert('payments', { id, user_id: userId, purpose, ref_id: refId, amount, status: 'created', provider: p, provider_order: providerOrder, created_at: now() });
    return { id, path: `/pay/${id}` };
  }

  /** Marks a payment as paid and does what it was for. Safe to call twice. */
  function settle(id, providerPayment = '') {
    db.tx(() => {
      const p = db.get('SELECT * FROM payments WHERE id = ?', id);
      if (!p) throw missing('Payment');
      if (p.status === 'paid') return;
      db.run("UPDATE payments SET status = 'paid', provider_payment = ?, paid_at = ? WHERE id = ?", providerPayment, now(), id);
      if (p.purpose === 'order') {
        const o = db.get('SELECT * FROM orders WHERE id = ?', p.ref_id);
        if (!o.paid && o.total === p.amount && o.status !== 'cancelled') {
          ctx.orders.markPaid(o, 'online');
          ctx.orders.touchAll(o);
        } else wallet.add(p.user_id, p.amount, `Extra payment for order ${o.code} returned`, o.id);
      } else if (p.purpose === 'wallet') {
        wallet.add(p.user_id, p.amount, 'Money added');
      } else if (p.purpose === 'membership') {
        extendMembership(p.user_id);
      } else if (p.purpose === 'deposit') {
        db.insert('driver_ledger', { driver_id: p.ref_id, kind: 'deposit', cash: -p.amount, note: 'Cash deposited online', at: now() });
        notify.touch('driver', p.user_id);
      }
    });
  }

  function confirmRazorpay(id, { razorpay_payment_id: payId, razorpay_signature: sig }) {
    const p = db.get("SELECT * FROM payments WHERE id = ? AND provider = 'razorpay'", id);
    if (!p) throw missing('Payment');
    const good = createHmac('sha256', config.razorpay.keySecret).update(`${p.provider_order}|${payId}`).digest('hex');
    if (!payId || !sig || !same(good, sig)) throw bad('The payment could not be verified.');
    settle(id, payId);
  }

  function webhook(rawBody, signature) {
    if (!config.razorpay.webhookSecret) throw new HttpError(503, 'Webhook secret is not set.');
    const good = createHmac('sha256', config.razorpay.webhookSecret).update(rawBody).digest('hex');
    if (!signature || !same(good, signature)) throw bad('Bad signature.');
    const event = JSON.parse(rawBody);
    if (!['payment.captured', 'order.paid'].includes(event.event)) return;
    const pay = event.payload.payment.entity;
    const p = db.get("SELECT * FROM payments WHERE provider_order = ? AND provider = 'razorpay'", pay.order_id);
    if (p) settle(p.id, pay.id);
  }

  // --- membership -----------------------------------------------------------------
  function extendMembership(userId) {
    const u = db.get('SELECT member_until FROM users WHERE id = ?', userId);
    const until = Math.max(now(), u.member_until) + db.settings().memberDays * DAY;
    db.run('UPDATE users SET member_until = ? WHERE id = ?', until, userId);
    notify.send('customer', userId, { title: 'Plus is on', body: `Free delivery on orders above ${rupees(db.settings().memberMinOrder)} for ${db.settings().memberDays} days.`, link: '/plus' });
  }
  function membershipFromWallet(userId) {
    db.tx(() => {
      wallet.add(userId, -db.settings().memberPrice, 'Plus membership');
      extendMembership(userId);
    });
  }

  // --- payouts -----------------------------------------------------------------------
  const shopBalance = (id) => db.get('SELECT COALESCE(SUM(amount), 0) n FROM shop_ledger WHERE shop_id = ?', id).n;
  const driverBalance = (id) => db.get('SELECT COALESCE(SUM(amount), 0) owed, COALESCE(SUM(cash), 0) cash FROM driver_ledger WHERE driver_id = ?', id);

  /** Creates a payout for everything owed. Cash a driver still holds is taken off first. */
  function createPayout(kind, refId) {
    return db.tx(() => {
      if (kind === 'shop') {
        const amount = shopBalance(refId);
        if (amount <= 0) return null;
        const id = db.insert('payouts', { kind, ref_id: refId, amount, status: 'pending', created_at: now() });
        db.insert('shop_ledger', { shop_id: refId, kind: 'payout', amount: -amount, note: `Payout ${id}`, at: now() });
        return id;
      }
      const { owed, cash } = driverBalance(refId);
      const amount = owed - cash;
      if (owed <= 0 || amount <= 0) return null;
      const id = db.insert('payouts', { kind, ref_id: refId, amount, cash_kept: cash, status: 'pending', created_at: now() });
      db.insert('driver_ledger', { driver_id: refId, kind: 'payout', amount: -owed, cash: -cash, note: `Payout ${id}${cash ? ` (after ${rupees(cash)} cash in hand)` : ''}`, at: now() });
      return id;
    });
  }
  function runPayouts() {
    let n = 0;
    for (const s of db.all('SELECT id FROM shops')) if (createPayout('shop', s.id)) n++;
    for (const d of db.all('SELECT id FROM drivers')) if (createPayout('driver', d.id)) n++;
    return n;
  }
  function finishPayout(id, ok, utr) {
    db.tx(() => {
      const p = db.get("SELECT * FROM payouts WHERE id = ? AND status = 'pending'", id);
      if (!p) throw conflict('This payout is already closed.');
      db.update('payouts', id, { status: ok ? 'paid' : 'failed', utr, paid_at: now() });
      const owner = p.kind === 'shop'
        ? db.get('SELECT owner_id u FROM shops WHERE id = ?', p.ref_id).u
        : db.get('SELECT user_id u FROM drivers WHERE id = ?', p.ref_id).u;
      if (!ok) {
        // Money goes back to the balance so the next payout includes it.
        if (p.kind === 'shop') db.insert('shop_ledger', { shop_id: p.ref_id, kind: 'payout_failed', amount: p.amount, note: `Payout ${id} failed`, at: now() });
        else db.insert('driver_ledger', { driver_id: p.ref_id, kind: 'payout_failed', amount: p.amount + p.cash_kept, cash: p.cash_kept, note: `Payout ${id} failed`, at: now() });
      }
      notify.send(p.kind === 'shop' ? 'customer' : 'driver', owner, ok
        ? { title: 'Payout sent', body: `${rupees(p.amount)} is on its way to your bank. Reference ${utr}.` }
        : { title: 'Payout failed', body: 'The bank did not accept the transfer. Please check your bank details.' });
    });
  }

  return { wallet, provider, start, settle, confirmRazorpay, webhook, membershipFromWallet, shopBalance, driverBalance, createPayout, runPayouts, finishPayout };
}
