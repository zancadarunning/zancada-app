// Los textos de permisos de iOS (ubicación, Fotos, cámara) existen en los 6 idiomas de la app, con las mismas claves, y cubren todas las del Info.plist.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { STRINGS } = require('../mobile/ios-setup/aplicar-info-plist');

const DIR = path.join(__dirname, '..', 'mobile', 'ios-setup', 'permisos');
const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];
function claves(l) {
  const txt = fs.readFileSync(path.join(DIR, l + '.strings'), 'utf8');
  const m = {};
  for (const mm of txt.matchAll(/^"([A-Za-z]+)" = "((?:[^"\\]|\\.)*)";$/gm)) m[mm[1]] = mm[2];
  return m;
}

test('hay un archivo por idioma, con las mismas claves y ninguna vacía', () => {
  const ref = Object.keys(claves('es')).sort();
  assert.ok(ref.length >= 3);
  for (const l of LANGS) {
    const c = claves(l);
    assert.deepEqual(Object.keys(c).sort(), ref, l);
    for (const [k, v] of Object.entries(c)) assert.ok(v.trim().length > 10, l + ' ' + k);
  }
});

test('cada clave de permiso del Info.plist está traducida en todos los idiomas', () => {
  for (const l of LANGS) for (const k of Object.keys(STRINGS)) assert.ok(k in claves(l), l + ' falta ' + k);
});

test('el español coincide con los textos base del Info.plist', () => {
  const es = claves('es');
  for (const [k, v] of Object.entries(STRINGS)) assert.equal(es[k], v, k);
});

test('el script de localización existe y registra los 6 idiomas', () => {
  const rb = fs.readFileSync(path.join(__dirname, '..', 'mobile', 'ios-setup', 'localizar-permisos.rb'), 'utf8');
  assert.match(rb, /LANGS = %w\[es en pt fr it de\]/);
});
