'use strict';
/*
 * QR-meny – standalone restaurant QR menu + table ordering system.
 * Plain Node.js, zero dependencies. Data in a local JSON file (data.json).
 * Run: npm start   (PORT env or 3000)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

/* Host environment (e.g. Render dashboard → Environment). On hosts with an
 * ephemeral filesystem (Render free tier: data.json is lost on redeploy,
 * restart AND spin-down after ~15 min idle) these values are re-applied on
 * every boot, so the owner/kitchen PINs, the QR base URL and the per-table
 * codes survive a reset instead of reverting to "first visitor claims the
 * owner PIN", kitchen 0000 and freshly random table codes.
 *   OWNER_PIN         4–8 digits; when set, first-visitor PIN creation is off
 *   KITCHEN_PIN       4–8 digits, different from OWNER_PIN
 *   BASE_URL          public address used in QR codes, e.g. https://…onrender.com
 *   TABLE_CODE_SECRET long random string; table codes are derived from it,
 *                     so printed QR codes stay valid across resets
 * PINs set here are the source of truth: changing a PIN in the owner UI
 * lasts only until the next restart on an ephemeral host. */
function envPin(name) {
  const v = String(process.env[name] || '').trim();
  if (!v) return null;
  if (!/^\d{4,8}$/.test(v)) { console.warn(name + ' ignored: must be 4-8 digits.'); return null; }
  return v;
}
const ENV_OWNER_PIN = envPin('OWNER_PIN');
const ENV_KITCHEN_PIN = envPin('KITCHEN_PIN');
const ENV_BASE_URL = String(process.env.BASE_URL || '').trim().replace(/\/+$/, '');
const TABLE_CODE_SECRET = String(process.env.TABLE_CODE_SECRET || '').trim();
function tableCodes() {
  const tables = {};
  for (let i = 1; i <= 8; i++) {
    tables[i] = TABLE_CODE_SECRET
      ? crypto.createHmac('sha256', TABLE_CODE_SECRET).update('bord:' + i).digest('hex').slice(0, 8)
      : crypto.randomBytes(4).toString('hex');
  }
  return tables;
}

/* ---------------- PIN hashing ---------------- */
function hashPin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return salt + ':' + hash;
}
function verifyPin(pin, stored) {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(test, 'hex'));
}

/* ---------------- Seed data ---------------- */
function dish(id, name, desc, category, tags) {
  return { id, name, desc, price: 129, category, tags: tags || [], photo: null, available: true, extras: [] };
}
function seed() {
  const tables = tableCodes();
  return {
    dishes: [
      dish('adana', 'Adana', 'Kryddat spett av lamm- och nötfärs med ris, grillad tomat, sallad och vitlökssås.', 'Grill', ['Stark']),
      dish('urfa', 'Urfa', 'Milt kryddat spett av lamm- och nötfärs med ris, sallad och sås.', 'Grill', []),
      dish('tavuk-sis', 'Tavuk Şiş', 'Marinerade kycklingspett med ris, sallad och vitlökssås.', 'Grill', []),
      dish('mix-1', 'Mix 1', 'Adana och kycklingspett med ris, sallad och såser.', 'Grill', []),
      dish('mix-2', 'Mix 2', 'Adana, urfa och kycklingspett med ris, sallad och såser.', 'Grill', []),
      dish('lax', 'Lax', 'Grillad lax med ris eller pommes, sallad och citronsås.', 'Grill', []),
      dish('kofte', 'Köfte', 'Nötfärsköfte med ris, sallad och sås.', 'Grill', []),
      dish('tavuk-kanat', 'Tavuk Kanat', 'Grillade kycklingvingar med pommes, sallad och sås.', 'Grill', []),
      dish('halloumi', 'Halloumispett', 'Grillad halloumi med grönsaker, ris och sallad.', 'Vegetariskt', ['Vegetarisk']),
      dish('falafel', 'Falafel tallrik', 'Falafel med ris, sallad, hummus och tahinisås.', 'Vegetariskt', ['Vegetarisk']),
      dish('kebab', 'Kebab tallrik', 'Kebabkött med pommes eller ris, sallad och såser.', 'Grill', []),
      dish('pizza', 'Pizza (valfri)', 'Valfri pizza från pizzamenyn. Dryck ingår.', 'Pizza', []),
      dish('rodspatta', 'Rödspätta', 'Stekt rödspätta med kokt potatis eller pommes, sallad och remouladsås.', 'Fisk', []),
    ],
    tables,               // bord number -> unique code
    tabs: [],              // {id, bord, name, open, createdAt, closedAt, billRequested, staffRequested}
    orders: [],            // {id, kind, tabId, bord, pickupNumber, name, items, note, status, createdAt}
    settings: {
      ownerPinHash: ENV_OWNER_PIN ? hashPin(ENV_OWNER_PIN) : null, // else owner creates on first use
      kitchenPinHash: hashPin(ENV_KITCHEN_PIN || '0000'),
      kitchenPinIsDefault: !ENV_KITCHEN_PIN,
      reviewUrl: '',
      baseUrl: ENV_BASE_URL,
    },
    dayStart: Date.now(),   // start of current business day instance
    dayKey: stockholmDayKey(Date.now()),
    archive: [],            // [{date, total, orderCount, topDishes:[{name, qty}]}] last 14 days
  };
}

