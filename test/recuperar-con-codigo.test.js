// Recuperar la contraseña con un código de 6 dígitos escrito en la app (el enlace del correo sigue funcionando).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');
const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];

function fn(name) {
  const i = APP.indexOf('function ' + name + '(');
  assert.ok(i >= 0, 'falta ' + name);
  return APP.slice(i, APP.indexOf('\n}\n', i) + 2);
}

test('la pantalla de nueva contraseña tiene un campo de código que solo se muestra al recuperar por código', () => {
  const s = HTML.slice(HTML.indexOf('id="recovery-set-password"'), HTML.indexOf('id="recovery-submit-btn"'));
  assert.ok(s.includes('id="recovery-code"') && s.includes('autocomplete="one-time-code"') && s.includes('inputmode="numeric"'));
  assert.ok(s.includes('id="recovery-code-field"') && /id="recovery-code-field"[^>]*display:none/.test(s));
  assert.ok(!/\sonclick=|\soninput=/.test(s));
});

test('al pedir el correo de recuperación se abre la pantalla para escribir el código', () => {
  const f = fn('handleForgotPassword');
  assert.ok(f.includes('showRecoveryCodeScreen('));
});

test('canjear el código usa verifyOtp tipo recovery en el cliente aislado y sigue por el mismo camino que el enlace', () => {
  const f = fn('showRecoveryCodeScreen') + fn('redeemRecoveryCode');
  assert.ok(/verifyOtp\(\{\s*email: recoveryCodeEmail, token: code, type: 'recovery'/.test(f));
  assert.ok(f.includes('makeIsolatedAuthClient()') && f.includes('recoveryClient = iso'));
  assert.ok(fn('submitNewPassword').includes('redeemRecoveryCode('));
});

test('plantilla del correo de recuperación con el código', () => {
  const h = read('email-templates/reset-password.html');
  assert.ok(h.includes('{{ .Token }}') && h.includes('codeLabel'));
});

test('los textos nuevos existen en los 6 idiomas', () => {
  for (const l of LANGS) {
    const s = read('locales/' + l + '.js');
    assert.ok(s.includes('recovery_code_lead:"'), l);
  }
});

test('el código se confirma primero y solo si está bien aparece el paso de la nueva contraseña', () => {
  // paso 1: el botón del código existe, empieza oculto y llama a submitRecoveryCode (también con Enter)
  assert.ok(/id="recovery-code-btn-wrap"[^>]*display:none/.test(HTML) && HTML.includes('data-on-click="submitRecoveryCode()"'));
  assert.ok(HTML.includes('id="recovery-pw-field"') && HTML.includes('id="recovery-pw-btn"'));
  // al abrir la pantalla del código se muestra solo el paso 1; al abrir por enlace, solo el paso 2
  assert.ok(fn('showRecoveryCodeScreen').includes("setRecoveryStep('code')"));
  assert.ok(fn('showRecoveryScreen').includes("setRecoveryStep('password')"));
  // paso 2 solo si el código fue válido (redeemRecoveryCode devuelve false si falla)
  const f = APP.slice(APP.indexOf('async function submitRecoveryCode()'), APP.indexOf('async function redeemRecoveryCode()'));
  assert.ok(f.includes('if(!(await redeemRecoveryCode())) return;'));
  assert.ok(f.indexOf('if(!(await redeemRecoveryCode())) return;') < f.indexOf("setRecoveryStep('password')"));
  // el paso 1 no muestra el campo de contraseña
  const s = fn('setRecoveryStep');
  assert.ok(s.includes("show('recovery-pw-field', step === 'password')") && s.includes("show('recovery-code-field', step === 'code')"));
});
