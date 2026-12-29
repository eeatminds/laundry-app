// The page where a customer pays. It opens in the phone's browser, so the same page works for the
// website, Android and iPhone. The long random id in the address is the key to it.

import express from 'express';
import { conflict, missing, rupees } from './util.js';

const PURPOSE = { order: 'Laundry order', wallet: 'Add money to wallet', membership: 'Plus membership', deposit: 'Cash deposit' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Only a path on this same site may be opened after payment. */
const safeReturn = (v) => (typeof v === 'string' && /^\/(?![/\\])[\w\-./?=&]*$/.test(v) ? v : '');

export function payPage({ db, config, money }) {
  const r = express.Router();
  const find = (id) => db.get('SELECT * FROM payments WHERE id = ?', id) || (() => { throw missing('Payment'); })();

  r.get('/pay/:id', (req, res) => {
    const p = find(req.params.id);
    const back = safeReturn(req.query.return);
    const data = JSON.stringify({
      id: p.id, back, test: p.provider === 'test', key: config.razorpay.keyId, order: p.provider_order, amount: p.amount,
      name: PURPOSE[p.purpose], phone: db.get('SELECT phone FROM users WHERE id = ?', p.user_id).phone || '',
    }).replace(/</g, '\\u003c');
    const doneHtml = back ? `<a class="btn" href="${esc(back)}">Back to the app</a>` : '<p>You can close this page and go back to the app.</p>';
    res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pay ${esc(rupees(p.amount))}</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#eef1fb;color:#141b3c;font:16px/1.5 system-ui,sans-serif}
main{background:#fff;border-radius:20px;padding:28px 24px;width:min(340px,calc(100vw - 80px))}
h1{font-size:34px;line-height:1.1;margin:4px 0 20px}p{margin:0 0 12px;color:#4c5578}
.btn{display:block;box-sizing:border-box;width:100%;border:0;border-radius:12px;padding:14px;margin-top:10px;background:#2438c9;color:#fff;font:600 16px system-ui;text-align:center;text-decoration:none;cursor:pointer}
.btn.alt{background:#eef1fb;color:#141b3c}.warn{background:#fff3d6;color:#5f4300;border-radius:10px;padding:10px 12px;font-size:14px}[hidden]{display:none!important}
</style></head><body><main>
<div id="ask" ${p.status === 'paid' ? 'hidden' : ''}><p>${esc(PURPOSE[p.purpose])}</p><h1>${esc(rupees(p.amount))}</h1>
${p.provider === 'test' ? '<p class="warn">Test payment. No real money moves.</p>' : ''}
<button class="btn" id="go">${p.provider === 'test' ? 'Pay (test)' : 'Pay now'}</button>${back ? `<a class="btn alt" href="${esc(back)}">Cancel</a>` : ''}<p id="msg" role="alert" style="margin-top:12px"></p></div>
<div id="done" ${p.status === 'paid' ? '' : 'hidden'}><p>Payment received</p><h1>${esc(rupees(p.amount))}</h1>${doneHtml}</div>
</main>${p.provider === 'razorpay' ? '<script src="https://checkout.razorpay.com/v1/checkout.js"></script>' : ''}
<script>
const d=${data};const $=(i)=>document.getElementById(i);
async function finish(body){$('msg').textContent='Checking the payment…';
 const r=await fetch('/pay/'+d.id+'/confirm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})});
 const j=await r.json().catch(()=>({}));if(!r.ok){$('msg').textContent=j.error||'The payment could not be checked.';return}
 $('ask').hidden=true;$('done').hidden=false;if(d.back)setTimeout(()=>location.replace(d.back),900)}
$('go').onclick=()=>{if(d.test)return finish();
 if(!window.Razorpay){$('msg').textContent='The payment window did not load. Check your internet and reload.';return}
 const rz=new Razorpay({key:d.key,order_id:d.order,amount:d.amount,currency:'INR',description:d.name,prefill:{contact:'+91'+d.phone},handler:finish});
 rz.on('payment.failed',(e)=>{$('msg').textContent=e.error.description||'The payment failed. Try again.'});rz.open()};
</script></body></html>`);
  });

  r.post('/pay/:id/confirm', express.json({ limit: '10kb' }), (req, res) => {
    const p = find(req.params.id);
    if (p.provider === 'test') {
      if (!config.demo) throw conflict('Test payments are switched off.');
      money.settle(p.id, 'test');
    } else money.confirmRazorpay(p.id, req.body || {});
    res.json({ ok: true });
  });

  return r;
}
