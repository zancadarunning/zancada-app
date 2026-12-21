const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('deslizar dentro de una pantalla abierta no actualiza la app', () => {
  const app = read('app.js');
  const i = app.indexOf("document.addEventListener('touchstart', e=>{\n  // El chat");
  assert.ok(i > -1);
  assert.match(app.slice(i, i + 900), /closest\('\.overlay, \.overlay-sheet'\)\)\{ pullActive = false; return; \}/);
});

test('arrastrar para cerrar solo arranca desde la cabecera de la pantalla', () => {
  assert.match(read('app.js'), /e\.clientY - sheet\.getBoundingClientRect\(\)\.top > SHEET_DRAG_ZONE_PX\) return;/);
  assert.match(read('index.html'), /\.overlay\{--ov-px:24px; overscroll-behavior:contain;\}/);
});
