// check_sync_cooldown recibe tres argumentos con nombre: si el pedido no va como JSON, PostgREST busca una versión con un solo texto y responde 404.
// Pasó en /api/entitlement el 30 dic 2026: sin Content-Type, el tope fallaba cerrado y nunca se consultaba a RevenueCat.

const test = require('node:test');
const assert = require('node:assert/strict');
const { checkSyncCooldown } = require('../api/_lib/sync-cooldown');

test('checkSyncCooldown manda Content-Type JSON aunque los headers del endpoint no lo traigan', async () => {
  const realFetch = global.fetch;
  let seen;
  global.fetch = async (url, opts) => { seen = opts; return { ok: true, json: async () => true }; };
  try {
    const ok = await checkSyncCooldown('https://x.supabase.co', { apikey: 'k', Authorization: 'Bearer k' }, 'u1', 'entitlement-live', 30000, { failClosed: true });
    assert.equal(ok, true);
    assert.equal(seen.headers['Content-Type'], 'application/json');
    assert.equal(seen.headers.apikey, 'k', 'conserva los headers que vienen');
    assert.deepEqual(JSON.parse(seen.body), { p_user_id: 'u1', p_provider: 'entitlement-live', p_cooldown_ms: 30000 });
  } finally { global.fetch = realFetch; }
});

test('api/entitlement.js arma sus headers con Content-Type JSON', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'api/entitlement.js'), 'utf8');
  const line = src.split('\n').find(l => l.includes('const headers = {'));
  assert.ok(line && line.includes("'Content-Type': 'application/json'"), line);
});
