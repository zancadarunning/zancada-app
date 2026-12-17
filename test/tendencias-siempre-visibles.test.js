// Historial: Tendencias arriba del todo y visible aunque no haya carreras; Tu progreso y Forma física viven en Perfil.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./support/load-app');

test('sin carreras el Historial dibuja Tendencias (sin Compartir) y la invitación a correr, sin errores', () => {
  const app = loadApp();
  app.state.runs = [];
  const el = { innerHTML: '', style: {}, classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => [], addEventListener() {} };
  const real = app.document.getElementById.bind(app.document);
  app.document.getElementById = (id) => (id === 'history-list' ? el : real(id));
  app.renderHistory();
  assert.ok(el.innerHTML.includes('trend-bars'), 'Tendencias visible');
  assert.ok(!el.innerHTML.includes('hist-share-btn'), 'sin botón Compartir');
  assert.ok(el.innerHTML.includes('empty-card'), 'invitación a correr');
  assert.ok(el.innerHTML.indexOf('trend-bars') < el.innerHTML.indexOf('empty-card'), 'Tendencias arriba');
});

test('el Historial ya no dibuja Tu progreso ni Forma física', () => {
  const app = loadApp();
  app.state.runs = [];
  const el = { innerHTML: '', style: {}, classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => [], addEventListener() {} };
  const real = app.document.getElementById.bind(app.document);
  app.document.getElementById = (id) => (id === 'history-list' ? el : real(id));
  app.renderHistory();
  assert.ok(!el.innerHTML.includes('pg-card'));
});
