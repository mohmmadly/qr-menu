'use strict';
/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json', ...(opts.token ? { 'x-token': opts.token } : {}) }, method: opts.method || (opts.body ? 'POST' : 'GET'), body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Fel ' + res.status);
  return data;
}
const kr = n => n + ' kr';
function waitText(ts) { const s = Math.max(0, Math.floor((Date.now() - ts) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

/* ================= audio (unlock on first tap) ================= */
let audioCtx = null;
function unlockAudio() { if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); }
document.addEventListener('pointerdown', unlockAudio);
function beep(times = 3, freq = 880) {
  if (!audioCtx) return;
  for (let i = 0; i < times; i++) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination); o.frequency.value = freq;
    const t = audioCtx.currentTime + i * 0.28;
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.start(t); o.stop(t + 0.26);
  }
}

/* ================= i18n (customer chrome) ================= */
const I18N = {
  sv: { menu: 'Meny', kitchen: 'Kök', owner: 'Restaurang', lunchTitle: 'Dagens lunch', lunchText: 'Måndag–fredag 11.00–15.00 · Alla rätter 129 kr inkl. dryck', allergy: 'Har du allergi mot något? Fråga personalen.', eatHere: 'Äta här', takeaway: 'Ta med', eatHereD: 'Beställ till ditt bord', takeawayD: 'Beställ för avhämtning', tableNum: 'Bordsnummer', yourName: 'Ditt namn (valfritt)', start: 'Fortsätt', openTab: 'Öppen nota', viewTab: 'Visa notan', hideTab: 'Dölj notan', reqBill: 'Be om notan', billSent: 'Personalen är på väg med notan', callStaff: 'Tillkalla personal', staffCalled: 'Personal tillkallad', leave: 'Lämna bordet', thanks: 'Tack för besöket!', thanksText: 'Notan är stängd. Välkommen åter!', review: 'Lämna gärna ett omdöme på Google', status: { ny: 'Mottagen', tillagas: 'Tillagas', klar: 'Klar', avbruten: 'Avbruten' }, pickup: 'HÄMTNUMMER', soundNote: 'Ha ljudet på så hör du när beställningen är klar', klarText: 'Din beställning är klar!', send: 'Skicka beställning', sent: 'Beställningen är skickad!', notePh: 'Meddelande till köket (valfritt)', total: 'Totalt', round: 'Omgång', all: 'Alla', table: 'Bord', qty: 'Antal', addExtras: 'Välj tillval', addedToTab: 'Tillagt på notan!', order: 'Beställ', review: 'Granska beställningen', remove: 'Ta bort', keep: 'Fortsätt beställa', itemNotePh: 'Önskemål för rätten (t.ex. utan lök, extra ost)' },
  en: { menu: 'Menu', kitchen: 'Kitchen', owner: 'Restaurant', lunchTitle: "Today's lunch", lunchText: 'Monday–Friday 11.00–15.00 · All dishes 129 kr incl. drink', allergy: 'Do you have an allergy? Please ask the staff.', eatHere: 'Eat here', takeaway: 'Takeaway', eatHereD: 'Order to your table', takeawayD: 'Order for pickup', tableNum: 'Table number', yourName: 'Your name (optional)', start: 'Continue', openTab: 'Open tab', viewTab: 'View the tab', hideTab: 'Hide the tab', reqBill: 'Ask for the bill', billSent: 'The staff is on the way with your bill', callStaff: 'Call staff', staffCalled: 'Staff called', leave: 'Leave the table', thanks: 'Thank you for your visit!', thanksText: 'The tab is closed. Welcome back!', review: 'Please leave us a Google review', status: { ny: 'Received', tillagas: 'Being prepared', klar: 'Ready', avbruten: 'Cancelled' }, pickup: 'PICKUP NUMBER', soundNote: 'Keep the sound on so you hear when your order is ready', klarText: 'Your order is ready!', send: 'Send order', sent: 'Order sent!', notePh: 'Message to the kitchen (optional)', total: 'Total', round: 'Round', all: 'All', table: 'Table', qty: 'Qty', addExtras: 'Choose extras', addedToTab: 'Added to your tab!', order: 'Order', review: 'Review your order', remove: 'Remove', keep: 'Keep ordering', itemNotePh: 'Requests for this dish (e.g. no onion, extra cheese)' },
  ar: { menu: 'القائمة', kitchen: 'المطبخ', owner: 'المطعم', lunchTitle: 'غداء اليوم', lunchText: 'الاثنين–الجمعة 11.00–15.00 · كل الأطباق 129 كروناً شاملاً المشروب', allergy: 'هل لديك حساسية من شيء؟ اسأل الموظفين.', eatHere: 'أكل هنا', takeaway: 'أخذ معي', eatHereD: 'اطلب إلى طاولتك', takeawayD: 'اطلب للاستلام', tableNum: 'رقم الطاولة', yourName: 'اسمك (اختياري)', start: 'متابعة', openTab: 'حساب مفتوح', viewTab: 'عرض الحساب', hideTab: 'إخفاء الحساب', reqBill: 'طلب الفاتورة', billSent: 'الموظف في طريقه إليكم بالفاتورة', callStaff: 'استدعاء الموظف', staffCalled: 'تم استدعاء الموظف', leave: 'مغادرة الطاولة', thanks: 'شكراً لزيارتكم!', thanksText: 'أُغلق الحساب. أهلاً بكم من جديد!', review: 'قيّمنا على Google', status: { ny: 'تم الاستلام', tillagas: 'يُحضَّر', klar: 'جاهز', avbruten: 'ملغي' }, pickup: 'رقم الاستلام', soundNote: 'أبقِ الصوت يعمل لتسمع عندما يجهز طلبك', klarText: 'طلبك جاهز!', send: 'إرسال الطلب', sent: 'تم إرسال الطلب!', notePh: 'رسالة إلى المطبخ (اختياري)', total: 'المجموع', round: 'جولة', all: 'الكل', table: 'طاولة', qty: 'العدد', addExtras: 'اختر الإضافات', addedToTab: 'أُضيف إلى حسابك!', order: 'اطلب', review: 'مراجعة الطلب', remove: 'إزالة', keep: 'متابعة الطلب', itemNotePh: 'طلبات خاصة لهالطبق (متل: بدون بصل، جبنة زيادة)' },
};
let lang = localStorage.getItem('qm-lang') || 'sv';
const T = () => I18N[lang] || I18N.sv;