/* ---------------- State ---------------- */
let state;
function save() {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 1));
  fs.renameSync(tmp, DATA_FILE);
}
function applyEnvSettings() {
  // Re-assert host-provided settings on every boot (see env note at top).
  if (ENV_OWNER_PIN) state.settings.ownerPinHash = hashPin(ENV_OWNER_PIN);
  if (ENV_KITCHEN_PIN) {
    state.settings.kitchenPinHash = hashPin(ENV_KITCHEN_PIN);
    state.settings.kitchenPinIsDefault = false;
  }
  if (ENV_BASE_URL) state.settings.baseUrl = ENV_BASE_URL;
  if (TABLE_CODE_SECRET) state.tables = tableCodes();
}
function load() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      state = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      applyEnvSettings();
      save();
      return;
    } catch (e) { /* reseed */ }
  }
  state = seed();
  save();
}

/* ---------------- Day handling (Europe/Stockholm) ---------------- */
function stockholmDayKey(ts) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts));
}
function dayStats(fromTs) {
  const todays = state.orders.filter(o => o.createdAt >= fromTs && o.status !== 'avbruten');
  let total = 0; const counts = {};
  for (const o of todays) {
    total += orderTotal(o);
    for (const it of o.items) counts[it.name] = (counts[it.name] || 0) + it.qty;
  }
  const topDishes = Object.entries(counts).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 5);
  return { total, orderCount: todays.length, topDishes };
}
function extendedStats() {
  const valid = state.orders.filter(o => o.status !== 'avbruten');
  const monthPrefix = stockholmDayKey(Date.now()).slice(0, 7); // YYYY-MM, Europe/Stockholm
  const monthOrders = valid.filter(o => stockholmDayKey(o.createdAt).startsWith(monthPrefix));
  const sum = list => list.reduce((a, o) => a + orderTotal(o), 0);
  const topOf = list => {
    const counts = {};
    for (const o of list) for (const it of o.items) counts[it.name] = (counts[it.name] || 0) + it.qty;
    return Object.entries(counts).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 5);
  };
  const byDay = {};
  for (const o of monthOrders) {
    const k = stockholmDayKey(o.createdAt);
    if (!byDay[k]) byDay[k] = { date: k, total: 0, orderCount: 0 };
    byDay[k].total += orderTotal(o); byDay[k].orderCount += 1;
  }
  const days = Object.values(byDay).sort((a, b) => (a.date < b.date ? 1 : -1));
  const byCustomer = {};
  for (const o of valid) {
    const name = String(o.name || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!byCustomer[key]) byCustomer[key] = { name, visits: 0, orders: 0, total: 0, tabs: new Set() };
    const c = byCustomer[key];
    c.orders += 1; c.total += orderTotal(o);
    if (o.kind === 'takeaway') c.visits += 1; else if (o.tabId) c.tabs.add(o.tabId);
  }
  const customers = Object.values(byCustomer).map(c => ({ name: c.name, visits: c.visits + c.tabs.size, orders: c.orders, total: c.total }))
    .sort((a, b) => b.visits - a.visits || b.total - a.total).slice(0, 10);
  return {
    month: { total: sum(monthOrders), orderCount: monthOrders.length, topDishes: topOf(monthOrders) },
    days, customers,
  };
}
function archiveCurrentDay(label) {
  const s = dayStats(state.dayStart);
  if (s.orderCount > 0) {
    state.archive.unshift({ date: label, total: s.total, orderCount: s.orderCount, topDishes: s.topDishes });
    state.archive = state.archive.slice(0, 14);
  }
  // Close all open tabs — customers are released to the "Tack för besöket!" state.
  for (const t of state.tabs) if (t.open) { t.open = false; t.closedAt = Date.now(); }
}
function rolloverIfNeeded() {
  const today = stockholmDayKey(Date.now());
  if (state.dayKey !== today) {
    archiveCurrentDay(state.dayKey);
    state.dayStart = Date.now();
    state.dayKey = today;
    save();
  }
}

