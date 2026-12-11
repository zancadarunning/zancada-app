// Hallazgo 2026-12-11 (iPhone): al volver de Safari tras elegir la cuenta de Google, la pantalla de inicio se quedaba quieta varios segundos mientras se canjeaba el código y se cargaba la cuenta, sin ningún aviso.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function body() {
  const i = app.indexOf('async function finishGoogleAppReturn(url)');
  assert.ok(i > 0, 'existe finishGoogleAppReturn');
  return app.slice(i, app.indexOf('async function handleGoogleSignIn', i));
}

test('al volver de Google el botón vuelve a mostrar "Conectando…" hasta terminar', () => {
  const b = body();
  assert.match(b, /setBtnBusy\('welcome-google-btn', true, t\('google_loading'\)\)/);
  assert.ok(b.indexOf("setBtnBusy('welcome-google-btn', true") < b.indexOf('exchangeCodeForSession'), 'el aviso sale antes de canjear el código');
});

test('el botón se libera siempre (éxito, error o excepción) para poder reintentar', () => {
  const b = body();
  assert.match(b, /finally\{ setBtnBusy\('welcome-google-btn', false\); \}/);
});

test('el botón existe en index.html con ese id', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="welcome-google-btn"/);
});
