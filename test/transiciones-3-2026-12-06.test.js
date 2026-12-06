// Tercera tanda: salida animada de ventanas, toque y color en todos los controles, gráficos que se dibujan y kilometraje que cuenta.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('las ventanas se cierran con una salida de 0,18 s (la de consentimiento sigue cerrándose al instante)', () => {
  assert.ok(APP.includes('function hideOverlayEl(el){'));
  assert.ok(APP.includes("function closeInfo(){ hideOverlayEl(document.getElementById('info-modal')); }"));
  assert.ok(APP.includes("hideOverlayEl(document.getElementById('run-detail-modal'))"));
  assert.ok(!/document\.getElementById\('[a-z-]+-modal'\)\.style\.display ?= ?'none'/.test(APP.replace(/document\.getElementById\('consent-modal'\)\.style\.display = 'none'/g, '')), 'ninguna otra ventana se oculta de golpe');
  assert.match(HTML, /\.overlay\.ov-closing, #run-detail-modal\.ov-closing\{animation:ovOut \.18s ease-in forwards; pointer-events:none;\}/);
  const app = loadApp();
  const el = { style: { display: 'block' }, classList: { _s: new Set(), add(c){ this._s.add(c); }, remove(c){ this._s.delete(c); }, contains(c){ return this._s.has(c); } } };
  app.matchMedia = () => ({ matches: true });
  app.hideOverlayEl(el);
  assert.equal(el.style.display, 'none', 'con reducir movimiento se cierra al instante');
  app.hideOverlayEl(null);
});

test('todos los botones, pestañas desplegables y campos tienen transición de color y toque (sin pisar a los que ya tenían la suya)', () => {
  assert.match(HTML, /:where\(button, summary, \.tap-pad, \[role="button"\]:not\(\.plan-fold\):not\(\.swipe-content\)\)\{transition:background-color \.2s ease/);
  assert.ok(HTML.includes('[role="button"]:not(.plan-fold):not(.swipe-content)):active{transform:scale(.97);}'));
  assert.match(HTML, /:where\(input, select, textarea\)\{transition:border-color \.2s ease, box-shadow \.2s ease/);
  assert.match(HTML, /input\[aria-invalid="true"\]\{animation:shakeX \.32s ease-in-out;\}/);
});

test('los gráficos se dibujan: línea con trazo, área con fundido, anillo de la puntuación y barras de ritmo', () => {
  assert.ok(APP.includes('class="rd-chart-line" pathLength="1"') && APP.includes('class="rd-chart-area"') && APP.includes('class="rd-score-arc"'));
  assert.match(HTML, /\.rd-chart-line\{stroke-dasharray:2 2; stroke-dashoffset:0; animation:lineDraw/);
  assert.match(HTML, /@keyframes lineDraw\{from\{stroke-dashoffset:2;\}\}/);
  assert.match(HTML, /@keyframes ringFill\{from\{stroke-dashoffset:276\.5;\}\}/);
  assert.match(HTML, /\.pace-bar-fill\{animation:barReveal/);
});

test('el kilometraje del resumen de la carrera cuenta hacia arriba y todo se apaga con reducir movimiento', () => {
  assert.ok(APP.includes("animateCountUp(sd, parseFloat(String(fmtDist(tracker.distanceKm)).replace(',', '.')), 2)"));
  assert.match(HTML, /@media \(prefers-reduced-motion:reduce\)\{ \.overlay\.ov-closing, #run-detail-modal\.ov-closing, input\[aria-invalid="true"\][^}]*animation:none !important;/);
});