/* ================= global state ================= */
let MENU = { dishes: [], reviewUrl: '' };
let cart = [];               // {dishId, qty, extras:[ids]}
let cartNote = '';
let session = null;          // {mode:'table', bord, kod, tabId, name} | {mode:'takeaway', orderIds:[], name}
try { session = JSON.parse(localStorage.getItem('qm-session') || 'null'); } catch (e) { session = null; }
let entryMode = null;        // 'dinein' | 'takeaway' while choosing
let activeCategory = null;
const prevStatus = {};       // orderId -> status (for klar alert)
let thanksShown = false;

function saveSession() { if (session) localStorage.setItem('qm-session', JSON.stringify(session)); else localStorage.removeItem('qm-session'); }

/* ================= navigation ================= */
let currentView = 'menu';
function showView(v) {
  currentView = v;
  ['menu', 'kitchen', 'owner'].forEach(x => $('#view-' + x).classList.toggle('hidden', x !== v));
  $$('#navSeg button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  updateCartbar();
}
$$('#navSeg button').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $$('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
  $$('#langSeg button').forEach(b => b.classList.toggle('alt', b.dataset.lang === lang));
  $('#navMenu').textContent = T().menu; $('#navKitchen').textContent = T().kitchen; $('#navOwner').textContent = T().owner;
  $('#lunchTitle').textContent = T().lunchTitle; $('#lunchText').textContent = T().lunchText;
  $('#allergyLine').textContent = T().allergy;
  renderEntry(); renderSession(); renderMenu(); updateCartbar();
}
$$('#langSeg button').forEach(b => b.addEventListener('click', () => { lang = b.dataset.lang; localStorage.setItem('qm-lang', lang); applyLang(); }));

/* ================= menu rendering ================= */
function renderMenu() {
  const cats = [null, ...new Set(MENU.dishes.map(d => d.category))];
  $('#catChips').innerHTML = cats.map(c => `<button class="chip ${activeCategory === c ? 'on' : ''}" data-cat="${esc(c || '')}">${esc(c || T().all)}</button>`).join('');
  $$('#catChips .chip').forEach(ch => ch.addEventListener('click', () => { activeCategory = ch.dataset.cat || null; renderMenu(); }));
  const list = MENU.dishes.filter(d => !activeCategory || d.category === activeCategory);
  $('#dishList').innerHTML = list.map(d => `
    <div class="dish ${d.available ? '' : 'soldout'}">
      ${d.photo ? `<img src="${d.photo}" alt="">` : ''}
      <div class="info">
        <div class="name">${esc(d.name)}${(d.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
        <div class="desc">${esc(d.desc)}</div>
        <div class="price">${kr(d.price)}${d.available ? '' : ' · ' + (lang === 'sv' ? 'Slutsåld' : lang === 'ar' ? 'نفد' : 'Sold out')}</div>
        <div id="dx-${d.id}"></div>
      </div>
      ${d.available ? `<button class="addbtn" data-add="${d.id}" aria-label="+">+</button>` : ''}
    </div>`).join('') || '<p class="muted">—</p>';
  $$('#dishList [data-add]').forEach(b => b.addEventListener('click', () => openDishExtras(b.dataset.add)));
}
function openDishExtras(dishId) {
  const d = MENU.dishes.find(x => x.id === dishId);
  const box = $('#dx-' + dishId);
  if (!d) return;
  if (box.innerHTML) { box.innerHTML = ''; return; }
  $$('#dishList [id^="dx-"]').forEach(el => { if (el !== box) el.innerHTML = ''; });
  let qty = 1; const chosen = new Set();
  const extrasHtml = (d.extras || []).length ? `<div style="font-weight:600;margin-bottom:4px;">${T().addExtras}</div>` + d.extras.map(e => `
    <label><span>${esc(e.name)} (+${kr(e.price)})</span><input type="checkbox" data-ex="${e.id}"></label>`).join('') : '';
  box.innerHTML = `<div class="extras-box">${extrasHtml}
    <input type="text" data-note placeholder="${T().itemNotePh}" style="margin-top:6px;">
    <div class="qtyrow"><button data-q="-1">−</button><span><b class="qv">1</b> × ${esc(d.name)}</span><button data-q="1">+</button>
    <button class="btn small" style="margin-inline-start:auto;" data-confirm>${T().order}</button></div></div>`;
  box.querySelectorAll('[data-ex]').forEach(cb => cb.addEventListener('change', () => { cb.checked ? chosen.add(cb.dataset.ex) : chosen.delete(cb.dataset.ex); }));
  box.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { qty = Math.max(1, Math.min(20, qty + Number(b.dataset.q))); box.querySelector('.qv').textContent = qty; }));
  box.querySelector('[data-confirm]').addEventListener('click', () => {
    const noteEl = box.querySelector('[data-note]');
    cart.push({ dishId, qty, extras: [...chosen], note: noteEl ? noteEl.value.trim() : '' });
    box.innerHTML = ''; updateCartbar();
  });
}
function cartTotal() {
  return cart.reduce((s, ci) => { const d = MENU.dishes.find(x => x.id === ci.dishId); if (!d) return s; const ex = ci.extras.reduce((a, eid) => { const e = (d.extras || []).find(x => x.id === eid); return a + (e ? e.price : 0); }, 0); return s + ci.qty * (d.price + ex); }, 0);
}
function updateCartbar() {
  const bar = $('#cartbar');
  const show = currentView === 'menu' && session && cart.length > 0;
  bar.classList.toggle('show', !!show);
  if (show) {
    const n = cart.reduce((a, c) => a + c.qty, 0);
    $('#cartSummary').textContent = `${n} st · ${kr(cartTotal())}`;
    $('#cartNote').textContent = session.mode === 'table' ? `${T().table} ${session.bord}` : T().takeaway;
    $('#cartSend').textContent = T().send;
  }
}
async function sendOrder() {
  if (!session || !cart.length) return false;
  unlockAudio();
  try {
    if (session.mode === 'table') {
      const r = await api('/api/tab/order', { body: { bord: session.bord, kod: session.kod || undefined, tabId: session.tabId, items: cart, note: cartNote } });
      session.tabId = r.tab.id; saveSession();
      alert(T().addedToTab + ' ' + T().total + ': ' + kr(r.tab.total));
      renderSessionTab(r.tab);
    } else {
      const r = await api('/api/takeaway/order', { body: { name: session.name, items: cart, note: cartNote } });
      session.orderIds.push(r.order.id); saveSession();
      prevStatus[r.order.id] = r.order.status;
      showKlarStyleConfirm(r.order);
      renderSession();
    }
    cart = []; cartNote = ''; updateCartbar();
    return true;
  } catch (e) { alert(e.message); return false; }
}
$('#cartSend').addEventListener('click', sendOrder);

