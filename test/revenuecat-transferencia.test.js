// Cobro: cuando una suscripción pasa de una cuenta a otra (aviso TRANSFER de RevenueCat), la cuenta de origen deja de tener acceso y la de destino lo recibe.
// El aviso no trae app_user_id: solo las listas transferred_from y transferred_to. El plan regalado a mano (source 'manual') no es una compra y no se mueve.
const test = require('node:test');
const assert = require('node:assert/strict');
const { entitlementFromEvent } = require('../api/_lib/revenuecat-event');
const { entitlementFromRow } = require('../api/entitlement');

const A = '3f0c2a52-8d6e-4f5a-9a3e-1c2d3e4f5a6b';
const B = '9b1d7c40-2a11-4c6e-8f0a-6e5d4c3b2a19';
const SECRET = 's3cret-largo-de-prueba';
const DAY = 86400000;
const NOW = Date.now();
const iso = (ms) => new Date(ms).toISOString();

const transfer = (o) => Object.assign({ type: 'TRANSFER', transferred_from: [A], transferred_to: [B], store: 'PLAY_STORE', environment: 'PRODUCTION', event_timestamp_ms: NOW }, o || {});
const paid = (user, o) => Object.assign({ user_id: user, plan: 'pro', status: 'active', source: 'google_play', product_id: 'zancada_pro_annual', expires_at: iso(NOW + 200 * DAY), last_event_ms: NOW - DAY }, o || {});

// Tabla `entitlements` en memoria, con las mismas condiciones que evalúa la base.
function fakeDb(initial, opts) {
  const rows = new Map((initial || []).map(r => [r.user_id, Object.assign({}, r)]));
  const o = opts || {};
  const writes = [];
  const reply = (body, status) => ({ ok: (status || 200) < 300, status: status || 200, json: async () => body });
  const fetch = async (url, req) => {
    const method = (req && req.method) || 'GET';
    const u = decodeURIComponent(String(url));
    if (o.fail === method) return reply({}, 500);
    if (method === 'GET') {
      const ids = (/user_id=in\.\(([^)]*)\)/.exec(u) || [])[1];
      return reply(String(ids || '').split(',').filter(id => rows.has(id)).map(id => Object.assign({}, rows.get(id))));
    }
    const body = JSON.parse(req.body);
    writes.push({ method, url: u, body });
    if (method === 'PATCH') {
      const id = /user_id=eq\.([0-9a-f-]+)/.exec(u)[1];
      const ms = Number(/last_event_ms\.lte\.(\d+)/.exec(u)[1]);
      const row = rows.get(id);
      const hit = row && (row.last_event_ms == null || row.last_event_ms <= ms);
      if (hit) rows.set(id, Object.assign(row, body));
      return reply(hit ? [{ user_id: id }] : []);
    }
    if (rows.has(body.user_id)) return reply([]);
    rows.set(body.user_id, Object.assign({}, body));
    return reply([body], 201);
  };
  return { rows, writes, fetch };
}

async function send(event, db) {
  const handler = require('../api/revenuecat-webhook');
  const env = { REVENUECAT_WEBHOOK_SECRET: SECRET, SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_KEY: 'k' };
  const old = {};
  for (const k of Object.keys(env)) { old[k] = process.env[k]; process.env[k] = env[k]; }
  const realFetch = global.fetch;
  global.fetch = db.fetch;
  try {
    return await new Promise((resolve) => {
      const res = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { resolve({ code: this.code, body: b }); }, end() { resolve({ code: this.code }); } };
      handler({ method: 'POST', headers: { authorization: 'Bearer ' + SECRET }, body: { event } }, res);
    });
  } finally {
    global.fetch = realFetch;
    for (const k of Object.keys(env)) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; }
  }
}

const active = (db, id) => entitlementFromRow(db.rows.get(id) || null, Date.now()).active;

test('el aviso de transferencia se reconoce aunque no traiga app_user_id; ids anónimos o raros se descartan', () => {
  const d = entitlementFromEvent(transfer({ transferred_from: ['$RCAnonymousID:x', A.toUpperCase()], transferred_to: [B, "x';--"] }));
  assert.equal(d.action, 'transfer');
  assert.deepEqual(d.from, [A]);
  assert.deepEqual(d.to, [B]);
  assert.equal(d.eventMs, NOW);
  assert.equal(entitlementFromEvent(transfer({ transferred_from: ['$RCAnonymousID:x'] })).action, 'ignore', 'sin cuenta de origen no hay nada que mover');
  assert.equal(entitlementFromEvent(transfer({ environment: 'SANDBOX' })).action, 'ignore');
  assert.equal(entitlementFromEvent(transfer({ transferred_from: [A], transferred_to: [A] })).action, 'ignore', 'misma cuenta');
});

test('transferencia: el acceso pasa de la cuenta de origen a la de destino, con el mismo vencimiento', async () => {
  const db = fakeDb([paid(A)]);
  const r = await send(transfer(), db);
  assert.equal(r.code, 200);
  assert.equal(active(db, A), false, 'el origen ya no tiene acceso');
  assert.equal(active(db, B), true);
  assert.equal(db.rows.get(B).expires_at, iso(NOW + 200 * DAY));
  assert.equal(db.rows.get(B).product_id, 'zancada_pro_annual');
});

test('el plan regalado a mano no se mueve ni se quita', async () => {
  const db = fakeDb([paid(A, { source: 'manual', expires_at: null, last_event_ms: null })]);
  await send(transfer(), db);
  assert.equal(active(db, A), true);
  assert.equal(db.rows.has(B), false);
  assert.equal(db.writes.length, 0);
});

test('un destino con un plan que dura más conserva el suyo', async () => {
  const db = fakeDb([paid(A), paid(B, { source: 'manual', expires_at: null, last_event_ms: null })]);
  await send(transfer(), db);
  assert.equal(db.rows.get(B).source, 'manual');
  assert.equal(db.rows.get(B).expires_at, null);
  assert.equal(active(db, A), false);
});

test('un aviso viejo no quita el acceso que confirmó un aviso más nuevo', async () => {
  const db = fakeDb([paid(A, { last_event_ms: NOW + DAY })]);
  await send(transfer(), db);
  assert.equal(active(db, A), true);
  assert.equal(db.rows.has(B), false);
});

test('reintento del mismo aviso: el resultado no cambia', async () => {
  const db = fakeDb([paid(A)]);
  await send(transfer(), db);
  const r = await send(transfer(), db);
  assert.equal(r.code, 200);
  assert.equal(active(db, A), false);
  assert.equal(active(db, B), true);
});

test('si la base falla se responde 500 y el origen no pierde el acceso antes de que el destino lo tenga', async () => {
  for (const fail of ['GET', 'POST', 'PATCH']) {
    const db = fakeDb([paid(A)], { fail });
    const r = await send(transfer(), db);
    assert.equal(r.code, 500, fail);
    assert.equal(active(db, A), true, fail);
  }
});
