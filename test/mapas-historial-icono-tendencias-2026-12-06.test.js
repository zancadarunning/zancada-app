// Mapas de la previsualización del Historial con trazo de borde blanco y más altos; Tendencias comparte con el icono de cada carrera.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('la previsualización del mapa mide 160 px (antes 108) y se pide con ese alto', () => {
  assert.ok(APP.includes('const HIST_MAP_H = 160;'));
  assert.ok(APP.includes('${histMapInnerHtml(r, histMapCssWidth(), HIST_MAP_H)}'));
  assert.match(HTML, /\.hist-map\{position:relative; isolation:isolate; height:160px;/);
});

test('el trazo del mapa lleva un borde blanco debajo y un trazo verde más grueso, con menos margen', () => {
  const app = loadApp();
  const pts = Array.from({ length: 30 }, (_, i) => ({ lat: -34.6 + i * 0.0004, lon: -58.4 + Math.sin(i / 4) * 0.001 }));
  const html = app.histMapInnerHtml({ id: 9, points: pts }, 326, 160);
  const url = decodeURIComponent((/src="([^"]+)"/.exec(html) || [])[1] || '');
  assert.match(url, /static\/path-7\+FFFFFF-0\.95\([^)]*\),path-4\+0B5D2E-1\([^)]*\)\/auto\/326x160/);
  assert.match(url, /padding=16,22,16,22/);
});

test('las carreras con la ruta dibujada encima (Strava, Garmin...) llevan también el borde blanco', () => {
  const app = loadApp();
  const pts = Array.from({ length: 30 }, (_, i) => ({ lat: -34.6 + i * 0.0004, lon: -58.4 + Math.sin(i / 4) * 0.001 }));
  const html = app.histMapInnerHtml({ id: 8, source: 'strava', points: pts }, 326, 160);
  assert.ok(html.includes('<path class="casing" d="') && (html.match(/<path /g) || []).length === 2);
  assert.match(HTML, /\.hist-map-route path\.casing\{stroke:#fff; stroke-width:7\.5; opacity:0;\}/);
  assert.match(HTML, /\.hist-map-img\.loaded \+ \.hist-map-route path\.casing\{stroke:#fff; opacity:\.95;\}/);
});

test('Tendencias: sin botón de texto, solo el icono de compartir de cada carrera', () => {
  assert.ok(APP.includes('<button class="hist-share-btn" aria-label="${t(\'hist_share\')}" title="${t(\'hist_share\')}" data-on-click="openTrendShareSheet()">${ICONS.share}</button>'));
  assert.ok(!/class="tap-pad" data-on-click="openTrendShareSheet\(\)"/.test(APP));
});