/* ================= cart review ================= */
function cartLineTotal(ci) {
  const d = MENU.dishes.find(x => x.id === ci.dishId); if (!d) return 0;
  const ex = ci.extras.reduce((a, eid) => { const e = (d.extras || []).find(x => x.id === eid); return a + (e ? e.price : 0); }, 0);
  return ci.qty * (d.price + ex);
}
function renderCartLines() {
  const box = $('#crLines');
  if (!cart.length) { closeCartReview(); updateCartbar(); return; }
  box.innerHTML = cart.map((ci, i) => {
    const d = MENU.dishes.find(x => x.id === ci.dishId); if (!d) return '';
    const exNames = ci.extras.map(eid => { const e = (d.extras || []).find(x => x.id === eid); return e ? `${esc(e.name)} (+${kr(e.price)})` : ''; }).filter(Boolean);
    return `<div style="padding:8px 0;border-bottom:1px dashed var(--line);">
      <div class="line" style="border-bottom:0;padding:0;"><span><b>${esc(d.name)}</b>${exNames.length ? `<div class="small muted">+ ${exNames.join(', ')}</div>` : ''}</span><span><b>${kr(cartLineTotal(ci))}</b></span></div>
      <input type="text" data-cnote="${i}" value="${esc(ci.note || '')}" placeholder="${T().itemNotePh}" style="margin-top:6px;">
      <div class="qtyrow"><button data-cq="${i}|-1">−</button><span><b>${ci.qty}</b></span><button data-cq="${i}|1">+</button>
      <button class="btn ghost small" style="margin-inline-start:auto;" data-rm="${i}">${T().remove}</button></div>
    </div>`;
  }).join('');
  $('#crTotal').textContent = kr(cartTotal());
  box.querySelectorAll('[data-cq]').forEach(b => b.addEventListener('click', () => {
    const [i, delta] = b.dataset.cq.split('|'); const it = cart[Number(i)]; if (!it) return;
    it.qty = Math.max(1, Math.min(20, it.qty + Number(delta)));
    renderCartLines(); updateCartbar();
  }));
  box.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
    cart.splice(Number(b.dataset.rm), 1);
    renderCartLines(); updateCartbar();
  }));
  box.querySelectorAll('[data-cnote]').forEach(inp => inp.addEventListener('input', () => {
    const it = cart[Number(inp.dataset.cnote)]; if (it) it.note = inp.value;
  }));
}
function openCartReview() {
  if (!cart.length) return;
  $('#crTitle').textContent = T().review;
  $('#crTotalLabel').textContent = T().total;
  $('#crSend').textContent = T().send;
  $('#crKeep').textContent = T().keep;
  const note = $('#crNote'); note.placeholder = T().notePh; note.value = cartNote;
  renderCartLines();
  $('#cartOverlay').classList.add('show');
}
function closeCartReview() { $('#cartOverlay').classList.remove('show'); }
$('#cartbar .inner > div').addEventListener('click', openCartReview);
$('#crClose').addEventListener('click', closeCartReview);
$('#crKeep').addEventListener('click', closeCartReview);
$('#crNote').addEventListener('input', e => { cartNote = e.target.value; });
$('#crSend').addEventListener('click', async () => { if (await sendOrder()) closeCartReview(); });
function showKlarStyleConfirm(order) {
  $('#klarText').textContent = T().sent;
  $('#klarNum').innerHTML = `<div style="font-size:22px;">${T().pickup}</div>${order.pickupNumber}`;
  $('#klarOverlay').classList.add('show');
  setTimeout(() => $('#klarOverlay').classList.remove('show'), 3500);
}
$('#klarClose').addEventListener('click', () => $('#klarOverlay').classList.remove('show'));

