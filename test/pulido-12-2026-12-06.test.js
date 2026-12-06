// Pulido 12: carrera demasiado corta sin resumen, etiqueta de zapatilla a la altura de la primera línea, fundido entre pestañas del detalle.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('carrera demasiado corta: se descarta al parar, sin mostrar un resumen de 0,00 km', () => {
  assert.ok(APP.includes('function isTooShortRun(){ return tracker.distanceKm < 0.05 && tracker.elapsedSec < 120; }'));
  assert.ok(APP.includes('  if(isTooShortRun()){ closeSummary(); return; }\n  showRunSummaryUI();'));
  assert.ok(APP.includes('async function closeSummary(){') && APP.includes("showToast(t('run_discarded_toast'), 'info');"));
});

test('zapatillas: el terreno queda arriba, a la altura de la primera línea del nombre', () => {
  assert.match(HTML, /\.shoe-row \.shoe-info \.n\{display:flex; align-items:flex-start; gap:6px;/);
});

test('detalle de carrera: fundido de opacidad al cambiar de pestaña (menos la de Ruta), apagado con reducir movimiento', () => {
  assert.match(HTML, /\.rd-panel\.active:not\(#rd-panel-ruta\)\{animation:rdPanelIn \.16s ease-out;\}/);
  assert.match(HTML, /@media \(prefers-reduced-motion:reduce\)\{ \.rd-panel\.active\{animation:none;\} \}/);
});
