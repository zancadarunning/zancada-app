// Gráficos del detalle: marcas de tiempo, línea de promedio y valor al tocar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('el gráfico trae marcas de inicio, mitad y final, línea de promedio y sonda táctil', () => {
  assert.ok(APP.includes('function buildAreaChartSVG(tArr, valArr, colorHex, invertY, fmt, avgV){'));
  assert.ok(APP.includes('class="rd-tick rd-tick-${i}"'));
  assert.ok(APP.includes('class="rd-avg-line"'));
  assert.ok(APP.includes('function bindChartProbes(panel){'));
  assert.ok(APP.includes('  bindChartProbes(panel);\n}\nfunction renderRDDetalles'));
  assert.ok(APP.includes('v => Math.round(v), avgHr)}') && APP.includes('v => fmtPace(v), paceMin)}'));
});

test('el gráfico deja pasar el scroll vertical y el chat se difumina de forma suave arriba', () => {
  assert.match(HTML, /\.rd-chart-wrap\{touch-action:pan-y;/);
  assert.match(HTML, /#chatLog\{-webkit-mask-image:linear-gradient\(180deg, transparent 0, transparent 6px, #000 30px\)/);
  assert.match(HTML, /\.rd-map-ph\{[^}]*animation:skeletonShine/);
});