/* ================= entry & session ================= */
const urlParams = new URLSearchParams(location.search);
async function initCustomer() {
  const bord = urlParams.get('bord'), kod = urlParams.get('kod');
  if (bord && kod && (!session || session.bord !== Number(bord))) {
    try {
      const r = await api(`/api/entry?bord=${encodeURIComponent(bord)}&kod=${encodeURIComponent(kod)}`);
      session = { mode: 'table', bord: r.bord, kod, tabId: r.tab ? r.tab.id : null, name: r.tab ? r.tab.name : '' };
      if (!r.tab) { const o = await api('/api/tab/open', { body: { bord: r.bord, kod, name: '' } }); session.tabId = o.tab.id; }
      saveSession();
    } catch (e) { /* invalid code — fall through to general entry */ }
  }
  applyLang();
  pollCustomer();
  setInterval(pollCustomer, 3000);
}
function renderEntry() {
  const el = $('#entryArea');
  if (session) { el.innerHTML = ''; return; }
  if (thanksShown) {
    el.innerHTML = `<div class="card center"><h2>${T().thanks}</h2><p class="sub">${T().thanksText}</p>
      ${MENU.reviewUrl ? `<a class="btn" href="${esc(MENU.reviewUrl)}" target="_blank" rel="noopener">⭐ ${T().review}</a>` : ''}</div>`;
    return;
  }
  if (!entryMode) {
    el.innerHTML = `<div class="row">
      <button class="btn" id="entDine" style="padding:20px;">🍽️ ${T().eatHere}<div style="font-weight:400;font-size:13px;">${T().eatHereD}</div></button>
      <button class="btn ghost" id="entTake" style="padding:20px;">🛍️ ${T().takeaway}<div style="font-weight:400;font-size:13px;">${T().takeawayD}</div></button></div>`;
    $('#entDine').addEventListener('click', () => { entryMode = 'dinein'; renderEntry(); });
    $('#entTake').addEventListener('click', () => { entryMode = 'takeaway'; renderEntry(); });
    return;
  }
  if (entryMode === 'dinein') {
    el.innerHTML = `<div class="card"><label>${T().tableNum}</label><input id="entBord" type="number" min="1" max="8" inputmode="numeric">
      <label>${T().yourName}</label><input id="entName" type="text">
      <div class="err" id="entErr"></div><button class="btn" id="entGo">${T().start}</button>
      <button class="btn ghost small" id="entBack">←</button></div>`;
    $('#entBack').addEventListener('click', () => { entryMode = null; renderEntry(); });
    $('#entGo').addEventListener('click', async () => {
      try {
        const r = await api('/api/tab/open', { body: { bord: Number($('#entBord').value), name: $('#entName').value } });
        session = { mode: 'table', bord: r.tab.bord, kod: null, tabId: r.tab.id, name: r.tab.name };
        saveSession(); entryMode = null; renderEntry(); renderSessionTab(r.tab);
      } catch (e) { $('#entErr').textContent = e.message; }
    });
  } else {
    el.innerHTML = `<div class="card"><label>${T().yourName}</label><input id="entName" type="text">
      <div class="err" id="entErr"></div><button class="btn" id="entGo">${T().start}</button>
      <button class="btn ghost small" id="entBack">←</button></div>`;
    $('#entBack').addEventListener('click', () => { entryMode = null; renderEntry(); });
    $('#entGo').addEventListener('click', () => {
      session = { mode: 'takeaway', orderIds: [], name: $('#entName').value };
      saveSession(); entryMode = null; renderEntry(); renderSession();
    });
  }
}
function orderLinesHtml(o) {
  return o.items.map(it => `<div class="line"><span>${it.qty} × ${esc(it.name)}${it.extras && it.extras.length ? `<div class="small muted">+ ${it.extras.map(e => esc(e.name)).join(', ')}</div>` : ''}${it.note ? `<div class="small" style="color:var(--accent2);">✎ ${esc(it.note)}</div>` : ''}</span><span>${kr(it.qty * (it.price + (it.extras || []).reduce((a, e) => a + e.price, 0)))}</span></div>`).join('');
}
function renderSessionTab(tab) {
  const el = $('#sessionArea');
  if (!tab) { el.innerHTML = ''; return; }
  if (!tab.open) { // closed by staff → released
    session = null; saveSession(); thanksShown = true; cart = []; updateCartbar(); renderEntry(); el.innerHTML = '';
    return;
  }
  thanksShown = false;
  const prevNote = $('#orderNote');
  const noteFocused = !!prevNote && document.activeElement === prevNote;
  if (noteFocused) cartNote = prevNote.value; // only a field being typed in may overwrite — a stale rendered value must not clobber a newer note from the review sheet
  el.innerHTML = `<div class="card">
    <h2>${T().table} ${tab.bord}</h2>
    <div class="sub">${T().openTab} · ${T().total}: <b>${kr(tab.total)}</b> · ${tab.orders.length} ${T().round.toLowerCase() === 'round' ? 'order(s)' : ''}</div>
    ${tab.orders.map(o => `<div style="margin-top:8px;"><div class="row" style="justify-content:space-between;"><span class="small muted">${T().round} ${o.round} · ${new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span><span class="status ${o.status}">${T().status[o.status]}</span></div>${orderLinesHtml(o)}${o.note ? `<div class="small muted">📝 ${esc(o.note)}</div>` : ''}</div>`).join('')}
    <input id="orderNote" type="text" placeholder="${T().notePh}" value="${esc(cartNote)}" style="margin-top:10px;">
    <div class="row" style="margin-top:6px; flex-wrap:wrap;">
      <button class="btn ghost small" id="btnBill">${tab.billRequested ? '✓ ' + T().billSent : T().reqBill}</button>
      <button class="btn ghost small" id="btnStaff">${tab.staffRequested ? '✓ ' + T().staffCalled : T().callStaff}</button>
      <button class="btn ghost small" id="btnLeave">${T().leave}</button>
    </div>
    <div class="small muted" style="margin-top:8px;">🔔 ${T().soundNote}</div>
  </div>`;
  const noteInput = $('#orderNote');
  noteInput.addEventListener('input', e => { cartNote = e.target.value; });
  if (noteFocused) { noteInput.focus(); const v = noteInput.value; noteInput.value = ''; noteInput.value = v; }
  $('#btnBill').addEventListener('click', async () => { await api('/api/tab/request-bill', { body: { tabId: tab.id } }); pollCustomer(true); });
  $('#btnStaff').addEventListener('click', async () => { await api('/api/tab/call-staff', { body: { tabId: tab.id } }); pollCustomer(true); });
  $('#btnLeave').addEventListener('click', () => { session = null; saveSession(); cart = []; updateCartbar(); el.innerHTML = ''; renderEntry(); });
}
function renderSessionTakeaway(orders) {
  const el = $('#sessionArea');
  if (!orders || !orders.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="card center"><div class="sub">${T().pickup}</div>
    ${orders.map(o => `<div style="margin:10px 0;"><div class="bignum">${o.pickupNumber}</div>
      <div class="status ${o.status}" style="font-size:20px;">${T().status[o.status]}</div>
      <div style="text-align:start;">${orderLinesHtml(o)}</div></div>`).join('')}
    <div class="small muted">🔔 ${T().soundNote}</div>
    <button class="btn ghost small" id="btnLeaveT" style="margin-top:8px;">${T().leave}</button></div>`;
  $('#btnLeaveT').addEventListener('click', () => { session = null; saveSession(); cart = []; updateCartbar(); el.innerHTML = ''; renderEntry(); });
}
function renderSession() { /* re-render handled by poll; entry re-render only */ renderEntry(); }
async function pollCustomer(force) {
  if (!session) return;
  try {
    if (session.mode === 'table') {
      const r = await api(`/api/tab?tab=${encodeURIComponent(session.tabId || '')}&bord=${session.bord}`);
      if (r.tab) { checkKlar(r.tab.orders); renderSessionTab(r.tab); }
      else { // saved session no longer exists on the server (data reset) → back to the start choice
        session = null; saveSession(); cart = []; updateCartbar(); entryMode = null; thanksShown = false;
        $('#sessionArea').innerHTML = ''; renderEntry();
      }
    } else if (session.orderIds.length) {
      const r = await api('/api/order-status?ids=' + session.orderIds.join(','));
      if (r.orders && r.orders.length) { checkKlar(r.orders); renderSessionTakeaway(r.orders); }
      else { // takeaway orders no longer exist on the server → back to the start choice
        session = null; saveSession(); cart = []; updateCartbar(); entryMode = null; thanksShown = false;
        $('#sessionArea').innerHTML = ''; renderEntry();
      }
    }
  } catch (e) {}
}
function checkKlar(orders) {
  for (const o of orders || []) {
    const prev = prevStatus[o.id];
    if (prev && prev !== 'klar' && o.status === 'klar') {
      beep(4, 990);
      if (navigator.vibrate) navigator.vibrate([300, 100, 300, 100, 500]);
      $('#klarText').textContent = T().klarText;
      $('#klarNum').textContent = o.pickupNumber ? o.pickupNumber : (o.bord ? T().table + ' ' + o.bord : '');
      $('#klarOverlay').classList.add('show');
      setTimeout(() => $('#klarOverlay').classList.remove('show'), 12000);
    }
    prevStatus[o.id] = o.status;
  }
}

/* ================= KITCHEN ================= */
let kitchenToken = sessionStorage.getItem('qm-kitchen-token') || null;
let kitchenKnown = new Set();
let cancelArm = {};
function kitchenCard(o) {
  const title = o.kind === 'takeaway' ? 'Hämtnummer ' + o.pickupNumber : 'Bord ' + o.bord;
  return `<div class="kcard ${o.status === 'ny' ? 'new' : ''}" data-kid="${o.id}">
    <div class="khead"><span class="ktitle">${title}</span><span class="wait" data-wait="${o.createdAt}">0:00</span></div>
    ${o.round && o.round > 1 ? `<span class="badge">Omgång ${o.round} — extra beställning</span>` : ''}
    ${o.name ? `<div class="muted">${esc(o.name)}</div>` : ''}
    <div class="kitems">${o.items.map(it => `<div>${it.qty} × ${esc(it.name)}${it.extras && it.extras.length ? `<div class="small" style="color:var(--accent2);">+ ${it.extras.map(e => esc(e.name)).join(', ')}</div>` : ''}${it.note ? `<div class="small" style="color:var(--accent2);">✎ ${esc(it.note)}</div>` : ''}</div>`).join('')}</div>
    ${o.note ? `<div>📝 ${esc(o.note)}</div>` : ''}
    <div class="row" style="margin-top:8px;">
      ${o.status === 'ny' ? `<button class="btn" data-kact="tillagas" data-kid="${o.id}">Börja tillaga</button>` : `<button class="btn green" data-kact="klar" data-kid="${o.id}">Markera klar</button>`}
      <button class="btn ${cancelArm[o.id] ? 'red' : 'ghost'}" data-kact="avbryt" data-kid="${o.id}">${cancelArm[o.id] ? 'Ja, avbryt' : 'Avbryt'}</button>
    </div></div>`;
}
let kitchenSignalsKnown = new Set();
let kitchenPolled = false;
async function pollKitchen() {
  if (!kitchenToken || currentView !== 'kitchen') return;
  try {
    const r = await api('/api/kitchen/orders', { token: kitchenToken });
    const newIds = r.active.filter(o => o.status === 'ny' && !kitchenKnown.has(o.id));
    if (kitchenKnown.size && newIds.length) beep(3, 760);
    r.active.concat(r.done).forEach(o => kitchenKnown.add(o.id));
    const sigs = r.signals || [];
    const sigKeys = new Set();
    sigs.forEach(s => { if (s.bill) sigKeys.add(s.tabId + ':bill'); if (s.staff) sigKeys.add(s.tabId + ':staff'); });
    if (kitchenPolled && [...sigKeys].some(k => !kitchenSignalsKnown.has(k))) beep(4, 620);
    kitchenSignalsKnown = sigKeys; kitchenPolled = true;
    $('#kitchenSignals').innerHTML = sigs.map(s => `
      ${s.bill ? `<div class="sigcard"><span>🧾 Bord ${s.bord} — Be om notan</span><button class="btn small" data-sig="${s.tabId}" data-which="bill">Kvittera</button></div>` : ''}
      ${s.staff ? `<div class="sigcard"><span>🔔 Bord ${s.bord} — Tillkalla personal</span><button class="btn small" data-sig="${s.tabId}" data-which="staff">Kvittera</button></div>` : ''}`).join('');
    $$('#kitchenSignals [data-sig]').forEach(b => b.addEventListener('click', async () => {
      try { await api('/api/kitchen/clear-flags', { token: kitchenToken, body: { tabId: b.dataset.sig, which: b.dataset.which } }); } catch (e) {}
      pollKitchen();
    }));
    $('#kitchenOrders').innerHTML = r.active.map(kitchenCard).join('') || '<p class="muted">Inga aktiva beställningar.</p>';
    $('#kitchenDone').innerHTML = r.done.map(o => `<div class="line"><span>${o.kind === 'takeaway' ? 'Hämtnummer ' + o.pickupNumber : 'Bord ' + o.bord} · ${o.items.map(i => i.qty + '× ' + esc(i.name)).join(', ')}</span><span class="status ${o.status}">${({ klar: 'Klar', avbruten: 'Avbruten' })[o.status]}</span></div>`).join('');
    bindKitchenButtons();
  } catch (e) { kitchenToken = null; sessionStorage.removeItem('qm-kitchen-token'); showKitchenGate(); }
}
function bindKitchenButtons() {
  $$('#kitchenOrders [data-kact]').forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.kid, act = b.dataset.kact;
    if (act === 'avbryt' && !cancelArm[id]) { cancelArm[id] = true; pollKitchen(); return; }
    cancelArm[id] = false;
    try { await api('/api/kitchen/status', { token: kitchenToken, body: { orderId: id, status: act === 'avbryt' ? 'avbruten' : act } }); } catch (e) { alert(e.message); }
    pollKitchen();
  }));
}
function showKitchenGate() { $('#kitchenGate').classList.remove('hidden'); $('#kitchenMain').classList.add('hidden'); }
function showKitchenMain() { $('#kitchenGate').classList.add('hidden'); $('#kitchenMain').classList.remove('hidden'); pollKitchen(); }
$('#kitchenLoginBtn').addEventListener('click', async () => {
  try {
    const r = await api('/api/kitchen/login', { body: { pin: $('#kitchenPin').value } });
    kitchenToken = r.token; sessionStorage.setItem('qm-kitchen-token', kitchenToken);
    $('#kitchenErr').textContent = ''; showKitchenMain();
  } catch (e) { $('#kitchenErr').textContent = e.message; }
});
$('#kitchenLockBtn').addEventListener('click', () => { kitchenToken = null; sessionStorage.removeItem('qm-kitchen-token'); showKitchenGate(); });
if (kitchenToken) showKitchenMain();
setInterval(pollKitchen, 3000);
setInterval(() => { $$('[data-wait]').forEach(el => { el.textContent = waitText(Number(el.dataset.wait)); }); }, 1000);

/* ================= OWNER ================= */
let ownerToken = sessionStorage.getItem('qm-owner-token') || null;
let ownerState = null;
let ownerPinSet = false;
let deleteArm = {};
let photoData = null;
async function ownerInit() {
  try { const r = await api('/api/owner/state-public'); ownerPinSet = r.pinSet; } catch (e) {}
  $('#ownerSetWrap').classList.toggle('hidden', ownerPinSet);
  $('#ownerLoginWrap').classList.toggle('hidden', !ownerPinSet);
  $('#ownerGateBtn').textContent = ownerPinSet ? 'Lås upp' : 'Skapa PIN & lås upp';
  if (ownerToken) { try { await loadOwnerState(); showOwnerMain(); } catch (e) { ownerToken = null; sessionStorage.removeItem('qm-owner-token'); } }
}
$('#ownerGateBtn').addEventListener('click', async () => {
  try {
    let r;
    if (!ownerPinSet) r = await api('/api/owner/set-pin', { body: { pin: $('#ownerNewPin').value } });
    else r = await api('/api/owner/login', { body: { pin: $('#ownerPin').value } });
    ownerToken = r.token; sessionStorage.setItem('qm-owner-token', ownerToken);
    $('#ownerErr').textContent = ''; await loadOwnerState(); showOwnerMain();
  } catch (e) { $('#ownerErr').textContent = e.message; }
});
function showOwnerMain() { $('#ownerGate').classList.add('hidden'); $('#ownerMain').classList.remove('hidden'); renderTiles(); }
$('#ownerLockBtn').addEventListener('click', () => { ownerToken = null; sessionStorage.removeItem('qm-owner-token'); $('#ownerGate').classList.remove('hidden'); $('#ownerMain').classList.add('hidden'); ownerInit(); });
async function loadOwnerState() { ownerState = await api('/api/owner/state', { token: ownerToken }); }
async function refreshOwner() { if (!ownerToken || currentView !== 'owner') return; try { await loadOwnerState(); renderTiles(); renderOpenPanel(); } catch (e) {} }
setInterval(refreshOwner, 8000);

const TILES = [
  ['orders', 'Beställningar', () => (ownerState ? ownerState.newOrders + ' nya' : '')],
  ['tabs', 'Bordsnotor', () => (ownerState ? ownerState.openTabs.length + ' öppna' : '')],
  ['add', 'Lägg till rätt', () => 'Ny rätt i menyn'],
  ['menu', 'Hantera menyn', () => (ownerState ? ownerState.dishes.length + ' rätter' : '')],
  ['stats', 'Statistik & försäljning', () => (ownerState ? 'Idag: ' + kr(ownerState.stats.total) : '')],
  ['qr', 'QR-koder', () => 'Kassa + bord 1–8'],
  ['settings', 'Inställningar', () => 'PIN, omdöme, avsluta dagen'],
];
let openPanel = null;
function renderTiles() {
  if (!ownerState) return;
  $('#ownerTiles').innerHTML = TILES.map(([id, title, desc]) => `<button class="tile" data-tile="${id}"><span class="t">${title}${id === 'orders' && ownerState.newOrders ? `<span class="count">${ownerState.newOrders}</span>` : ''}</span><span class="d">${esc(desc())}</span></button>`).join('');
  $$('#ownerTiles [data-tile]').forEach(b => b.addEventListener('click', () => openOwnerPanel(b.dataset.tile)));
}
function openOwnerPanel(id) {
  openPanel = id;
  $$('.owner-panel').forEach(p => p.classList.add('hidden'));
  $('#ownerTiles').classList.add('hidden');
  $('#panel-' + id).classList.remove('hidden');
  renderOpenPanel();
}
$$('.backBtn').forEach(b => b.addEventListener('click', () => {
  openPanel = null;
  $$('.owner-panel').forEach(p => p.classList.add('hidden'));
  $('#ownerTiles').classList.remove('hidden');
  renderTiles();
}));
/* The owner view auto-refreshes every 8s. Never overwrite a field the owner
   is typing in (or has typed in but not saved yet) — that wiped the kitchen
   note for customers and would do the same to these two settings fields. */
function setFieldIfClean(sel, value) {
  const el = $(sel);
  if (el.dataset.dirty || document.activeElement === el) return;
  el.value = value;
}
['#setReview', '#qrBase'].forEach(sel => $(sel).addEventListener('input', e => { e.target.dataset.dirty = '1'; }));
function renderOpenPanel() {
  if (!ownerState || !openPanel) return;
  if (openPanel === 'orders') renderOwnerOrders();
  if (openPanel === 'tabs') renderOwnerTabs();
  if (openPanel === 'menu') renderOwnerMenu();
  if (openPanel === 'stats') renderOwnerStats();
  if (openPanel === 'qr') renderOwnerQr();
  if (openPanel === 'settings') { setFieldIfClean('#setReview', ownerState.settings.reviewUrl || ''); $('#kp-note').textContent = ownerState.settings.kitchenPinIsDefault ? 'Kökets PIN är fortfarande standardkoden 0000. Byt den gärna här.' : 'Kökspersonalen låser upp köksvyn (Kök) med den här koden.'; }
}
function statusSv(s) { return ({ ny: 'Mottagen', tillagas: 'Tillagas', klar: 'Klar', avbruten: 'Avbruten' })[s]; }
function renderOwnerOrders() {
  $('#ownerOrders').innerHTML = ownerState.orders.map(o => `<div class="card">
    <div class="row" style="justify-content:space-between;"><b>${o.kind === 'takeaway' ? 'Hämtnummer ' + o.pickupNumber : 'Bord ' + o.bord}</b><span class="status ${o.status}">${statusSv(o.status)}</span></div>
    <div class="small muted">${new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${o.name ? ' · ' + esc(o.name) : ''}</div>
    ${orderLinesHtml(o)}${o.note ? `<div class="small muted">📝 ${esc(o.note)}</div>` : ''}
    <div class="line"><span><b>Totalt</b></span><span><b>${kr(o.total)}</b></span></div>
    ${(o.status === 'ny' || o.status === 'tillagas') ? `<div class="row" style="margin-top:8px;">
      ${o.status === 'ny' ? `<button class="btn small" data-oact="tillagas" data-oid="${o.id}">Börja tillaga</button>` : `<button class="btn small green" data-oact="klar" data-oid="${o.id}">Markera klar</button>`}
      <button class="btn small ghost" data-oact="avbruten" data-oid="${o.id}">Avbryt</button></div>` : ''}
  </div>`).join('') || '<p class="muted">Inga beställningar idag ännu.</p>';
  $$('#ownerOrders [data-oact]').forEach(b => b.addEventListener('click', async () => {
    try { await api('/api/kitchen/status', { token: ownerToken, body: { orderId: b.dataset.oid, status: b.dataset.oact } }); } catch (e) { alert(e.message); }
    refreshOwner();
  }));
}
function renderOwnerTabs() {
  $('#ownerTabs').innerHTML = ownerState.openTabs.map(t => `<div class="card">
    <div class="row" style="justify-content:space-between;"><b style="font-size:20px;">Bord ${t.bord}</b><b>${kr(t.total)}</b></div>
    ${t.name ? `<div class="muted">${esc(t.name)}</div>` : ''}
    ${t.billRequested ? '<span class="badge flag">Be om notan</span> ' : ''}${t.staffRequested ? '<span class="badge flag">Tillkalla personal</span>' : ''}
    ${t.orders.map(o => `<div style="margin-top:6px;"><span class="status ${o.status}">${statusSv(o.status)}</span>${orderLinesHtml(o)}</div>`).join('')}
    <div class="row" style="margin-top:10px;">
      <button class="btn small" data-close="${t.id}">Stäng notan</button>
      ${(t.billRequested || t.staffRequested) ? `<button class="btn small ghost" data-clear="${t.id}">Kvittera signaler</button>` : ''}
    </div></div>`).join('') || '<p class="muted">Inga öppna notor.</p>';
  $$('#ownerTabs [data-close]').forEach(b => b.addEventListener('click', async () => { await api('/api/owner/close-tab', { token: ownerToken, body: { tabId: b.dataset.close } }); refreshOwner(); }));
  $$('#ownerTabs [data-clear]').forEach(b => b.addEventListener('click', async () => { await api('/api/owner/clear-flags', { token: ownerToken, body: { tabId: b.dataset.clear } }); refreshOwner(); }));
}
/* ---- dish form ---- */
function extraRow(e) {
  return `<div class="row extra-row"><input type="text" placeholder="Namn, t.ex. Extra ost" value="${esc(e ? e.name : '')}" class="ex-name"><input type="number" placeholder="kr" value="${e ? e.price : ''}" class="ex-price" style="max-width:110px;"><button type="button" class="btn ghost small ex-del" style="flex:none;">✕</button></div>`;
}
function bindExtraRows() { $$('#df-extras .ex-del').forEach(b => b.addEventListener('click', () => { b.closest('.extra-row').remove(); })); }
$('#df-addExtra').addEventListener('click', () => { $('#df-extras').insertAdjacentHTML('beforeend', extraRow()); bindExtraRows(); });
$('#df-photo').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, 800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    photoData = c.toDataURL('image/jpeg', 0.82);
    $('#df-photoPreview').innerHTML = `<img src="${photoData}" style="width:110px;height:110px;object-fit:cover;border-radius:10px;"> <button type="button" class="btn ghost small" id="df-photoRemove">Ta bort foto</button>`;
    $('#df-photoRemove').addEventListener('click', () => { photoData = null; $('#df-photoPreview').innerHTML = ''; $('#df-photo').value = ''; });
    URL.revokeObjectURL(img.src);
  };
  img.src = URL.createObjectURL(f);
});
function resetDishForm() { ['df-id', 'df-name', 'df-desc', 'df-tags'].forEach(id => $('#' + id).value = ''); $('#df-price').value = 129; $('#df-category').value = 'Grill'; $('#df-extras').innerHTML = ''; $('#df-photoPreview').innerHTML = ''; $('#df-photo').value = ''; photoData = null; $('#dishFormTitle').textContent = 'Lägg till rätt'; $('#df-err').textContent = ''; }
$('#df-cancel').addEventListener('click', resetDishForm);
$('#df-save').addEventListener('click', async () => {
  const extras = $$('#df-extras .extra-row').map(r => ({ name: r.querySelector('.ex-name').value.trim(), price: Number(r.querySelector('.ex-price').value) })).filter(e => e.name && e.price > 0);
  const dish = { id: $('#df-id').value || undefined, name: $('#df-name').value.trim(), desc: $('#df-desc').value.trim(), price: Number($('#df-price').value), category: $('#df-category').value.trim() || 'Övrigt', tags: $('#df-tags').value.split(',').map(s => s.trim()).filter(Boolean), photo: photoData, extras, available: true };
  try {
    const r = await api('/api/owner/dish', { token: ownerToken, body: { dish } });
    MENU.dishes = r.dishes; resetDishForm(); await loadOwnerState(); renderTiles(); renderMenu(); openOwnerPanel('menu');
  } catch (e) { $('#df-err').textContent = e.message; }
});
function renderOwnerMenu() {
  $('#ownerMenuList').innerHTML = ownerState.dishes.map(d => `<div class="card">
    <div class="row" style="justify-content:space-between;"><b>${esc(d.name)}</b><span>${kr(d.price)}</span></div>
    <div class="small muted">${esc(d.desc)}</div>
    <div class="small muted">${esc(d.category)}${(d.tags || []).length ? ' · ' + d.tags.map(esc).join(', ') : ''}${(d.extras || []).length ? ' · Tillval: ' + d.extras.map(e => esc(e.name) + ' +' + e.price + ' kr').join(', ') : ''}</div>
    ${d.photo ? `<img src="${d.photo}" style="width:70px;height:70px;object-fit:cover;border-radius:8px;margin-top:6px;">` : ''}
    <div class="row" style="margin-top:8px;">
      <label style="flex:none;"><input type="checkbox" data-avail="${d.id}" ${d.available ? 'checked' : ''} style="width:18px;height:18px;vertical-align:-3px;"> Tillgänglig</label>
      <button class="btn small ghost" data-edit="${d.id}">Redigera</button>
      <button class="btn small ${deleteArm[d.id] ? 'red' : 'ghost'}" data-del="${d.id}">${deleteArm[d.id] ? 'Ja, ta bort' : 'Ta bort rätten'}</button>
    </div></div>`).join('');
  $$('#ownerMenuList [data-avail]').forEach(cb => cb.addEventListener('change', async () => {
    const d = ownerState.dishes.find(x => x.id === cb.dataset.avail);
    const r = await api('/api/owner/dish', { token: ownerToken, body: { dish: { ...d, available: cb.checked } } });
    MENU.dishes = r.dishes; await loadOwnerState(); renderMenu();
  }));
  $$('#ownerMenuList [data-edit]').forEach(b => b.addEventListener('click', () => {
    const d = ownerState.dishes.find(x => x.id === b.dataset.edit);
    resetDishForm();
    $('#df-id').value = d.id; $('#df-name').value = d.name; $('#df-desc').value = d.desc || ''; $('#df-price').value = d.price; $('#df-category').value = d.category || ''; $('#df-tags').value = (d.tags || []).join(', ');
    photoData = d.photo || null;
    if (photoData) $('#df-photoPreview').innerHTML = `<img src="${photoData}" style="width:110px;height:110px;object-fit:cover;border-radius:10px;">`;
    $('#df-extras').innerHTML = (d.extras || []).map(extraRow).join(''); bindExtraRows();
    $('#dishFormTitle').textContent = 'Redigera rätt';
    openOwnerPanel('add');
  }));
  $$('#ownerMenuList [data-del]').forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.del;
    if (!deleteArm[id]) { deleteArm[id] = true; renderOwnerMenu(); return; }
    deleteArm[id] = false;
    const r = await api('/api/owner/dish-delete', { token: ownerToken, body: { id } });
    MENU.dishes = r.dishes; await loadOwnerState(); renderOwnerMenu(); renderMenu(); renderTiles();
  }));
}
function renderOwnerStats() {
  const s = ownerState.stats;
  const x = ownerState.statsX || { month: { total: 0, orderCount: 0, topDishes: [] }, days: [], customers: [] };
  $('#ownerStats').innerHTML = `<div class="card"><h2>${kr(s.total)}</h2><div class="sub">Dagens försäljning · ${s.orderCount} beställningar</div>
    <h3 style="margin-top:12px;">Mest beställda rätter idag</h3>${s.topDishes.map(d => `<div class="line"><span>${esc(d.name)}</span><span>${d.qty} st</span></div>`).join('') || '<p class="muted">Inget ännu.</p>'}</div>
  <div class="card"><h2>${kr(x.month.total)}</h2><div class="sub">Denna månads försäljning · ${x.month.orderCount} beställningar</div>
    <h3 style="margin-top:12px;">Mest beställda rätter denna månad</h3>${x.month.topDishes.map(d => `<div class="line"><span>${esc(d.name)}</span><span>${d.qty} st</span></div>`).join('') || '<p class="muted">Inget ännu.</p>'}</div>
  <div class="card"><h3>Per dag — denna månad</h3>${x.days.map(d => `<div class="line"><span>${esc(d.date)}</span><span>${d.orderCount} best. · <b>${kr(d.total)}</b></span></div>`).join('') || '<p class="muted">Inget ännu.</p>'}</div>
  <div class="card"><h3>Återkommande kunder</h3>${x.customers.map(c => `<div class="line"><span>${esc(c.name)}</span><span>${c.visits} besök · ${kr(c.total)}</span></div>`).join('') || '<p class="muted">Inga namngivna kunder ännu.</p>'}
    <div class="small muted" style="margin-top:6px;">Räknas på namnet kunden själv anger vid beställning (valfritt) — kunder utan namn syns inte här. En bordsnota räknas som ett besök.</div></div>`;
  $('#ownerArchive').innerHTML = ownerState.archive.map(a => `<div class="card"><div class="row" style="justify-content:space-between;"><b>${esc(a.date)}</b><b>${kr(a.total)}</b></div><div class="small muted">${a.orderCount} beställningar${a.topDishes && a.topDishes.length ? ' · Mest: ' + a.topDishes.map(d => esc(d.name) + ' ×' + d.qty).join(', ') : ''}</div></div>`).join('') || '<p class="muted">Inga tidigare dagar arkiverade ännu.</p>';
}
function renderOwnerQr() {
  const base = (ownerState.settings.baseUrl || location.origin).replace(/\/$/, '');
  setFieldIfClean('#qrBase', ownerState.settings.baseUrl || '');
  const qr = u => 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(u);
  const cards = [`<div class="qrcard"><img src="${qr(base + '/')}" alt="QR"><div class="qt">Allmän kod — vid kassan</div><div class="ql">${esc(base)}/</div></div>`];
  for (let n = 1; n <= 8; n++) {
    const u = `${base}/?bord=${n}&kod=${ownerState.tables[n]}`;
    cards.push(`<div class="qrcard"><img src="${qr(u)}" alt="QR"><div class="qt">Bord ${n}</div><div class="ql">${esc(u)}</div></div>`);
  }
  $('#qrGrid').innerHTML = cards.join('');
}
$('#qrSave').addEventListener('click', async () => { await api('/api/owner/settings', { token: ownerToken, body: { settings: { baseUrl: $('#qrBase').value.trim() } } }); delete $('#qrBase').dataset.dirty; $('#qrSaved').textContent = 'Sparat ✓'; await loadOwnerState(); renderOwnerQr(); setTimeout(() => $('#qrSaved').textContent = '', 2000); });
$('#setReviewSave').addEventListener('click', async () => { await api('/api/owner/settings', { token: ownerToken, body: { settings: { reviewUrl: $('#setReview').value.trim() } } }); delete $('#setReview').dataset.dirty; MENU.reviewUrl = $('#setReview').value.trim(); $('#setReviewOk').textContent = 'Sparat ✓'; setTimeout(() => $('#setReviewOk').textContent = '', 2000); });
$('#cp-save').addEventListener('click', async () => {
  try { await api('/api/owner/change-pin', { token: ownerToken, body: { currentPin: $('#cp-cur').value, newPin: $('#cp-new').value } }); $('#cp-err').textContent = ''; $('#cp-cur').value = ''; $('#cp-new').value = ''; alert('Ägar-PIN bytt ✓'); }
  catch (e) { $('#cp-err').textContent = e.message; }
});
$('#kp-save').addEventListener('click', async () => {
  try { await api('/api/owner/kitchen-pin', { token: ownerToken, body: { ownerPin: $('#kp-owner').value, kitchenPin: $('#kp-new').value } }); $('#kp-err').textContent = ''; $('#kp-owner').value = ''; $('#kp-new').value = ''; await loadOwnerState(); renderOpenPanel(); alert('Kökets PIN satt ✓'); }
  catch (e) { $('#kp-err').textContent = e.message; }
});
let endDayArm = false;
$('#ed-btn').addEventListener('click', async () => {
  if (!endDayArm) { endDayArm = true; $('#ed-btn').textContent = 'Är du säker? Tryck igen för att avsluta dagen'; setTimeout(() => { endDayArm = false; $('#ed-btn').textContent = 'Avsluta dagen / Börja ny dag'; }, 4000); return; }
  endDayArm = false; $('#ed-btn').textContent = 'Avsluta dagen / Börja ny dag';
  try { await api('/api/owner/end-day', { token: ownerToken, body: { pin: $('#ed-pin').value } }); $('#ed-pin').value = ''; $('#ed-err').textContent = ''; await refreshOwner(); alert('Dagen är avslutad. Ny dag börjar nu ✓'); }
  catch (e) { $('#ed-err').textContent = e.message; }
});

/* ================= boot ================= */
(async function boot() {
  try { const m = await api('/api/menu'); MENU = m; } catch (e) {}
  await initCustomer();
  ownerInit();
})();
