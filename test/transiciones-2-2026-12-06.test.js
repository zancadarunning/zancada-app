// Más transiciones, segunda tanda: listas escalonadas del Plan, Historial, Zapatillas, Logros, hojas, sesión y detalle de carrera.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('listas y hojas entran escalonadas con opacidad y desplazamiento', () => {
  assert.match(HTML, /#view-plan\.active #plan-list \.day-row\{animation:cardIn \.28s var\(--ease-out\) backwards;\}/);
  assert.match(HTML, /#history-list\.list-enter > \.swipe-item\{animation:cardIn \.3s/);
  assert.match(HTML, /#shoes-overlay \.shoe-row, #achievements-content \.pr-row\{animation:cardIn/);
  assert.match(HTML, /\.overlay-sheet > \.card\{animation:cardIn \.3s/);
  assert.match(HTML, /#session-sheet \.ss-shell > \*\{animation:cardIn/);
  assert.match(HTML, /#run-detail-content \.rd-stat-row > div\{animation:cardIn/);
  assert.match(HTML, /\.rd-seg-table tbody tr\{animation:rdPanelIn \.25s ease-out backwards;\}/);
});

test('todo se apaga con reducir movimiento', () => {
  const m = HTML.match(/@media \(prefers-reduced-motion:reduce\)\{ #view-plan\.active #plan-list \.day-row[^}]*\{animation:none !important;\} \}/);
  assert.ok(m, 'regla de reducir movimiento de la segunda tanda');
  for (const sel of ['#history-list.list-enter > .swipe-item', '#shoes-overlay .shoe-row', '#achievements-content .pr-row', '.overlay-sheet > .card', '#session-sheet .ss-shell > *', '#run-detail-content .rd-stat-row > div', '.rd-seg-table tbody tr']) assert.ok(m[0].includes(sel), sel);
});

test('el Historial marca la lista como "entrando" al abrir la pestaña y lo quita enseguida (no en cada redibujo)', () => {
  assert.ok(APP.includes("if(v === 'history'){ const hl = document.getElementById('history-list');"));
  assert.ok(APP.includes("hl.classList.add('list-enter')") && APP.includes("hl.classList.remove('list-enter')"));
  assert.ok(!/function renderHistory\(\)[\s\S]{0,400}list-enter/.test(APP), 'renderHistory no lo vuelve a poner');
});
