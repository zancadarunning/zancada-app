// Más transiciones: controles de selección, botones, barras de desgaste, medallas, chips del chat, paneles de Correr y cuenta animada de totales.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('controles de selección y botones: el cambio de color y el toque tienen transición corta', () => {
  assert.match(HTML, /\.choice, \.day-pill, \.lang-pill\{transition:background-color \.2s ease, border-color \.2s ease/);
  assert.match(HTML, /\.choice:active, \.day-pill:active, \.lang-pill:active\{transform:scale\(\.96\);\}/);
  assert.match(HTML, /\.btn:active\{transform:scale\(\.98\);\}/);
});

test('barras de desgaste, medallas y chips del chat entran con animación; Correr cambia de panel con fundido', () => {
  assert.match(HTML, /\.wearbar > div\{transform-origin:left; animation:barGrow/);
  assert.match(HTML, /\.pr-medal-grid \.pr-medal\{animation:cardIn/);
  assert.match(HTML, /\.chat-chips \.chat-chip\{animation:msgEnter/);
  assert.match(HTML, /#runIdle, #runActive, #runSummary\{animation:rdPanelIn \.24s ease-out;\}/);
  assert.match(HTML, /#runSummary > \.card, #runSummary > \.btn\{animation:cardIn/);
});

test('todas las transiciones nuevas se apagan con reducir movimiento', () => {
  assert.match(HTML, /@media \(prefers-reduced-motion:reduce\)\{ \.choice, \.day-pill, \.lang-pill, \.btn\{transition:none;\} \.wearbar > div, \.pr-medal-grid \.pr-medal, \.chat-chips \.chat-chip, #runIdle, #runActive, #runSummary, #runSummary > \*\{animation:none !important;\} \}/);
});

test('cuenta animada: solo cuando el número cambió desde la última vez que se vio', () => {
  assert.ok(APP.includes('function countUpOnChange(root){'));
  assert.ok(APP.includes('countUpOnChange(st);') && APP.includes('countUpOnChange(el);'));
  assert.ok(APP.includes('data-key="trend-km-${trendRange}"') && APP.includes("'perfil-runs', runs"));
  const app = loadApp();
  const animados = [];
  app.matchMedia = () => ({ matches: false });
  app.requestAnimationFrame = fn => { animados.push(fn); };
  const mk = (key, txt) => ({ dataset: { key, count: '5' }, textContent: txt });
  const el1 = mk('k1', '5');
  const root = { querySelectorAll: () => [el1] };
  app.countUpOnChange(root);
  const primeros = animados.length;
  assert.ok(primeros >= 1, 'la primera vez anima');
  app.countUpOnChange(root);
  assert.equal(animados.length, primeros, 'con el mismo número no vuelve a animar');
  el1.textContent = '7';
  app.countUpOnChange(root);
  assert.ok(animados.length > primeros, 'si el número cambia, anima de nuevo');
});