/* ---------------- Helpers ---------------- */
function orderTotal(o) {
  return o.items.reduce((sum, it) => sum + it.qty * (it.price + (it.extras || []).reduce((a, e) => a + e.price, 0)), 0);
}
function tabTotal(tab) {
  return state.orders.filter(o => o.tabId === tab.id && o.status !== 'avbruten').reduce((s, o) => s + orderTotal(o), 0);
}
function publicOrder(o) {
  return {
    id: o.id, kind: o.kind, bord: o.bord || null, pickupNumber: o.pickupNumber || null,
    name: o.name, items: o.items, note: o.note || '', status: o.status,
    total: orderTotal(o), createdAt: o.createdAt,
    round: o.tabId ? state.orders.filter(x => x.tabId === o.tabId && x.createdAt <= o.createdAt).length : null,
  };
}
function publicTab(tab) {
  const orders = state.orders.filter(o => o.tabId === tab.id).sort((a, b) => a.createdAt - b.createdAt).map(publicOrder);
  return {
    id: tab.id, bord: tab.bord, name: tab.name, open: tab.open,
    billRequested: !!tab.billRequested, staffRequested: !!tab.staffRequested,
    orders, total: tabTotal(tab),
  };
}
function findOpenTab(bord) { return state.tabs.find(t => t.bord === Number(bord) && t.open); }

/* ---------------- Auth tokens (in-memory) ---------------- */
const tokens = new Map(); // token -> {role, exp}
function issueToken(role) {
  const t = crypto.randomBytes(20).toString('hex');
  tokens.set(t, { role, exp: Date.now() + 1000 * 60 * 60 * 12 });
  return t;
}
function authRole(req) {
  const t = req.headers['x-token'];
  if (!t) return null;
  const rec = tokens.get(t);
  if (!rec || rec.exp < Date.now()) { tokens.delete(t); return null; }
  return rec.role;
}

/* PIN guessing guard: 4–8 digit PINs need throttling. After 5 failed
 * attempts for a role from one address, further attempts from that address
 * are refused for 15 minutes. In-memory only (a restart clears it), which
 * still turns an online brute-force of a 4-digit PIN from minutes into
 * something impractical between restarts. */
