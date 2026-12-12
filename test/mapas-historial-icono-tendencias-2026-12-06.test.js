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

test('el trazo del mapa es fino, sin borde blanco, y la imagen se pide siempre en alta definición (@2x)', () => {
  const app = loadApp();
  const pts = Array.from({ length: 30 }, (_, i) => ({ lat: -34.6 + i * 0.0004, lon: -58.4 + Math.sin(i / 4) * 0.001 }));
  const html = app.histMapInnerHtml({ id: 9, points: pts }, 326, 160);
  const url = decodeURIComponent((/src="([^"]+)"/.exec(html) || [])[1] || '');
  assert.ok(!/FFFFFF/i.test(url), 'sin trazo blanco debajo');
  assert.match(url, /static\/path-2.5\+0B5D2E-1\([^)]*\)\/auto\/326x160@2x\?/);
  assert.match(url, /padding=16,22,16,22/);
  assert.ok(url.includes('attribution=false'), 'sin el cartel grande de créditos dentro de la imagen (el crédito va como texto chico)');
  assert.ok(!url.includes('logo=false'), 'el logo de Mapbox se mantiene en la imagen (sus términos lo exigen)');
});

test('las carreras con la ruta dibujada encima (Strava, Garmin...) llevan un trazo fino y sin borde blanco, y el mapa en @2x', () => {
  const app = loadApp();
  const pts = Array.from({ length: 30 }, (_, i) => ({ lat: -34.6 + i * 0.0004, lon: -58.4 + Math.sin(i / 4) * 0.001 }));
  const html = app.histMapInnerHtml({ id: 8, source: 'strava', points: pts }, 326, 160);
  assert.ok(!html.includes('casing') && (html.match(/<path /g) || []).length === 1);
  assert.ok(/\/326x160@2x\?/.test(decodeURIComponent((/src="([^"]+)"/.exec(html) || [])[1] || '')));
  assert.ok(!/casing/.test(HTML));
  assert.ok(!decodeURIComponent((/src="([^"]+)"/.exec(html) || [])[1] || '').includes('logo=false'));
  assert.match(HTML, /\.hist-map-route path\{fill:none; stroke:var\(--hivis-text\); stroke-width:2.5;/);
});

test('Tendencias: sin botón de texto, solo el icono de compartir de cada carrera', () => {
  assert.ok(APP.includes('<button class="hist-share-btn" aria-label="${t(\'hist_share\')}" title="${t(\'hist_share\')}" data-on-click="openTrendShareSheet()">${ICONS.share}</button>'));
  assert.ok(!/class="tap-pad" data-on-click="openTrendShareSheet\(\)"/.test(APP));
});

test('los mapas aparecen más rápido: conexión a Mapbox abierta de antemano y fundido corto', () => {
  assert.ok(HTML.includes('<link rel="preconnect" href="https://api.mapbox.com">'));
  assert.match(HTML, /\.hist-map-img\{opacity:0; transition:opacity .2s var\(--ease-out\);\}/);
});
