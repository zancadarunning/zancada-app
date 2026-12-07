// Cuarta tanda: anillo de zonas, selección con rebote, ingreso, rótulo de semana e imágenes con fundido.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('el anillo de zonas, el icono de la barra activa y las opciones elegidas se animan', () => {
  assert.ok(APP.includes('<div class="rd-donut-ring" style="width:96px;'));
  assert.match(HTML, /\.rd-donut-ring\{animation:donutIn \.7s/);
  assert.match(HTML, /nav\.tabbar button\.active svg\{animation:navPop \.35s/);
  assert.match(HTML, /\.day-pill\.active, \.choice\.active, \.lang-pill\.active, \.hist-chip\.on, \.trend-range-btn\.on\{animation:selPop \.24s/);
});

test('las pantallas de ingreso entran escalonadas y el rótulo de la semana cambia con un fundido', () => {
  assert.match(HTML, /#login > \*, #signup > \*, #confirm-email > \*, #recovery-set-password > \*\{animation:cardIn \.3s/);
  assert.ok(APP.includes("wl.classList.add('swap')") && APP.includes("document.getElementById('plan-week-info')"));
  assert.match(HTML, /#plan-week-info\.swap\{animation:rdPanelIn \.22s ease-out;\}/);
});

test('mapas y foto de perfil aparecen con fundido al terminar de cargar (escucha "load" en captura)', () => {
  assert.ok(APP.includes("document.addEventListener('load', e => {") && APP.includes("img.classList.add('img-in')") && APP.includes('}, true);'));
  assert.match(HTML, /\.hist-map img\.img-in, \.avatar-big img\.img-in, \.rd-map-ph img\.img-in, \.idle-map-wrap img\.img-in\{animation:rdPanelIn \.35s ease-out;\}/);
});

test('todo se apaga con reducir movimiento', () => {
  assert.match(HTML, /@media \(prefers-reduced-motion:reduce\)\{ \.rd-donut-ring, nav\.tabbar button\.active svg[^}]*animation:none !important;/);
});
