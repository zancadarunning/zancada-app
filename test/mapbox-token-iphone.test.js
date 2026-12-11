// Hallazgo 2026-12-11 (iPhone): los mapas no se veían porque Mapbox no admite capacitor://localhost en las restricciones de URL del token (403). El iPhone nativo usa un token público aparte; Android y la web siguen con el restringido.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('hay dos tokens públicos de Mapbox (pk.) y ninguno secreto', () => {
  const web = app.match(/const MAPBOX_TOKEN_WEB = '([^']+)'/);
  const ios = app.match(/const MAPBOX_TOKEN_IOS = '([^']+)'/);
  assert.ok(web && ios, 'existen MAPBOX_TOKEN_WEB y MAPBOX_TOKEN_IOS');
  assert.match(web[1], /^pk\./);
  assert.match(ios[1], /^pk\./);
  assert.notEqual(web[1], ios[1]);
  assert.equal(/sk\.eyJ/.test(app), false, 'ningún token secreto (sk.) en el código');
});

test('solo el iPhone nativo usa el token sin restricción de URL', () => {
  assert.match(app, /const MAPBOX_TOKEN = \(typeof window !== 'undefined' && window\.Capacitor && typeof window\.Capacitor\.getPlatform === 'function' && window\.Capacitor\.getPlatform\(\) === 'ios'\) \? MAPBOX_TOKEN_IOS : MAPBOX_TOKEN_WEB;/);
});
