// Detalle de carrera: pestañas con borde que se desvanece, segunda fila de datos en Ruta y origen discreto en el Historial.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('las pestañas del detalle avisan con un borde que se desvanece mientras haya más por ver', () => {
  assert.match(HTML, /\.rd-tabs\.rd-tabs-more\{-webkit-mask-image:linear-gradient\(to right,#000 calc\(100% - 36px\),transparent\)/);
  assert.ok(APP.includes('function rdTabsScrollHint(){'));
  assert.ok(APP.includes("el.addEventListener('scroll', upd, {passive:true});"));
  assert.ok(APP.includes('rdTabsScrollHint();'), 'se engancha al armar las pestañas');
});

test('la pestaña Ruta muestra una segunda fila (pulso, cadencia o km más rápido) solo si hay datos', () => {
  assert.ok(APP.includes("const extraRutaHtml = extraRuta.length ? '<div class=\"rd-stat-row rd-stat-row-2\">'"));
  assert.ok(APP.includes('${extraRutaHtml}'));
  assert.ok(APP.includes('extraRuta.slice(0, 3)'));
  assert.match(HTML, /\.rd-stat-row\.rd-stat-row-2\{margin-top:0; border-top:none;/);
});

test('el origen de la carrera en el Historial es texto chico, sin píldora', () => {
  assert.match(HTML, /\.hist-date \.tag\.tag-asfalto\{background:none; border:none; padding:0; font-size:11px;/);
});

test('Segmentos: la distancia usa la coma decimal del idioma y la columna Duración solo se muestra si aporta (hay tramo parcial)', () => {
  assert.ok(APP.includes("decimalText(km.toFixed(2))"));
  assert.ok(APP.includes('const showSegDur = !('));
  assert.ok(APP.includes("${showSegDur ? `<th>${t('rd_seg_dur')}</th>` : ''}"));
});

test('el ⓘ de la cadencia no agranda la línea de su etiqueta', () => {
  assert.match(HTML, /\.rd-tile-lbl \.info-btn\{display:inline-flex; vertical-align:-3px; padding:0; margin:0 0 0 4px;\}/);
});
