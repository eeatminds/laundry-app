// The bill as a page that can be printed or saved as a PDF. Opened through a signed link.

import express from 'express';
import { whenLabel } from './slots.js';
import { missing, rupees } from './util.js';

const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function billPage({ db, files, orders, now, tz }) {
  const r = express.Router();
  r.get('/bill/:id', (req, res) => {
    files.check(`/bill/${req.params.id}`, String(req.query.e || ''), req.query.s);
    const o = orders.get(Number(req.params.id));
    if (!o.billed) throw missing('Bill');
    const s = orders.shopOf(o.shop_id);
    const u = db.get('SELECT name FROM users WHERE id = ?', o.user_id);
    const a = JSON.parse(o.address);
    const row = (label, v) => (v ? `<tr><td colspan="3">${h(label)}</td><td>${h(rupees(v))}</td></tr>` : '');
    const items = o.unwashed ? '' : orders.itemsOf(o.id).filter((i) => i.qty).map((i) => `<tr><td>${h(i.name)}</td><td>${h(i.qty)}${i.unit === 'kg' ? ' kg' : ''}</td><td>${h(rupees(i.price))}</td><td>${h(rupees(Math.round(i.price * i.qty)))}</td></tr>`).join('');
    res.setHeader('Cache-Control', 'private, no-store');
    res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bill ${h(o.code)}</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;color:#131a3a;background:#f2f4fb;margin:0;padding:24px 16px}
main{max-width:640px;margin:auto;background:#fff;border-radius:18px;padding:28px 24px}
h1{font-size:26px;line-height:1.2;margin:0 0 2px}header{display:flex;justify-content:space-between;gap:16px;border-bottom:3px solid #2438c9;padding-bottom:16px;margin-bottom:18px}
.tag{background:#fff1d2;color:#6b4600;font-weight:700;letter-spacing:1px;padding:5px 12px;border-radius:14px 5px 5px 14px;align-self:flex-start}
p{margin:0}small{color:#59617f;font-size:14px}.two{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th{font-size:14px;text-align:left;color:#59617f;font-weight:600}
th,td{padding:9px 0;border-bottom:1px solid #dde2f0;vertical-align:top}th:not(:first-child),td:not(:first-child){text-align:right;padding-left:10px}
tr.total td{font-size:20px;font-weight:700;border-bottom:0;padding-top:14px}
button{font:600 16px system-ui,sans-serif;background:#2438c9;color:#fff;border:0;border-radius:12px;padding:13px 20px;margin-top:22px;cursor:pointer}
@media print{body{background:#fff;padding:0}main{padding:0;max-width:none}button{display:none}}
</style></head><body><main>
<header><div><h1>${h(s.name)}</h1><p>${h(s.address)}</p>${s.gstin ? `<p><small>GSTIN ${h(s.gstin)}</small></p>` : ''}</div><span class="tag">${h(o.code)}</span></header>
<div class="two"><div><small>Bill for</small><p>${h(u.name)}</p><p>${h([a.house, a.area].filter(Boolean).join(', '))}</p></div><div><small>${o.delivered_at ? 'Delivered' : 'Booked'}</small><p>${h(whenLabel(o.delivered_at || o.created_at, now(), tz))}</p><p>${o.paid ? `Paid by ${h(o.paid_via)}` : 'Not paid yet'}</p></div></div>
<table><thead><tr><th>Item</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${items}
${row('Express service', o.express_fee)}${row('Discount', -o.discount)}${row('GST', o.tax)}${row('Pickup and delivery', o.delivery_fee)}${row('Platform fee', o.platform_fee)}${row('Tip for the drivers', o.tip)}${row('Rounding', o.rounding)}
<tr class="total"><td colspan="3">Total</td><td>${h(rupees(o.total))}</td></tr></tbody></table>
${o.refunded ? `<p><small>${h(rupees(o.refunded))} was refunded to the wallet.</small></p>` : ''}
<button onclick="print()">Print or save as PDF</button></main></body></html>`);
  });
  return r;
}
