// Hallazgo 2026-12-11 (prueba en el emulador de Android): con el mapa de calor abierto, el botón atrás cerraba la app entera en vez de cerrar el mapa.
// Causa: el mapa de calor usa su propia clase (.heat-overlay), no .overlay, y el atrás solo cierra las capas que isBackHandledOverlay reconoce.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('el mapa de calor es una capa que el botón atrás sabe cerrar', () => {
  const i = app.indexOf('function isBackHandledOverlay(el)');
  assert.ok(i > 0, 'existe isBackHandledOverlay');
  const body = app.slice(i, i + 700);
  assert.match(body, /el\.id === 'heatmap-overlay'/);
});

test('el mapa de calor sigue siendo un elemento con ese id y se muestra/oculta con style.display', () => {
  assert.match(html, /<div class="heat-overlay" id="heatmap-overlay">/);
  const open = app.slice(app.indexOf('function openHeatmap()'), app.indexOf('function closeHeatmap()'));
  assert.match(open, /ov\.style\.display = 'flex'/);
  const close = app.slice(app.indexOf('function closeHeatmap()'), app.indexOf('function setHeatRange('));
  assert.match(close, /ov\.style\.display = 'none'/);
});
