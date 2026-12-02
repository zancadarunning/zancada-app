// Foco del teclado dentro de los paneles (2026-12-02). Probado a mano en el navegador con Tab/Escape reales: abrir, Tab, Shift+Tab, vuelta completa,
// confirmación encima de un panel y calendario encima de un panel. Acá se cuidan las piezas para que nadie las saque sin querer
// (el navegador de mentira de los tests no tiene DOM de verdad, así que se comprueba el código).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const SRC = read('app.js');
const HTML = read('index.html');

test('al abrirse un panel el foco pasa al panel y al cerrarse vuelve al botón que lo abrió', () => {
  assert.match(SRC, /function onOverlayOpened\(el\)/);
  assert.match(SRC, /function onOverlayClosed\(el\)/);
  assert.match(SRC, /if\(isOpen && !was\)\{ overlayWasOpen\.set\(el, true\); onOverlayOpened\(el\); \}/);
  assert.match(SRC, /else if\(!isOpen && was\)\{ overlayWasOpen\.set\(el, false\); onOverlayClosed\(el\); \}/);
  assert.match(SRC, /el\.focus\(\{ preventScroll:true \}\)/, 'sin scroll al enfocar');
  assert.match(SRC, /setAttribute\('tabindex', '-1'\)/, 'el panel se puede enfocar por código pero no entra en el orden de Tab');
});

test('Tab queda dentro del panel de arriba y no recorre lo que hay detrás', () => {
  assert.match(SRC, /function topOpenOverlay\(\)/);
  assert.match(SRC, /function overlayFocusables\(root\)/);
  assert.match(SRC, /if\(!e\.shiftKey && a === last\)\{ e\.preventDefault\(\); first\.focus\(\); \}/);
  assert.match(SRC, /else if\(e\.shiftKey && a === first\)\{ e\.preventDefault\(\); last\.focus\(\); \}/);
  assert.match(SRC, /!ov\.contains\(a\)\)\{ e\.preventDefault\(\); \(e\.shiftKey \? last : first\)\.focus\(\)/, 'si el foco quedó detrás del panel se lo trae adentro');
});

test('si hay una capa encima del panel (confirmar, calendario, paywall) no se fuerza el Tab dentro del panel', () => {
  assert.match(SRC, /function layerAboveOverlay\(ov\)/);
  assert.match(SRC, /getElementById\('confirm-backdrop'\)/);
  assert.match(SRC, /if\(!ov \|\| layerAboveOverlay\(ov\)\) return;/);
  assert.match(SRC, /classList\.contains\('overlay-sheet'\) && !el\.classList\.contains\('overlay-open'\)\) return false/, 'un panel cerrado queda en display:block pero invisible: no cuenta como capa');
});

test('la tarjeta de confirmar: foco en Cancelar, Tab adentro, Escape la cancela a ella y no al panel de atrás, y el foco vuelve', () => {
  assert.match(SRC, /function trapTabInConfirm\(e\)/);
  assert.match(SRC, /if\(trapTabInConfirm\(e\)\) return;/);
  assert.match(SRC, /if\(!pwField && !codeField\) setTimeout\(\(\)=>\{ try\{ const c = document\.getElementById\('confirm-cancel-btn'\)/, 'el foco inicial es el botón que no destruye nada');
  assert.match(SRC, /confirmBd\.classList\.contains\('show'\)\)\{ const c = document\.getElementById\('confirm-cancel-btn'\); if\(c\)\{ e\.preventDefault\(\); c\.click\(\); \} return; \}/);
  assert.match(SRC, /const prevFocus = document\.activeElement;/);
  assert.match(SRC, /prevFocus\.focus\(\{ preventScroll:true \}\)/);
});

test('el panel enfocado por código no lleva contorno de foco', () => {
  assert.match(HTML, /\.overlay:focus, \.overlay-sheet:focus\{outline:none;\}/);
});

test('se mantiene lo que ya existía: rol de diálogo, aria-modal y Escape que usa el botón de atrás', () => {
  assert.match(SRC, /el\.setAttribute\('role','dialog'\)/);
  assert.match(SRC, /el\.setAttribute\('aria-modal','true'\)/);
  assert.match(SRC, /openOverlay\.querySelector\('\[data-i18n-aria="aria_back"\], \.share-close'\)/);
});
