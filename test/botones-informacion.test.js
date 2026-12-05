// Botones de información (ⓘ): cada tema tiene su título y su texto en los seis idiomas, y cada botón apunta a un tema que existe.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];

function usedTopics() {
  const set = new Set();
  for (const m of APP.matchAll(/infoBtnHtml\('([a-z]+)'\)/g)) set.add(m[1]);
  for (const m of HTML.matchAll(/data-on-click="openInfo\('([a-z]+)'\)"/g)) set.add(m[1]);
  set.add('progress');   // foldHead('prog', ..., 'openProgressInfo')
  set.delete('zones');   // usa la ventana de zonas que ya existía
  return [...set];
}

test('todos los botones de información apuntan a un tema con título y texto en los seis idiomas', () => {
  const topics = usedTopics();
  assert.ok(topics.length >= 20, 'hay al menos 20 temas, hay ' + topics.length);
  for (const lang of LANGS) {
    const s = fs.readFileSync(path.join(root, 'locales', lang + '.js'), 'utf8');
    assert.match(s, /info_aria:"[^"]{4,}"/, lang + ' info_aria');
    for (const k of topics) {
      assert.match(s, new RegExp('info_' + k + '_t:"[^"]{3,}"'), lang + ' ' + k + ' título');
      assert.match(s, new RegExp('info_' + k + '_b:"[^"]{40,}"'), lang + ' ' + k + ' texto');
    }
  }
});

test('la ventana de información existe, se cierra y arma el texto escapado por párrafos', () => {
  assert.match(HTML, /id="info-modal"[^>]*z-index:80/);
  assert.match(HTML, /id="info-modal-title"/);
  assert.match(HTML, /data-on-click="closeInfo\(\)"/);
  assert.ok(APP.includes('function openInfo(key){'));
  assert.ok(APP.includes("split('\\n\\n')") && APP.includes('escapeHtml(p)'));
  assert.ok(APP.includes("function openProgressInfo(){ openInfo('progress'); }"));
});

test('los botones nunca llevan texto libre dentro de data-on-click (solo claves fijas)', () => {
  for (const m of APP.matchAll(/infoBtnHtml\(([^)]*)\)/g)) {
    if (m[1].includes('function infoBtnHtml')) continue;
    assert.match(m[1], /^'[a-z]+'$|^key$/, 'argumento: ' + m[1]);
  }
});

test('los títulos con botón de información no pierden el botón al cambiar de idioma (el botón va fuera del elemento con data-i18n)', () => {
  assert.ok(!/<h[23][^>]*data-i18n="[a-z_]+">[^<]*<button/.test(HTML));
});
