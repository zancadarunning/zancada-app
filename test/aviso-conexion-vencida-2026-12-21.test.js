const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('device-status marca vencidas solo las marcas que una tarea renueva sola', () => {
  const s = read('api/device-status.js');
  assert.match(s, /RENEWED_BY_CRON = \['coros', 'wahoo'\]/);
  assert.match(s, /\.\.\.Object\.fromEntries\(entries\), expired/);
});

test('una caída de la marca no se toma como conexión vencida', () => {
  for (const b of ['coros', 'wahoo', 'suunto', 'huawei']) {
    assert.match(read(`api/_lib/${b}-activity-helpers.js`), /tokenRes\.status >= 500 \|\| tokenRes\.status === 429\) throw/, b);
  }
});

test('la app avisa con un cartel, no durante una carrera, y ofrece reconectar', () => {
  const a = read('app.js');
  assert.match(a, /tracker\.startedAt \|\| document\.querySelector\('#confirm-backdrop\.show'\)/);
  assert.match(a, /showConfirm\(t\('link_expired_msg'/);
  assert.equal(a.split('paintExpiredLinks();').length - 1, 5);
});
