// Borrar cuenta / datos con contraseña olvidada: el diálogo que pide la contraseña ofrece "¿Olvidaste tu contraseña?" y arranca la recuperación por código al correo de la cuenta.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('el diálogo de contraseña trae el enlace de contraseña olvidada y lo resuelve como { forgot:true }', () => {
  assert.match(app, /id="confirm-forgot-btn"/);
  assert.match(app, /cleanup\(\{ forgot:true, captchaToken \}\)/);
});

test('confirmDestructiveWithPassword manda el código de recuperación al correo de la cuenta y corta el borrado', () => {
  const i = app.indexOf('async function confirmDestructiveWithPassword');
  const body = app.slice(i, app.indexOf('async function resetApp'));
  assert.match(body, /if\(answer\.forgot\)/);
  assert.match(body, /resetPasswordForEmail\(accEmail/);
  assert.match(body, /showRecoveryCodeScreen\(accEmail\)/);
  // después de pedir el código devuelve null: no se borra nada sin la contraseña o sin completar la recuperación
  assert.match(body, /showRecoveryCodeScreen\(accEmail\);[\s\S]*?return null;\s*\}/);
});

test('el servidor sigue exigiendo ingreso reciente: la recuperación no abre un atajo para borrar', () => {
  const srv = fs.readFileSync(path.join(__dirname, '..', 'api', 'delete-account.js'), 'utf8');
  assert.match(srv, /isRecentLogin\(auth, 600\)/);
});
