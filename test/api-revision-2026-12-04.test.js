// Hallazgos de la revisión de seguridad del 2026-12-04 (api/) que quedaron corregidos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('entitlement: la consulta a RevenueCat tiene tope de frecuencia por cuenta (falla cerrada)', () => {
  const s = read('api/entitlement.js');
  assert.match(s, /checkSyncCooldown\(base, headers, auth\.userId, 'entitlement-live', 30000, \{ failClosed: true \}\)/);
  assert.match(s, /allowLive \? await lookupActivePlan/);
});

test('Wahoo: el FIT solo se baja por https y el token solo va a los dominios de la marca; hay tope de tamaño', () => {
  const s = read('api/_lib/wahoo-activity-helpers.js');
  assert.match(s, /u\.protocol !== 'https:'/);
  assert.match(s, /accessToken && brandHost/);
  assert.match(s, /20 \* 1024 \* 1024/);
});

test('COROS: el FIT solo se baja por https y tiene tope de tamaño', () => {
  const s = read('api/_lib/coros-activity-helpers.js');
  assert.match(s, /\^https:/);
  assert.match(s, /20 \* 1024 \* 1024/);
});

test('borrado de cuenta: un proveedor nulo ya no se saltea el código por mail', () => {
  assert.match(read('api/delete-account.js'), /const oauthNeedsCode = auth\.provider !== 'email' && !verifyUser\.isRecentAuth/);
});
