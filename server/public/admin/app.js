// The office panel. Plain JavaScript, no build step. Every value from the server goes through h().

const $ = (s, r = document) => r.querySelector(s);
const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rs = (p) => `${p < 0 ? '−' : ''}₹${(Math.abs(p) / 100).toLocaleString('en-IN', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
const tag = (text, tone = '') => `<span class="tag ${tone}">${h(text)}</span>`;
const STATUS = {
  placed: ['Waiting for shop', 'amber'], accepted: ['Pickup booked', 'blue'], picked_up: ['To the shop', 'blue'], at_shop: ['To be weighed', 'blue'], awaiting_approval: ['Customer checks bill', 'amber'],
  processing: ['In the wash', 'blue'], ready: ['Ready', 'blue'], out_for_delivery: ['Out for delivery', 'blue'], delivered: ['Delivered', 'green'], cancelled: ['Cancelled', 'red'],
  pending: ['To check', 'amber'], approved: ['Approved', 'green'], rejected: ['Sent back', 'red'], suspended: ['Paused', 'red'],
  searching: ['Finding driver', 'amber'], offered: ['Offered', 'amber'], assigned: ['Driver going', 'blue'], arrived: ['Driver there', 'blue'], collected: ['Collected', 'blue'], completed: ['Done', 'green'],
  open: ['Open', 'amber'], answered: ['Answered', 'green'], closed: ['Closed', ''], paid: ['Paid', 'green'], failed: ['Failed', 'red'],
};
const EVENT = { placed: 'Order placed', accepted: 'Shop accepted', driver_pickup: 'Pickup driver found', driver_delivery: 'Delivery driver found', driver_changed: 'Driver changed', refund: 'Refund', picked_up: 'Clothes collected', at_shop: 'Reached the shop', ready: 'Ready to go back' };
const st = (s) => tag(...(STATUS[s] || [s]));

let token = sessionStorage.getItem('office');
let view = '';
let seq = 0;
let live = null;

async function api(path, method = 'GET', body) {
  const res = await fetch(`/api${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { out(); throw new Error('Please log in again.'); }
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
let toastTimer;
function toast(text, bad) {
  const t = $('#toast');
  t.textContent = text; t.className = bad ? 'bad' : ''; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, bad ? 5000 : 2500);
}
/** Runs an action from a button, shows the outcome, then loads the page again. */
async function act(fn, done = 'Saved') {
  try { const r = await fn(); if (r === false) return; toast(done); await render(); } catch (e) { toast(e.message, true); }
}
/** Small form in a window. fields: [name, label, type, value, options]. Resolves to the values or null. */
function form(title, fields, button = 'Save', text = '') {
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog"><h2>${h(title)}</h2>${text ? `<p>${h(text)}</p>` : ''}${fields.map(([n, label, type = 'text', value = '', options]) => type === 'select'
    ? `<label>${h(label)}<select name="${n}">${options.map(([v, l]) => `<option value="${h(v)}">${h(l)}</option>`).join('')}</select></label>`
    : type === 'checkbox' ? `<label><input type="checkbox" name="${n}" ${value ? 'checked' : ''}>${h(label)}</label>`
      : type === 'textarea' ? `<label>${h(label)}<textarea name="${n}" rows="3">${h(value)}</textarea></label>`
        : `<label>${h(label)}<input name="${n}" type="${type}" value="${h(value)}" ${type === 'number' ? 'step="any" min="0"' : ''}></label>`).join('')}
    <div class="row" style="justify-content:flex-end"><button class="btn soft" value="no" formnovalidate>Go back</button><button class="btn" value="yes">${h(button)}</button></div></form>`;
  d.returnValue = '';
  d.showModal();
  const second = d.querySelector('input,select,textarea') || d.querySelector('.btn:not(.soft)');
  second?.focus();
  // Enter should send the form, not press "Go back", which is the first button.
  $('form', d).onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('input,select')) { e.preventDefault(); d.close('yes'); } };
  return new Promise((resolve) => {
    d.onclose = () => resolve(d.returnValue === 'yes' ? Object.fromEntries(fields.map(([n, , type]) => [n, type === 'checkbox' ? $(`[name=${n}]`, d).checked : $(`[name=${n}]`, d).value.trim()])) : null);
  });
}
const paise = (v) => { const n = Math.round(Number(v) * 100); if (!Number.isFinite(n) || v === '') throw new Error('Enter an amount in rupees.'); return n; };
const table = (heads, rows, empty) => (rows.length ? `<div class="scroll"><table><thead><tr>${heads.map((x) => `<th class="${x.startsWith('>') ? 'n' : ''}">${h(x.replace('>', ''))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="card empty">${h(empty)}</div>`);
const tabs = (items, now) => `<div class="tabs">${items.map(([id, label]) => `<button data-tab="${id}" aria-pressed="${id === now}">${h(label)}</button>`).join('')}</div>`;
const go = (hash) => `data-go="${hash}" tabindex="0" role="link"`;
const file = (label, url) => (url ? `<a href="${h(url)}" target="_blank" rel="noopener"><img src="${h(url)}" alt="${h(label)}">${h(label)}</a>` : `<span class="mute" style="width:118px">${h(label)}: none</span>`);

// --- pages -----------------------------------------------------------------------------
const PAGES = {
  today: {
    title: 'Today',
    async html() {
      const o = await api('/admin/overview');
      const top = Math.max(1, ...o.days.map((d) => d.placed));
      const alerts = [
        o.urgent && `<div class="alert red"><b>${o.urgent} emergency alert${o.urgent > 1 ? 's' : ''} from drivers</b><a href="#support">Open now</a></div>`,
        ...o.stuck.map((s) => `<div class="alert"><span>Order ${h(s.code)} has waited ${s.waiting} min for a driver (${s.leg})</span><a href="#orders/${s.orderId}">Assign a driver</a></div>`),
        o.pendingDrivers && `<div class="alert"><span>${o.pendingDrivers} driver application${o.pendingDrivers > 1 ? 's' : ''} to check</span><a href="#drivers">Check</a></div>`,
        o.pendingShops && `<div class="alert"><span>${o.pendingShops} shop${o.pendingShops > 1 ? 's' : ''} to check</span><a href="#shops">Check</a></div>`,
      ].filter(Boolean).join('');
      const tile = (label, v, note = '') => `<div class="card"><small>${label}</small><div class="big">${v}</div>${note ? `<small>${note}</small>` : ''}</div>`;
      return `${alerts}<div class="grid">${tile('Orders today', o.today.placed, `${o.today.delivered || 0} delivered, ${o.today.cancelled || 0} cancelled`)}${tile('Running now', o.active)}${tile('Drivers online', o.driversOnline)}${tile('Sales today', rs(o.today.sales))}</div>
        <div class="two"><div class="card"><h2>Orders placed, last 14 days</h2><div class="bars" id="bars">${o.days.map((d, i) => `<div data-i="${i}" tabindex="0" role="img" aria-label="${h(d.label)}: ${d.placed} orders"><span style="height:${d.placed ? Math.max(3, (d.placed / top) * 100) : 0}%"></span></div>`).join('')}</div><div class="days">${o.days.map((d, i) => `<span>${i % 4 === 1 ? `<i>${h(d.label.replace(/^\w+ (?=\d)/, ''))}</i>` : ''}</span>`).join('')}</div>
          <details style="margin-top:12px"><summary>Show as a table</summary><table>${o.days.map((d) => `<tr><td>${h(d.label)}</td><td class="n">${d.placed}</td></tr>`).join('')}</table></details></div>
        <div class="card"><h2>Last 30 days</h2><dl><dt>Delivered orders</dt><dd>${o.month.n}</dd><dt>Sales</dt><dd>${rs(o.month.sales)}</dd><dt>Our share</dt><dd>${rs(o.month.ours)}</dd><dt>Top spot ads</dt><dd>${rs(o.month.ads)}</dd><dt>Paid to drivers</dt><dd>${rs(o.month.driverPay)}</dd><dt><b>Left over</b></dt><dd><b>${rs(o.month.margin)}</b></dd></dl><p class="mute" style="margin-top:12px">Our share is commission, delivery and platform fees, less our own offers. Payment gateway, SMS and tax costs are not taken off.</p></div></div>`;
    },
    after(root) {
      const bars = $('#bars', root);
      const show = (d) => {
        $('.tip', bars)?.remove();
        if (!d) return;
        const t = document.createElement('i');
        t.className = 'tip'; t.style.fontStyle = 'normal'; t.textContent = d.getAttribute('aria-label');
        bars.append(t);
        const half = t.offsetWidth / 2;
        t.style.left = `${Math.min(bars.clientWidth - half, Math.max(half, d.offsetLeft + d.offsetWidth / 2))}px`;
      };
      for (const d of bars.children) { d.onmouseenter = d.onfocus = () => show(d); d.onmouseleave = d.onblur = () => show(null); }
    },
  },
  orders: {
    title: 'Orders',
    tab: 'active',
    q: '',
    async html(id) {
      if (id) return orderPage(await api(`/admin/orders/${id}`));
      const rows = await api(`/admin/orders?view=${this.tab === 'all' ? '' : this.tab}&q=${encodeURIComponent(this.q)}`);
      return `<div class="top">${tabs([['active', 'Running'], ['done', 'Finished'], ['all', 'All']], this.tab)}<input id="q" type="search" placeholder="Order, name, phone or shop" aria-label="Search orders" value="${h(this.q)}" style="max-width:280px"></div>` + table(['Order', 'Status', 'Customer', 'Shop', 'Placed', '>Total'], rows.map((o) => `<tr ${go(`orders/${o.id}`)}><td><b>${h(o.code)}</b>${o.express ? '<br>' + tag('Express', 'amber') : ''}</td><td>${st(o.status)}</td><td>${h(o.customer.name)}<br><small>${h(o.customer.phone)}</small></td><td>${h(o.shop.name)}</td><td>${h(o.createdLabel)}</td><td class="n">${rs(o.total)}<br><small>${o.paid ? 'Paid' : o.payMethod}</small></td></tr>`), 'No orders here.');
    },
  },
  drivers: {
    title: 'Drivers',
    tab: '',
    async html(id) {
      const rows = await api(`/admin/drivers?status=${id ? '' : this.tab}`);
      if (id) return driverPage(rows.find((d) => d.id === Number(id)));
      return `<div class="top">${tabs([['', 'All'], ['pending', 'To check'], ['approved', 'Approved'], ['suspended', 'Paused']], this.tab)}</div>` + table(['Driver', 'Status', 'Now', 'Rating', '>Trips', '>Earned, not paid', '>Cash held'], rows.map((d) => `<tr ${go(`drivers/${d.id}`)}><td><b>${h(d.name)}</b><br><small>${h(d.phone)} · ${h(d.city)}</small></td><td>${st(d.status)}</td><td>${d.online ? tag(d.busy ? 'On a trip' : 'Online', 'green') : tag('Offline')}</td><td>${d.rating ? `${d.rating} (${d.ratingCount})` : 'New'}</td><td class="n">${d.trips}</td><td class="n">${rs(d.owed)}</td><td class="n">${rs(d.cash)}</td></tr>`), 'No drivers here.');
    },
  },
  shops: {
    title: 'Hotels and laundries',
    tab: '',
    async html(id) {
      const rows = await api(`/admin/shops?status=${id ? '' : this.tab}`);
      if (id) return shopPage(rows.find((s) => s.id === Number(id)));
      return `<div class="top">${tabs([['', 'All'], ['pending', 'To check'], ['approved', 'Approved'], ['suspended', 'Paused']], this.tab)}</div>` + table(['Shop', 'Type', 'Status', 'Rating', '>Orders', '>To be paid'], rows.map((s) => `<tr ${go(`shops/${s.id}`)}><td><b>${h(s.name)}</b><br><small>${h(s.address)}</small></td><td>${s.kind === 'hotel' ? 'Hotel' : 'Laundry'}</td><td>${st(s.status)}</td><td>${s.rating ? `${s.rating} (${s.ratingCount})` : 'New'}</td><td class="n">${s.orders}</td><td class="n">${rs(s.balance)}</td></tr>`), 'No shops here.');
    },
  },
  support: {
    title: 'Support',
    tab: 'open',
    async html(id) {
      if (id) {
        const t = await api(`/admin/tickets/${id}`);
        return `<p><a href="#support">Back to support</a></p><div class="card"><div class="top"><h2 style="margin:0">${h(t.topic)}</h2>${st(t.status)}</div><p>${h(t.user.name)} (${t.role === 'driver' ? 'driver' : 'customer or shop'}), <a href="tel:+91${h(t.user.phone)}">${h(t.user.phone)}</a>${t.orderId ? ` · <a href="#orders/${t.orderId}">Order ${h(t.orderCode)}</a>` : ''}</p>
          ${t.messages.map((m) => `<div class="msg ${m.sender === 'office' ? 'office' : ''}"><small>${m.sender === 'office' ? 'Office' : h(t.user.name)} · ${h(m.when)}</small><br>${h(m.text).replace(/https:\/\/www\.google\.com\/maps\?q=[\d.,-]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">Open map</a>`)}${m.photo ? `<img src="${h(m.photo)}" alt="Photo from the request">` : ''}</div>`).join('')}
          <label>Reply<textarea id="reply" rows="3"></textarea></label><div class="row"><button class="btn" data-do="reply" data-id="${t.id}">Send reply</button><button class="btn soft" data-do="closeTicket" data-id="${t.id}">Send and close</button></div></div>`;
      }
      const rows = await api(`/admin/tickets?status=${this.tab}`);
      return `<div class="top">${tabs([['open', 'Open'], ['answered', 'Answered'], ['closed', 'Closed']], this.tab)}</div>` + table(['Topic', 'From', 'Order', 'When'], rows.map((t) => `<tr ${go(`support/${t.id}`)}><td><b>${h(t.topic)}</b> ${t.urgent ? tag('Urgent', 'red') : ''}</td><td>${h(t.user.name)}<br><small>${t.role === 'driver' ? 'Driver' : 'Customer or shop'}</small></td><td>${h(t.orderCode)}</td><td>${h(t.when)}</td></tr>`), 'Nothing here.');
    },
  },
  payouts: {
    title: 'Payouts',
    async html() {
      const rows = await api('/admin/payouts');
      return `<div class="card"><p>This makes one payout for each shop and driver with money due. Send the money from your bank, then mark each one as paid with its UTR number.</p><div class="row"><button class="btn" data-do="runPayouts">Make payouts now</button><button class="btn soft" data-do="csv">Download list for the bank</button></div></div>` + table(['Name', 'Bank account', 'Status', 'Made', '>Amount', ''], rows.map((p) => `<tr><td><b>${h(p.name)}</b><br><small>${p.kind === 'shop' ? 'Shop' : 'Driver'}${p.cashKept ? `, kept ${rs(p.cashKept)} cash` : ''}</small></td><td>${h(p.bankName)}<br><small>${h(p.bankAccount)} · ${h(p.bankIfsc)}</small></td><td>${st(p.status === 'pending' ? 'open' : p.status)}${p.utr ? `<br><small>${h(p.utr)}</small>` : ''}</td><td>${h(p.when)}</td><td class="n"><b>${rs(p.amount)}</b></td><td>${p.status === 'pending' ? `<div class="row"><button class="btn" data-do="paid" data-id="${p.id}">Paid</button><button class="btn bad" data-do="payFailed" data-id="${p.id}">Failed</button></div>` : ''}</td></tr>`), 'No payouts yet.');
    },
  },
  offers: {
    title: 'Offers',
    async html() {
      const rows = await api('/admin/coupons');
      return `<div class="top"><p class="mute" style="margin:0">Offers you make here are paid by you. Shops pay for their own.</p><button class="btn" data-do="newCoupon">New offer</button></div>` + table(['Code', 'Offer', 'Where', '>Used', ''], rows.map((c) => `<tr><td><b>${h(c.code)}</b></td><td>${h(c.title)}${c.firstOrder ? '<br><small>First order only</small>' : ''}</td><td>${h(c.shopName || 'All shops')}</td><td class="n">${c.used}</td><td><button class="btn ${c.active ? 'bad' : 'soft'}" data-do="coupon" data-id="${c.id}" data-on="${c.active ? '' : 1}">${c.active ? 'Stop' : 'Start'}</button></td></tr>`), 'No offers yet.');
    },
  },
  customers: {
    title: 'Customers',
    q: '',
    async html() {
      const rows = await api(`/admin/customers?q=${encodeURIComponent(this.q)}`);
      return `<div class="top"><input id="q" type="search" placeholder="Name or phone" aria-label="Search customers" value="${h(this.q)}" style="max-width:280px"></div>` + table(['Name', 'Joined', '>Orders', '>Spent', '>Wallet', ''], rows.map((u) => `<tr><td><b>${h(u.name || 'No name yet')}</b> ${u.member ? tag('Plus', 'amber') : ''}<br><small>${h(u.phone)}</small></td><td>${h(u.joined)}</td><td class="n">${u.orders}</td><td class="n">${rs(u.spent)}</td><td class="n">${rs(u.wallet)}</td><td><button class="btn ${u.blocked ? 'soft' : 'bad'}" data-do="block" data-id="${u.id}" data-on="${u.blocked ? '' : 1}">${u.blocked ? 'Unblock' : 'Block'}</button></td></tr>`), 'No customers found.');
    },
  },
  settings: { title: 'Settings', async html() { return settingsPage(await api('/admin/settings')); } },
};

function orderPage(o) {
  const live = !['delivered', 'cancelled'].includes(o.status);
  const code = [['accepted', 'Pickup code', o.codes.pickup], ['picked_up', 'Shop code (drop)', o.codes.shopIn], ['ready', 'Shop code (collect)', o.codes.shopOut], ['out_for_delivery', 'Delivery code', o.codes.delivery]].find(([s]) => s === o.status);
  const b = o.bill;
  const money = [['Laundry', b.subtotal], ['Express', b.expressFee], ['Discount', -b.discount], ['Delivery', b.deliveryFee], ['Platform fee', b.platformFee], ['GST', b.tax], ['Tip', b.tip], ['Rounding', b.rounding]].filter(([, v]) => v);
  return `<p><a href="#orders">Back to orders</a></p><div class="top"><div class="row"><h1>${h(o.code)}</h1>${st(o.status)}${o.express ? tag('Express', 'amber') : ''}</div><div class="row">${['placed', 'accepted'].includes(o.status) ? `<button class="btn bad" data-do="cancelOrder" data-id="${o.id}">Cancel order</button>` : ''}${o.paid && o.refunded < o.total ? `<button class="btn soft" data-do="refund" data-id="${o.id}" data-max="${o.total - o.refunded}">Refund</button>` : ''}</div></div>
    ${o.status === 'cancelled' ? `<div class="alert red">Cancelled by ${h(o.cancelledBy)}: ${h(o.cancelReason)}</div>` : ''}
    <div class="two"><div class="card"><h2>People</h2><dl><dt>Customer</dt><dd>${h(o.customer.name)}, <a href="tel:+91${h(o.customer.phone)}">${h(o.customer.phone)}</a></dd><dt>Address</dt><dd>${h(o.address.house)}, ${h(o.address.area)}</dd><dt>Shop</dt><dd>${h(o.shop.name)}, <a href="tel:+91${h(o.shop.phone)}">${h(o.shop.phone)}</a></dd>${o.washedBy ? `<dt>Washed by</dt><dd>${h(o.washedBy.name)}, ${h(o.washedBy.address)}</dd>` : ''}<dt>Pickup</dt><dd>${h(o.pickupLabel)}</dd><dt>Return</dt><dd>${h(o.returnLabel)}</dd>${code ? `<dt>${code[1]}</dt><dd><b>${h(code[2])}</b> <small>Read it out only if a phone does not work.</small></dd>` : ''}</dl></div>
    <div class="card"><h2>Bill ${o.billed ? '' : '(estimate)'}</h2><dl>${o.items.map((i) => `<dt>${h(i.name)}</dt><dd>${i.qty}${i.unit === 'kg' ? ' kg' : ''} × ${rs(i.price)}</dd>`).join('')}${money.map(([l, v]) => `<dt>${l}</dt><dd>${rs(v)}</dd>`).join('')}<dt><b>Total</b></dt><dd><b>${rs(b.total)}</b> ${o.paid ? tag(`Paid by ${o.paidVia}`, 'green') : tag('Not paid')}</dd>${o.refunded ? `<dt>Refunded</dt><dd>${rs(o.refunded)}</dd>` : ''}${o.washedBy ? `<dt>${h(o.shop.name)} gets</dt><dd>${rs(o.shopEarning - o.partnerShare)}</dd><dt>${h(o.washedBy.name)} gets</dt><dd>${rs(o.partnerShare)}</dd>` : `<dt>Shop gets</dt><dd>${rs(o.shopEarning)}</dd>`}</dl></div></div>
    <div class="card"><h2>Trips</h2>${o.trips.length ? o.trips.map((t) => `<div class="row" style="padding:8px 0;border-top:1px solid var(--line)"><b style="min-width:80px">${t.leg === 'pickup' ? 'Pickup' : 'Delivery'}</b>${st(t.status)}<span style="flex:1">${t.driver ? `${h(t.driver.name)}, ${h(t.driver.phone)}` : 'No driver yet'}</span>${t.photo ? `<a href="${h(t.photo)}" target="_blank" rel="noopener">Photo</a>` : ''}<span>${rs(t.fare + t.bonus)}</span>${live && ['searching', 'offered', 'assigned', 'arrived'].includes(t.status) ? `<button class="btn soft" data-do="assign" data-id="${t.id}">Choose driver</button>` : ''}</div>`).join('') : '<p class="mute">No trips yet.</p>'}</div>
    <div class="card"><h2>What happened</h2>${o.timeline.map((e) => `<div class="row" style="padding:5px 0"><small style="min-width:130px">${h(e.when)}</small><span><b>${h(EVENT[e.status] || STATUS[e.status]?.[0] || e.status.replaceAll('_', ' '))}</b> ${h(e.note)} <small>(${h(e.actor)})</small></span></div>`).join('')}</div>`;
}
const decision = (kind, x) => `<div class="row">${x.status !== 'approved' ? `<button class="btn" data-do="status" data-kind="${kind}" data-id="${x.id}" data-to="approved">Approve</button>` : ''}${x.status === 'pending' ? `<button class="btn bad" data-do="status" data-kind="${kind}" data-id="${x.id}" data-to="rejected">Send back</button>` : ''}${x.status === 'approved' ? `<button class="btn bad" data-do="status" data-kind="${kind}" data-id="${x.id}" data-to="suspended">Pause</button>` : ''}</div>`;
function driverPage(d) {
  if (!d) return '<div class="card empty">Driver not found.</div>';
  return `<p><a href="#drivers">Back to drivers</a></p><div class="top"><div class="row"><h1>${h(d.name)}</h1>${st(d.status)}</div>${decision('drivers', d)}</div>${d.rejectReason ? `<div class="alert red">${h(d.rejectReason)}</div>` : ''}
    <div class="two"><div class="card"><h2>Details</h2><dl><dt>Phone</dt><dd><a href="tel:+91${h(d.phone)}">${h(d.phone)}</a></dd><dt>City</dt><dd>${h(d.city)}</dd><dt>Vehicle</dt><dd>${h(d.vehicle ? d.vehicle[0].toUpperCase() + d.vehicle.slice(1) : '')} ${h(d.vehicleNo)}</dd><dt>Licence</dt><dd>${h(d.licenceNo) || '–'}</dd><dt>PAN</dt><dd>${h(d.pan)}</dd><dt>Aadhaar ends</dt><dd>${h(d.aadhaarLast4)}</dd><dt>Bank</dt><dd>${h(d.bankName)}<br>${h(d.bankAccount)} · ${h(d.bankIfsc)}</dd><dt>Emergency</dt><dd>${h(d.emergencyName)}, ${h(d.emergencyPhone)}</dd></dl></div>
    <div class="card"><h2>Money</h2><dl><dt>Earned, not paid</dt><dd>${rs(d.owed)}</dd><dt>Cash held</dt><dd>${rs(d.cash)}</dd><dt>Trips done</dt><dd>${d.trips}</dd></dl>${d.cash > 0 ? `<button class="btn soft" style="margin-top:14px" data-do="cash" data-id="${d.id}" data-max="${d.cash}">Driver handed in cash</button>` : ''}</div></div>
    <div class="card"><h2>Documents</h2><div class="docs">${[['photo', 'Photo'], ['doc_aadhaar', 'Aadhaar'], ['doc_pan', 'PAN card'], ['doc_licence', 'Licence'], ['doc_rc', 'RC']].map(([k, l]) => file(l, d.docs[k]?.url)).join('')}</div></div>`;
}
function shopPage(s) {
  if (!s) return '<div class="card empty">Shop not found.</div>';
  return `<p><a href="#shops">Back to shops</a></p><div class="top"><div class="row"><h1>${h(s.name)}</h1>${st(s.status)}</div>${decision('shops', s)}</div>${s.rejectReason ? `<div class="alert red">${h(s.rejectReason)}</div>` : ''}
    <div class="two"><div class="card"><h2>Details</h2><dl><dt>Type</dt><dd>${s.kind === 'hotel' ? 'Hotel' : 'Laundry'}</dd><dt>Owner</dt><dd>${h(s.owner.name)}, <a href="tel:+91${h(s.owner.phone)}">${h(s.owner.phone)}</a></dd><dt>Shop phone</dt><dd>${h(s.phone)}</dd><dt>Address</dt><dd>${h(s.address)}${s.lat != null ? ` <a href="https://www.google.com/maps?q=${s.lat},${s.lng}" target="_blank" rel="noopener">Open map</a>` : ''}</dd><dt>Hours</dt><dd>${h(s.hours)}</dd><dt>GST number</dt><dd>${h(s.gstin) || 'None'}</dd><dt>Bank</dt><dd>${h(s.bankName)}<br>${h(s.bankAccount)} · ${h(s.bankIfsc)}</dd><dt>To be paid</dt><dd>${rs(s.balance)}</dd></dl></div>
    <div class="card"><h2>Prices</h2><dl>${s.services.map((x) => `<dt>${h(x.name)}</dt><dd>${rs(x.price)}${x.unit === 'kg' ? '/kg' : ''}${x.active ? '' : ' (hidden)'}</dd>`).join('')}</dl></div></div>
    <div class="card"><h2>Documents</h2><div class="docs">${file('Shop photo', s.photo)}${file('Owner ID', s.docIdUrl)}${file('Licence', s.docLicenceUrl)}</div></div>`;
}
// [key, label, kind] kind: rs = rupees, n = number, t = text or time
const SETTINGS = {
  'Customers pay': [['deliveryBase', 'Pickup and delivery, base charge (₹)', 'rs'], ['deliveryBaseKm', 'Base charge covers (km)', 'n'], ['deliveryPerKm', 'Each km after that (₹)', 'rs'], ['platformFee', 'Platform fee (₹)', 'rs'], ['gstPct', 'GST (%), only for shops with a GST number', 'n'], ['billTolerancePct', 'Ask the customer when the final bill is higher by (%)', 'n']],
  Shops: [['commissionPct', 'Commission (%)', 'n'], ['radiusKm', 'Show shops within (km)', 'n'], ['acceptMinutes', 'Shop must accept within (minutes)', 'n'], ['adPricePerDay', 'Top spot ad, each day (₹)', 'rs']],
  'Driver pay': [['driverBase', 'Each trip, base (₹)', 'rs'], ['driverPerKm', 'Each km (₹)', 'rs'], ['peakFrom', 'Peak hours from', 't'], ['peakTo', 'Peak hours to', 't'], ['peakBonus', 'Peak bonus per trip (₹)', 'rs'], ['driverCashLimit', 'Most cash a driver may hold (₹)', 'rs'], ['driverReferralBonus', 'Bonus for bringing a friend (₹)', 'rs'], ['driverReferralTrips', 'Friend must finish (trips)', 'n']],
  'Finding drivers': [['driverRadiusKm', 'Look for drivers within (km)', 'n'], ['offerSeconds', 'Time to answer an offer (seconds)', 'n'], ['dispatchLeadMinutes', 'Look for a driver before the slot (minutes)', 'n'], ['maxTripsPerDriver', 'Trips at the same time per driver', 'n']],
  'Plus and referrals': [['memberPrice', 'Plus price (₹)', 'rs'], ['memberDays', 'Plus lasts (days)', 'n'], ['memberMinOrder', 'Free delivery above (₹)', 'rs'], ['referralReward', 'Referral reward for each person (₹)', 'rs']],
  Support: [['supportPhone', 'Support phone number', 't']],
};
function settingsPage(s) {
  return `<form id="settings"><div class="two">${Object.entries(SETTINGS).map(([title, rows]) => `<div class="card"><h2>${title}</h2>${rows.map(([k, label, kind]) => `<label>${h(label)}<input name="${k}" data-kind="${kind}" ${kind === 't' ? (k.startsWith('peak') ? 'type="time"' : 'type="tel"') : 'type="number" step="any" min="0"'} value="${h(kind === 'rs' ? s[k] / 100 : s[k])}"></label>`).join('')}${title === 'Driver pay' ? `<label>Daily targets<small>One per line: trips = bonus in rupees</small><textarea name="dailyTargets" rows="3">${s.dailyTargets.map((t) => `${t.trips} = ${t.bonus / 100}`).join('\n')}</textarea></label>` : ''}</div>`).join('')}</div><button class="btn">Save settings</button></form>`;
}
function readSettings(f) {
  const out = {};
  for (const i of f.querySelectorAll('[data-kind]')) out[i.name] = i.dataset.kind === 't' ? i.value.trim() : i.dataset.kind === 'rs' ? paise(i.value) : Number(i.value);
  out.dailyTargets = f.dailyTargets.value.split('\n').filter((l) => l.trim()).map((l) => {
    const m = l.match(/^\s*(\d+)\s*=\s*(\d+(?:\.\d+)?)\s*$/);
    if (!m) throw new Error(`"${l.trim()}" is not a target. Write it like 6 = 60`);
    return { trips: Number(m[1]), bonus: paise(m[2]) };
  });
  return out;
}

// --- actions -----------------------------------------------------------------------------
const DO = {
  status: async (d) => {
    let reason = '';
    if (d.to !== 'approved') {
      const f = await form(d.to === 'rejected' ? 'What must they correct?' : 'Why pause this account?', [['reason', 'They will see this', 'textarea']], d.to === 'rejected' ? 'Send back' : 'Pause');
      if (!f) return false;
      reason = f.reason;
    }
    return api(`/admin/${d.kind}/${d.id}/status`, 'POST', { status: d.to, reason });
  },
  cancelOrder: async (d) => { const f = await form('Cancel this order?', [['reason', 'Reason, the customer sees it', 'textarea']], 'Cancel order'); return f ? api(`/admin/orders/${d.id}/cancel`, 'POST', f) : false; },
  refund: async (d) => {
    const f = await form('Refund to wallet', [['amount', `Rupees, up to ${d.max / 100}`, 'number', d.max / 100], ['chargeShop', 'Take it from the shop\'s earnings', 'checkbox']], 'Refund');
    return f ? api(`/admin/orders/${d.id}/refund`, 'POST', { amount: paise(f.amount), chargeShop: f.chargeShop }) : false;
  },
  assign: async (d) => {
    const list = (await api('/admin/drivers?status=approved')).sort((a, b) => b.online - a.online || a.busy - b.busy);
    if (!list.length) throw new Error('There are no approved drivers yet.');
    const f = await form('Choose a driver', [['driverId', 'Driver', 'select', '', list.map((x) => [x.id, `${x.name}, ${x.online ? (x.busy ? 'on a trip' : 'online') : 'offline'}`])]], 'Give the trip');
    return f ? api(`/admin/trips/${d.id}/assign`, 'POST', { driverId: Number(f.driverId) }) : false;
  },
  cash: async (d) => { const f = await form('Cash handed in', [['amount', 'Rupees received', 'number', d.max / 100]], 'Received'); return f ? api(`/admin/drivers/${d.id}/cash`, 'POST', { amount: paise(f.amount) }) : false; },
  reply: (d) => api(`/admin/tickets/${d.id}/reply`, 'POST', { text: $('#reply').value }),
  closeTicket: (d) => api(`/admin/tickets/${d.id}/reply`, 'POST', { text: $('#reply').value, close: true }),
  runPayouts: async () => { if (!(await form('Make payouts for everyone with money due?', [], 'Make payouts'))) return false; const r = await api('/admin/payouts/run', 'POST'); toast(`${r.created} payouts made`); return r; },
  paid: async (d) => { const f = await form('Mark as paid', [['utr', 'Bank reference (UTR)']], 'Paid'); return f ? api(`/admin/payouts/${d.id}/finish`, 'POST', { ok: true, utr: f.utr }) : false; },
  payFailed: async (d) => ((await form('Did the bank transfer fail?', [], 'Yes, it failed', 'The money goes back to the balance, so the next payout includes it.')) ? api(`/admin/payouts/${d.id}/finish`, 'POST', { ok: false }) : false),
  csv: async () => {
    const res = await fetch('/api/admin/payouts.csv', { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error('The list could not be made.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await res.blob()); a.download = 'payouts.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return false;
  },
  newCoupon: async () => {
    const f = await form('New offer', [['code', 'Code'], ['title', 'What customers see'], ['kind', 'Type', 'select', '', [['pct', 'Percent off'], ['flat', 'Rupees off'], ['delivery', 'Free delivery']]], ['value', 'Percent or rupees off', 'number'], ['maxDiscount', 'Highest discount in rupees, 0 for none', 'number', 0], ['minOrder', 'Only above, in rupees', 'number', 0], ['firstOrder', 'First order only', 'checkbox']], 'Start offer');
    return f ? api('/admin/coupons', 'POST', { ...f, value: f.kind === 'pct' ? Number(f.value) : paise(f.value || 0), maxDiscount: paise(f.maxDiscount || 0), minOrder: paise(f.minOrder || 0) }) : false;
  },
  coupon: (d) => api(`/admin/coupons/${d.id}/active`, 'POST', { on: Boolean(d.on) }),
  block: async (d) => (!d.on || (await form('Block this person?', [], 'Block', 'They are logged out of both apps and cannot log in again.')) ? api(`/admin/customers/${d.id}/block`, 'POST', { on: Boolean(d.on) }) : false),
};

// --- frame -------------------------------------------------------------------------------
function out() { token = null; sessionStorage.removeItem('office'); live?.close(); live = null; login(); }
function login() {
  view = '';
  $('#app').innerHTML = '<div class="login"><form><h1 style="margin-bottom:16px">Office login</h1><label>Password<input type="password" name="p" autocomplete="current-password" required></label><button class="btn" style="width:100%">Log in</button></form></div>';
  $('form').onsubmit = async (e) => {
    e.preventDefault();
    try { token = (await api('/auth/admin', 'POST', { password: e.target.p.value })).token; sessionStorage.setItem('office', token); listen(); render(); } catch (err) { toast(err.message, true); }
  };
  $('input').focus();
}
async function render(quiet) {
  if (!token) return login();
  const [name, id] = (location.hash.slice(1) || 'today').split('/');
  const page = PAGES[name] || PAGES.today;
  const n = ++seq;
  try {
    const [html, o] = await Promise.all([page.html(id), api('/admin/overview')]);
    if (n !== seq) return;
    // A live refresh must not wipe out what someone is typing.
    if (quiet && ($('#dlg').open || document.activeElement?.matches('main input, main textarea, main select') || $('#reply')?.value)) return;
    const count = { drivers: o.pendingDrivers, shops: o.pendingShops, support: o.openTickets, payouts: o.pendingPayouts, orders: o.stuck.length };
    const y = view === location.hash ? scrollY : 0;
    view = location.hash;
    $('#app').innerHTML = `<div class="shell"><nav aria-label="Main"><b>Office</b>${Object.entries(PAGES).map(([k, p]) => `<a href="#${k}" ${PAGES[k] === page ? 'aria-current="page"' : ''}>${h(k === 'shops' ? 'Shops' : p.title)}${count[k] ? `<i>${count[k]}</i>` : ''}</a>`).join('')}<button id="out">Log out</button></nav><main>${id ? '' : `<div class="top"><h1>${h(page.title)}</h1></div>`}${html}</main></div>`;
    document.title = `${page.title} · Office`;
    scrollTo(0, y);
    page.after?.($('main'));
    $('#out').onclick = () => { api('/logout', 'POST', {}).catch(() => {}); out(); };
    const q = $('#q');
    if (q) q.onchange = () => { page.q = q.value.trim(); q.blur(); render(); };
    const s = $('#settings');
    if (s) s.onsubmit = (e) => { e.preventDefault(); document.activeElement.blur(); act(async () => api('/admin/settings', 'PUT', readSettings(s))); };
  } catch (e) { if (token && !quiet) toast(e.message, true); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b) { b.disabled = true; act(() => DO[b.dataset.do](b.dataset)).finally(() => { b.disabled = false; }); return; }
  const t = e.target.closest('[data-tab]');
  if (t) { PAGES[(location.hash.slice(1) || 'today').split('/')[0]].tab = t.dataset.tab; render(); return; }
  const g = e.target.closest('[data-go]');
  if (g && !e.target.closest('a')) location.hash = g.dataset.go;
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('[data-go]')) location.hash = e.target.dataset.go; });
addEventListener('hashchange', () => render());

function listen() {
  if (!token || live) return;
  const ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws`);
  live = ws;
  let t;
  ws.onopen = () => ws.send(JSON.stringify({ token }));
  ws.onmessage = (e) => { if (e.data.includes('changed')) { clearTimeout(t); t = setTimeout(() => render(true), 400); } };
  ws.onclose = () => { if (live === ws) { live = null; setTimeout(listen, 4000); } };
}
setInterval(() => token && render(true), 30000);
listen();
render();
