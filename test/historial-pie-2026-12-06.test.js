// Historial: pie fijo en cada tarjeta, con la zapatilla a la izquierda y la tira de ritmo a la derecha.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const HTML = read('index.html');

test('histFootHtml: sin zapatilla ni tira no hay pie; con cualquiera de las dos, el pie lleva zapatilla a la izquierda y tira a la derecha', () => {
  const app = loadApp();
  assert.equal(app.histFootHtml(null, ''), '');
  const strip = '<div class="hist-pace-strip"></div>';
  const solo = app.histFootHtml(null, strip);
  assert.ok(solo.startsWith('<div class="hist-foot"><span></span>') && solo.includes(strip));
  const todo = app.histFootHtml({ name: 'Puma <nitro> 3' }, strip);
  assert.ok(todo.includes('class="muted hist-shoe"') && todo.includes('Puma &lt;nitro&gt; 3'), 'el nombre va escapado');
  assert.ok(todo.indexOf('hist-shoe') < todo.indexOf('hist-pace-strip'));
  assert.ok(app.histFootHtml({ name: 'X' }, '').includes('hist-shoe'));
});

test('estilos del pie: línea fina arriba, zapatilla que se recorta con puntos suspensivos y tira de ritmo a la derecha', () => {
  assert.match(HTML, /\.hist-foot\{display:flex; align-items:center; justify-content:space-between;[^}]*border-top:1px solid var\(--asphalt-3\);/);
  assert.match(HTML, /\.hist-foot \.hist-shoe-name\{[^}]*text-overflow:ellipsis;/);
  assert.match(HTML, /\.hist-foot \.hist-pace-strip\{margin-top:0; flex:0 0 46%;[^}]*justify-content:flex-end;/);
});

test('tira de ritmo: hasta 10 km una barra por km; con más de 10 se agrupan (siempre 10 barras como máximo, que cubren toda la carrera)', () => {
  const app = loadApp();
  const run = n => ({ splits: Array.from({ length: n }, (_, i) => ({ km: i + 1, paceMin: i < n / 2 ? 6 : 5 })) });
  const barras = html => (html.match(/<i /g) || []).length;
  assert.equal(barras(app.histPaceStripHtml(run(3), 5.5)), 0, 'con menos de 4 km no hay tira');
  assert.equal(barras(app.histPaceStripHtml(run(10), 5.5)), 10);
  assert.equal(barras(app.histPaceStripHtml(run(11), 5.5)), 10, '11 km ya se agrupan');
  assert.equal(barras(app.histPaceStripHtml(run(20), 5.5)), 10);
  assert.equal(barras(app.histPaceStripHtml(run(40), 5.5)), 10);
  assert.equal(barras(app.histPaceStripHtml(run(100), 5.5)), 10);
  // la segunda mitad de la carrera (más rápida) tiene que verse: las barras finales son más altas que las iniciales
  const alt = html => [...html.matchAll(/height:(\d+)%/g)].map(m => Number(m[1]));
  const h = alt(app.histPaceStripHtml(run(100), 5.5));
  assert.ok(h[h.length - 1] > h[0], 'la tira cubre los 100 km, no solo los primeros 40');
});