const pinFailures = new Map(); // role|ip -> {count, lockedUntil}
function clientIp(req) {
  // Behind Render's proxy the socket address is the proxy's, shared by
  // everyone; the first X-Forwarded-For entry is the real visitor there.
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xff || req.socket.remoteAddress || '';
}
function pinLocked(req, role) {
  const rec = pinFailures.get(role + '|' + clientIp(req));
  return !!(rec && rec.lockedUntil > Date.now());
}
function pinFailed(req, role) {
  const key = role + '|' + clientIp(req);
  const rec = pinFailures.get(key) || { count: 0, lockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= 5) { rec.lockedUntil = Date.now() + 15 * 60 * 1000; rec.count = 0; }
  pinFailures.set(key, rec);
}
function pinSucceeded(req, role) {
  pinFailures.delete(role + '|' + clientIp(req));
}

/* ---------------- HTTP plumbing ---------------- */
function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 8 * 1024 * 1024) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { resolve({}); } });
    req.on('error', reject);
  });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

function buildItems(rawItems) {
  // Validate items against the live menu; snapshot names/prices/extras.
  const items = [];
  for (const ri of rawItems || []) {
    const d = state.dishes.find(x => x.id === ri.dishId);
    if (!d || !d.available) continue;
    const extras = [];
    for (const eid of ri.extras || []) {
      const e = (d.extras || []).find(x => x.id === eid);
      if (e) extras.push({ name: e.name, price: e.price });
    }
    items.push({ dishId: d.id, name: d.name, price: d.price, qty: Math.max(1, Math.min(20, Number(ri.qty) || 1)), extras, note: String(ri.note || '').slice(0, 200) });
  }
  return items;
}

