// Antes del lanzamiento: Wahoo oculta con el cobro prendido y desconexión de relojes de suscripciones vencidas (apagada hasta el lanzamiento).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { isLapsed, runCleanup, GRACE_MS } = require('../api/_lib/lapsed-watches');

const NOW = Date.parse('2027-03-01T00:00:00Z');
const ago = days => new Date(NOW - days * 86400000).toISOString();
const row = o => Object.assign({ user_id: 'u1', source: 'google_play', status: 'expired', expires_at: ago(40), updated_at: ago(40) }, o);
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('solo cuenta una suscripción paga terminada hace más de 30 días', () => {
  assert.strictEqual(GRACE_MS, 30 * 86400000);
  assert.strictEqual(isLapsed(row(), NOW), true);
  assert.strictEqual(isLapsed(row({ expires_at: ago(10) }), NOW), false);
  assert.strictEqual(isLapsed(row({ source: 'manual' }), NOW), false);
  assert.strictEqual(isLapsed(row({ expires_at: null }), NOW), false);
  assert.strictEqual(isLapsed(row({ status: 'refunded', expires_at: ago(-300), updated_at: ago(40) }), NOW), true);
  assert.strictEqual(isLapsed(row({ status: 'refunded', expires_at: ago(-300), updated_at: ago(2) }), NOW), false);
  assert.strictEqual(isLapsed(null, NOW), false);
});

test('no desconecta a quien está al día ni cuando RevenueCat no puede confirmar', async () => {
  const original = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => [row({ user_id: 'al-dia' }), row({ user_id: 'sin-dato' }), row({ user_id: 'vencida' })] });
  const done = [];
  try {
    const tally = await runCleanup('https://x', {}, {
      nowMs: NOW,
      lookup: async id => (id === 'al-dia' ? { active: true } : id === 'sin-dato' ? null : { active: false }),
      disconnect: async (b, h, id) => { done.push(id); return 2; }
    });
    assert.deepStrictEqual(done, ['vencida']);
    assert.strictEqual(tally.disconnected, 2);
    assert.strictEqual(tally.paid, 1);
    assert.strictEqual(tally.unknown, 1);
  } finally { global.fetch = original; }
});

test('el cron está apagado sin PAYWALL_ENFORCE y Wahoo queda oculta solo con el cobro prendido', () => {
  assert.match(read('api/watch-cleanup-cron.js'), /PAYWALL_ENFORCE !== '1' \|\| !process\.env\.REVENUECAT_SECRET_KEY/);
  assert.match(read('api/wahoo-init.js'), /PAYWALL_ENFORCE === '1'/);
  assert.match(read('app.js'), /if\(PAYWALL_ENABLED && [^\n]*classList\.add\('hide-wahoo'\)/);
  assert.match(read('index.html'), /html\.hide-wahoo \.conn-row\[data-brand="wahoo"\]:not\(\.is-connected\)/);
});
