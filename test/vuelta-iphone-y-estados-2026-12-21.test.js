const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { interstitial } = require('../api/_lib/oauth-link');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('en iPhone la vuelta ofrece abrir la app con su esquema, y seguir en el navegador', () => {
  const html = interstitial('/conectar?p=huawei&code=a&state=b', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)');
  assert.match(html, /id="oauth-return" href="org\.zancada\.app:\/\/conectar\?p=huawei&amp;code=a&amp;state=b"/);
  assert.match(html, /class="sub" href="\/conectar\?p=huawei/);
});

test('la app entiende el enlace con esquema propio y sigue rechazando orígenes ajenos', () => {
  const src = APP.slice(APP.indexOf('function parseLinkReturn('), APP.indexOf('function stashLinkReturn('));
  const parse = new Function('location', src + 'return parseLinkReturn;')({ origin: 'capacitor://localhost' });
  assert.deepEqual(parse('org.zancada.app://conectar?p=huawei&code=a&state=b'), { p: 'huawei', code: 'a', state: 'b' });
  assert.equal(parse('https://otro.example/conectar?p=huawei&code=a&state=b'), null);
  assert.equal(parse('org.zancada.app://conectarx?p=huawei&code=a&state=b'), null);
});

test('Huawei figura en el resumen de relojes conectados', () => {
  assert.match(APP, /deviceConnections\.huawei\) connectedNames\.push\('Huawei'\)/);
});
