// Borrar cuenta / datos con contraseña olvidada: el diálogo que pide la contraseña ofrece "¿Olvidaste tu contraseña?" y confirma con un código de 6 dígitos que llega al correo de la cuenta.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const srv = fs.readFileSync(path.join(__dirname, '..', 'api', 'delete-account.js'), 'utf8');

test('el diálogo de contraseña trae el enlace de contraseña olvidada y lo resuelve como { forgot:true }', () => {
  assert.match(app, /id="confirm-forgot-btn"/);
  assert.match(app, /cleanup\(\{ forgot:true \}\)/);
});

test('con la contraseña olvidada se confirma con el código del correo (mismo camino que Google/Apple), sin cambiar la contraseña', () => {
  const i = app.indexOf('async function confirmDestructiveWithPassword');
  const body = app.slice(i, app.indexOf('async function resetApp'));
  assert.match(body, /if\(answer\.forgot\)[\s\S]*confirmWithEmailCode\(session\)[\s\S]*return session\.access_token/);
  assert.doesNotMatch(body, /resetPasswordForEmail|showRecoveryCodeScreen/, 'no manda al flujo largo de recuperación');
  assert.match(body, /destructiveCode = null;/, 'no queda un código de un intento anterior');
});

test('el servidor exige ingreso reciente O código del correo para todos los proveedores', () => {
  assert.match(srv, /const needsCode = !verifyUser\.isRecentAuth\(auth, 600\)/);
  assert.match(srv, /if \(needsCode && !\(await consumeDeleteCode/);
  assert.doesNotMatch(srv, /oauthNeedsCode/);
});
