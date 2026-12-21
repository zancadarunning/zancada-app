const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { interstitial } = require('../api/_lib/oauth-link');
const SCRIPT = fs.readFileSync(path.join(__dirname, '..', 'js', 'oauth-return.js'), 'utf8');
const RUTA = '/conectar?p=polar&code=abc&state=xyz';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14)';

// Lo que hace el navegador con la página: lee el href del botón (con las entidades ya resueltas) y corre el archivo.
function navegar(href) {
  const idas = [];
  const location = { replace: u => idas.push(u), set href(u) { idas.push(u); } };
  vm.runInNewContext(SCRIPT, { window: { location }, document: { getElementById: () => (href === null ? null : { getAttribute: () => href }) } });
  return idas;
}
const hrefDelBoton = html => /id="oauth-return" href="([^"]*)"/.exec(html)[1].replace(/&amp;/g, '&');

test('la página de vuelta no lleva scripts en línea (la CSP los bloquea)', () => {
  for (const ua of [ANDROID, 'iPhone']) {
    const html = interstitial(RUTA, ua);
    assert.deepEqual(html.match(/<script[^>]*>/g), ['<script src="/js/oauth-return.js">']);
    assert.ok(html.includes('<script src="/js/oauth-return.js"></script>'));
  }
});

test('el archivo vuelve a la app en Android y a la web en la compu; en iPhone espera a que la persona elija', () => {
  assert.deepEqual(navegar(hrefDelBoton(interstitial(RUTA, 'Macintosh'))), [RUTA]);
  assert.deepEqual(navegar(hrefDelBoton(interstitial(RUTA, 'iPhone'))), []);
  const [ida] = navegar(hrefDelBoton(interstitial(RUTA, ANDROID)));
  assert.ok(ida.startsWith('intent://www.zancada.org/conectar?p=polar'), ida);
});

test('no navega a otro destino', () => {
  for (const u of ['https://otro.example/', '//otro.example/conectar?', 'javascript:alert(1)', 'intent://otro.example/conectar?', '', null]) assert.deepEqual(navegar(u), [], String(u));
});