/* ---------------- API ---------------- */
async function api(req, res, url) {
  const p = url.pathname;
  const body = req.method === 'POST' ? await readBody(req) : {};

  /* ----- public / customer ----- */
  if (p === '/api/menu') {
    return sendJson(res, 200, {
      dishes: state.dishes.map(d => ({ ...d })),
      reviewUrl: state.settings.reviewUrl || '',
      dayKey: state.dayKey,
    });
  }
  if (p === '/api/entry') { // validate a per-table code link
    const bord = Number(url.searchParams.get('bord'));
    const kod = url.searchParams.get('kod') || '';
    if (!state.tables[bord] || state.tables[bord] !== kod) return sendJson(res, 403, { error: 'Ogiltig bordskod.' });
    const tab = findOpenTab(bord);
    return sendJson(res, 200, { bord, tab: tab ? publicTab(tab) : null });
  }
  if (p === '/api/tab/open') { // open/join tab — via table code OR via general code (table number only)
    const bord = Number(body.bord);
    if (!state.tables[bord]) return sendJson(res, 400, { error: 'Okänt bordsnummer.' });
    if (body.kod !== undefined && body.kod !== null && body.kod !== '') {
      if (state.tables[bord] !== body.kod) return sendJson(res, 403, { error: 'Ogiltig bordskod.' });
    }
    let tab = findOpenTab(bord);
    if (!tab) {
      tab = { id: crypto.randomUUID(), bord, name: String(body.name || '').slice(0, 60), open: true, createdAt: Date.now(), closedAt: null, billRequested: false, staffRequested: false };
      state.tabs.push(tab);
    } else if (body.name && !tab.name) tab.name = String(body.name).slice(0, 60);
    save();
    return sendJson(res, 200, { tab: publicTab(tab) });
  }
  if (p === '/api/tab') { // poll a tab (customer device)
    const bord = Number(url.searchParams.get('bord'));
    const tabId = url.searchParams.get('tab');
    let tab = tabId ? state.tabs.find(t => t.id === tabId) : findOpenTab(bord);
    if (!tab) return sendJson(res, 200, { tab: null });
    return sendJson(res, 200, { tab: publicTab(tab) });
  }
  if (p === '/api/tab/order') { // add a round to a table tab
    const bord = Number(body.bord);
    if (body.kod && state.tables[bord] !== body.kod) return sendJson(res, 403, { error: 'Ogiltig bordskod.' });
    let tab = body.tabId ? state.tabs.find(t => t.id === body.tabId && t.open) : findOpenTab(bord);
    if (!tab) return sendJson(res, 400, { error: 'Ingen öppen nota för bordet.' });
    const items = buildItems(body.items);
    if (!items.length) return sendJson(res, 400, { error: 'Tom beställning.' });
    const order = { id: crypto.randomUUID(), kind: 'table', tabId: tab.id, bord: tab.bord, name: tab.name, items, note: String(body.note || '').slice(0, 200), status: 'ny', createdAt: Date.now() };
    state.orders.push(order);
    tab.billRequested = tab.billRequested; // unchanged
    save();
    return sendJson(res, 200, { order: publicOrder(order), tab: publicTab(tab) });
  }
  if (p === '/api/takeaway/order') {
    const items = buildItems(body.items);
    if (!items.length) return sendJson(res, 400, { error: 'Tom beställning.' });
    const used = state.orders.filter(o => o.kind === 'takeaway' && o.createdAt >= state.dayStart && o.pickupNumber).length;
    const order = { id: crypto.randomUUID(), kind: 'takeaway', tabId: null, bord: null, pickupNumber: used + 1, name: String(body.name || '').slice(0, 60), items, note: String(body.note || '').slice(0, 200), status: 'ny', createdAt: Date.now() };
    state.orders.push(order);
    save();
    return sendJson(res, 200, { order: publicOrder(order) });
  }
  if (p === '/api/order-status') { // customer tracking for takeaway orders
    const ids = (url.searchParams.get('ids') || '').split(',').filter(Boolean);
    const orders = state.orders.filter(o => ids.includes(o.id)).map(publicOrder);
    return sendJson(res, 200, { orders });
  }
  if (p === '/api/tab/request-bill' || p === '/api/tab/call-staff') {
    const tab = state.tabs.find(t => t.id === body.tabId && t.open);
    if (!tab) return sendJson(res, 400, { error: 'Ingen öppen nota.' });
    if (p.endsWith('request-bill')) { tab.billRequested = true; tab.billAt = Date.now(); } else { tab.staffRequested = true; tab.staffAt = Date.now(); }
    save();
    return sendJson(res, 200, { tab: publicTab(tab) });
  }

  /* ----- kitchen ----- */
  if (p === '/api/kitchen/login') {
    if (pinLocked(req, 'kitchen')) return sendJson(res, 429, { error: 'För många försök. Vänta 15 minuter.' });
    if (!verifyPin(body.pin, state.settings.kitchenPinHash)) { pinFailed(req, 'kitchen'); return sendJson(res, 403, { error: 'Fel PIN-kod.' }); }
    pinSucceeded(req, 'kitchen');
    return sendJson(res, 200, { token: issueToken('kitchen'), isDefault: !!state.settings.kitchenPinIsDefault });
  }
  if (p === '/api/kitchen/orders') {
    if (authRole(req) !== 'kitchen' && authRole(req) !== 'owner') return sendJson(res, 401, { error: 'Logga in.' });
    const active = state.orders.filter(o => o.createdAt >= state.dayStart && (o.status === 'ny' || o.status === 'tillagas')).sort((a, b) => a.createdAt - b.createdAt).map(publicOrder);
    const done = state.orders.filter(o => o.createdAt >= state.dayStart && (o.status === 'klar' || o.status === 'avbruten')).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10).map(publicOrder);
    const signals = state.tabs.filter(t => t.open && (t.billRequested || t.staffRequested)).map(t => ({ tabId: t.id, bord: t.bord, bill: !!t.billRequested, staff: !!t.staffRequested, billAt: t.billAt || null, staffAt: t.staffAt || null }));
    return sendJson(res, 200, { active, done, signals });
  }
  if (p === '/api/kitchen/clear-flags') {
    if (authRole(req) !== 'kitchen' && authRole(req) !== 'owner') return sendJson(res, 401, { error: 'Logga in.' });
    const tab = state.tabs.find(t => t.id === body.tabId);
    if (tab) {
      if (body.which !== 'staff') { tab.billRequested = false; tab.billAt = null; }
      if (body.which !== 'bill') { tab.staffRequested = false; tab.staffAt = null; }
      save();
    }
    return sendJson(res, 200, { ok: true });
  }
  if (p === '/api/kitchen/status') {
    if (authRole(req) !== 'kitchen' && authRole(req) !== 'owner') return sendJson(res, 401, { error: 'Logga in.' });
    const o = state.orders.find(x => x.id === body.orderId);
    if (!o) return sendJson(res, 404, { error: 'Beställningen finns inte.' });
    if (!['tillagas', 'klar', 'avbruten'].includes(body.status)) return sendJson(res, 400, { error: 'Fel status.' });
    o.status = body.status;
    save();
    return sendJson(res, 200, { order: publicOrder(o) });
  }

  /* ----- owner ----- */
  if (p === '/api/owner/state-public') {
    return sendJson(res, 200, { pinSet: !!state.settings.ownerPinHash });
  }
  if (p === '/api/owner/set-pin') { // first use only
    if (state.settings.ownerPinHash) return sendJson(res, 400, { error: 'Ägar-PIN är redan satt.' });
    if (!/^\d{4,8}$/.test(String(body.pin || ''))) return sendJson(res, 400, { error: 'PIN ska vara 4–8 siffror.' });
    state.settings.ownerPinHash = hashPin(body.pin);
    save();
    return sendJson(res, 200, { token: issueToken('owner') });
  }
  if (p === '/api/owner/login') {
    if (pinLocked(req, 'owner')) return sendJson(res, 429, { error: 'För många försök. Vänta 15 minuter.' });
    if (!verifyPin(body.pin, state.settings.ownerPinHash)) { pinFailed(req, 'owner'); return sendJson(res, 403, { error: 'Fel PIN-kod.' }); }
    pinSucceeded(req, 'owner');
    return sendJson(res, 200, { token: issueToken('owner') });
  }
  // everything below needs owner role
  if (p.startsWith('/api/owner/')) {
    if (authRole(req) !== 'owner') return sendJson(res, 401, { error: 'Logga in som ägare.' });

    if (p === '/api/owner/state') {
      const openTabs = state.tabs.filter(t => t.open).map(publicTab);
      const orders = state.orders.filter(o => o.createdAt >= state.dayStart).sort((a, b) => b.createdAt - a.createdAt).map(publicOrder);
      return sendJson(res, 200, {
        dishes: state.dishes, tables: state.tables, openTabs, orders,
        stats: dayStats(state.dayStart), statsX: extendedStats(), archive: state.archive,
        settings: { reviewUrl: state.settings.reviewUrl, baseUrl: state.settings.baseUrl, kitchenPinIsDefault: !!state.settings.kitchenPinIsDefault },
        newOrders: state.orders.filter(o => o.createdAt >= state.dayStart && o.status === 'ny').length,
      });
    }
    if (p === '/api/owner/dish') { // create or update
      const d = body.dish || {};
      if (!d.name || !(Number(d.price) > 0)) return sendJson(res, 400, { error: 'Namn och pris krävs.' });
      const clean = {
        name: String(d.name).slice(0, 80), desc: String(d.desc || '').slice(0, 400),
        price: Math.round(Number(d.price)), category: String(d.category || 'Övrigt').slice(0, 40),
        tags: Array.isArray(d.tags) ? d.tags.map(t => String(t).slice(0, 30)).slice(0, 6) : [],
        photo: typeof d.photo === 'string' && d.photo.startsWith('data:image/') ? d.photo : null,
        available: d.available !== false,
        extras: Array.isArray(d.extras) ? d.extras.filter(e => e && e.name && Number(e.price) > 0).map(e => ({ id: e.id || crypto.randomUUID(), name: String(e.name).slice(0, 40), price: Math.round(Number(e.price)) })) : [],
      };
      if (d.id) {
        const ex = state.dishes.find(x => x.id === d.id);
        if (!ex) return sendJson(res, 404, { error: 'Rätten finns inte.' });
        Object.assign(ex, clean);
      } else {
        state.dishes.push({ id: crypto.randomUUID(), ...clean });
      }
      save();
      return sendJson(res, 200, { dishes: state.dishes });
    }
    if (p === '/api/owner/dish-delete') {
      state.dishes = state.dishes.filter(x => x.id !== body.id);
      save();
      return sendJson(res, 200, { dishes: state.dishes });
    }
    if (p === '/api/owner/close-tab') {
      const tab = state.tabs.find(t => t.id === body.tabId);
      if (!tab) return sendJson(res, 404, { error: 'Notan finns inte.' });
      tab.open = false; tab.closedAt = Date.now(); tab.billRequested = false; tab.staffRequested = false;
      save();
      return sendJson(res, 200, { ok: true });
    }
    if (p === '/api/owner/clear-flags') {
      const tab = state.tabs.find(t => t.id === body.tabId);
      if (tab) { tab.billRequested = false; tab.staffRequested = false; save(); }
      return sendJson(res, 200, { ok: true });
    }
    if (p === '/api/owner/settings') {
      const s = body.settings || {};
      if (typeof s.reviewUrl === 'string') state.settings.reviewUrl = s.reviewUrl.slice(0, 300);
      if (typeof s.baseUrl === 'string') state.settings.baseUrl = s.baseUrl.slice(0, 300);
      save();
      return sendJson(res, 200, { ok: true });
    }
    if (p === '/api/owner/change-pin') {
      if (!verifyPin(body.currentPin, state.settings.ownerPinHash)) return sendJson(res, 403, { error: 'Nuvarande PIN är fel.' });
      if (!/^\d{4,8}$/.test(String(body.newPin || ''))) return sendJson(res, 400, { error: 'Ny PIN ska vara 4–8 siffror.' });
      state.settings.ownerPinHash = hashPin(body.newPin);
      save();
      return sendJson(res, 200, { ok: true });
    }
    if (p === '/api/owner/kitchen-pin') { // requires owner PIN re-entry
      if (!verifyPin(body.ownerPin, state.settings.ownerPinHash)) return sendJson(res, 403, { error: 'Ägar-PIN är fel.' });
      if (!/^\d{4,8}$/.test(String(body.kitchenPin || ''))) return sendJson(res, 400, { error: 'Kökets PIN ska vara 4–8 siffror.' });
      if (verifyPin(body.kitchenPin, state.settings.ownerPinHash)) return sendJson(res, 400, { error: 'Kökets PIN ska vara en annan kod än ägar-PIN.' });
      state.settings.kitchenPinHash = hashPin(body.kitchenPin);
      state.settings.kitchenPinIsDefault = String(body.kitchenPin) === '0000';
      save();
      return sendJson(res, 200, { ok: true });
    }
    if (p === '/api/owner/end-day') {
      if (!verifyPin(body.pin, state.settings.ownerPinHash)) return sendJson(res, 403, { error: 'Fel PIN-kod.' });
      archiveCurrentDay(state.dayKey);
      state.dayStart = Date.now();
      save();
      return sendJson(res, 200, { ok: true, archive: state.archive });
    }
  }
  return sendJson(res, 404, { error: 'Okänd adress.' });
}

/* ---------------- Server ---------------- */
load();
const server = http.createServer(async (req, res) => {
  try {
    rolloverIfNeeded();
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    // static files
    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const filePath = path.join(PUBLIC_DIR, path.normalize(file).replace(/^([/\\])+/, ''));
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      // SPA fallback for table links like /?bord=3&kod=... handled by '/', anything else 404
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (e) {
    sendJson(res, 500, { error: 'Serverfel: ' + e.message });
  }
});
server.listen(PORT, () => console.log('QR-meny standalone listening on port ' + PORT));
