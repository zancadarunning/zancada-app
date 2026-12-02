// Auditoría 2026-12-02 (prueba de caja negra sin sesión): api/huawei-init devolvía 500 "Missing HUAWEI_STATE_SECRET" a cualquiera, porque comprobaba la variable de entorno
// ANTES que la sesión y nombraba la variable en la respuesta. Ahora la sesión va primero y ningún *-init nombra variables de entorno en lo que responde.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const INITS = ['coros', 'huawei', 'polar', 'strava', 'suunto', 'wahoo'];

test('ningún *-init nombra la variable de entorno que falta en su respuesta', () => {
  for (const p of INITS) {
    const s = read('api/' + p + '-init.js');
    assert.doesNotMatch(s, /json\(\{ error: 'Missing /, p + '-init no debe responder "Missing ..."');
    assert.match(s, new RegExp("console\\.error\\('" + p + "-init: falta [A-Z]+_STATE_SECRET'\\)"), p + '-init deja el aviso en el log del servidor');
  }
});

test('huawei-init comprueba la sesión antes que la configuración', () => {
  const s = read('api/huawei-init.js');
  const iAuth = s.indexOf('await verifyUser(req)');
  const iSecret = s.indexOf('process.env.HUAWEI_STATE_SECRET');
  assert.ok(iAuth > 0 && iSecret > 0 && iAuth < iSecret, 'verifyUser va antes de leer HUAWEI_STATE_SECRET');
});
