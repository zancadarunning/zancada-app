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

test('tira de ritmo: toda carrera de más de 1 km la lleva; hasta 10 km una barra por km y con más se agrupan (10 barras como máximo, cubriendo toda la carrera)', () => {
  const app = loadApp();
  const run = n => ({ distanceKm: n + 0.4, splits: Array.from({ length: n }, (_, i) => ({ km: i + 1, paceMin: i < n / 2 ? 6 : 5 })) });
  const barras = html => (html.match(/<i /g) || []).length;
  assert.equal(barras(app.histPaceStripHtml({ distanceKm: 0.8, splits: [] }, 5.5)), 0, 'hasta 1 km no hay tira');
  assert.equal(barras(app.histPaceStripHtml({ distanceKm: 1, splits: [{ km: 1, paceMin: 5 }] }, 5)), 0, 'justo 1 km no la supera');
  assert.equal(barras(app.histPaceStripHtml(run(1), 5.5)), 1, '1,4 km: una barra');
  assert.equal(barras(app.histPaceStripHtml(run(3), 5.5)), 3, 'antes con menos de 4 km no había tira');
  assert.equal(barras(app.histPaceStripHtml(run(10), 5.5)), 10);
  assert.equal(barras(app.histPaceStripHtml(run(11), 5.5)), 10, '11 km ya se agrupan');
  assert.equal(barras(app.histPaceStripHtml(run(40), 5.5)), 10);
  assert.equal(barras(app.histPaceStripHtml(run(100), 5.5)), 10);
  const alt = html => [...html.matchAll(/height:(\d+)%/g)].map(m => Number(m[1]));
  const h = alt(app.histPaceStripHtml(run(100), 5.5));
  assert.ok(h[h.length - 1] > h[0], 'la tira cubre los 100 km, no solo los primeros 40');
});

test('tira de ritmo sin parciales guardados: sale del recorrido GPS y, sin eso, barras parejas al ritmo medio (una por km, hasta 10)', () => {
  const app = loadApp();
  const barras = html => (html.match(/<i /g) || []).length;
  const manual = app.histPaceStripHtml({ distanceKm: 5.2, durationSec: 1700, splits: [], points: [] }, 5.45);
  assert.equal(barras(manual), 5);
  assert.deepEqual([...new Set([...manual.matchAll(/height:(\d+)%/g)].map(m => m[1]))], ['60'], 'barras parejas a media altura');
  assert.equal(barras(app.histPaceStripHtml({ distanceKm: 42, durationSec: 15000 }, 6)), 10);
  assert.equal(barras(app.histPaceStripHtml({ distanceKm: 1.5, durationSec: 480 }, 5.3)), 1);
  assert.equal(app.histPaceStripHtml({ distanceKm: 5 }, 0), '', 'sin ritmo no hay tira');
});
