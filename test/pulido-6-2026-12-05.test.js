// Pulido del 2026-12-05: coma decimal al mostrar, icono de zonas, etiquetas del anillo semanal y franja del Plan.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('decimales: coma en español para mostrar, punto en inglés, y los campos de formulario siempre con punto', () => {
  const app = loadApp();
  app.state.profile = { units: 'metric' };
  assert.equal(app.fmtDist(12.5, 1), '12,5');
  assert.equal(app.fmtDistRaw(12.5, 1), '12.5');
  assert.equal(app.decimalText('7.46'), '7,46');
});

test('el menú de Perfil usa un icono de barras (no el ⓘ) para las zonas de frecuencia cardíaca', () => {
  const i = HTML.indexOf('data-on-click="openZonesOverlay()"');
  const block = HTML.slice(i, i + 700);
  assert.ok(block.includes('<rect x="16.5" y="4"'), 'icono de barras ascendentes');
  assert.ok(!block.includes('r="9.5"'), 'ya no es el círculo de información');
});

test('las etiquetas del anillo semanal se corren para no quedar bajo el botón flotante de Zonda', () => {
  assert.match(HTML, /\.week-ring-stats \.ws-row \.l\{margin-right:24px;\}/);
});

test('la etiqueta de la semana y la línea de fase comparten franja (#plan-meta)', () => {
  assert.match(HTML, /<div class="plan-meta" id="plan-meta">\s*<div class="plan-week-tags" id="plan-week-tags"[^>]*><\/div>\s*<div class="info-row" id="plan-phase-row"/);
  assert.match(HTML, /\.plan-meta\{display:flex; flex-wrap:wrap;/);
});
