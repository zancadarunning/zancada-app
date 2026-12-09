// Confirmación de cuenta con código de 6 dígitos escrito dentro de la app (el enlace del correo sigue funcionando).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');
const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];
const NEW_KEYS = ['confirm_code_label', 'confirm_code_btn', 'confirm_code_err', 'confirm_open_mail', 'confirm_resend_in'];

function fn(name) {
  const i = APP.indexOf('function ' + name + '(');
  assert.ok(i >= 0, 'falta ' + name);
  const end = APP.indexOf('\n}\n', i);
  return APP.slice(i, end + 2);
}

test('la pantalla de confirmación tiene campo de código y botón, sin handlers en línea', () => {
  const s = HTML.slice(HTML.indexOf('id="confirm-email"'), HTML.indexOf('id="recovery-set-password"'));
  assert.ok(s.includes('id="confirm-code"') && s.includes('autocomplete="one-time-code"') && s.includes('inputmode="numeric"'));
  assert.ok(s.includes('data-on-click="submitConfirmCode()"'));
  assert.ok(s.includes('id="confirm-open-mail"') && s.includes('rel="noopener noreferrer"'));
  assert.ok(!/\sonclick=|\soninput=/.test(s));
});

test('submitConfirmCode verifica el código con verifyOtp de tipo signup y entra con la sesión', () => {
  const f = fn('submitConfirmCode');
  assert.ok(/verifyOtp\(\{\s*email: confirmEmailAddr, token: code, type: 'signup'/.test(f));
  assert.ok(f.includes('loadUserAndEnter(') && f.includes("t('confirm_code_err')"));
  assert.ok(f.includes('{6,10}') || /length\s*<\s*6|length\s*>\s*10/.test(f), 'valida entre 6 y 10 dígitos');
});

test('el sondeo del enlace del correo se mantiene como respaldo', () => {
  assert.ok(fn('showConfirmEmailScreen').includes('startConfirmEmailPolling()'));
});

test('mailInboxUrl elige el servicio según el dominio y no inventa uno desconocido', () => {
  const mailInboxUrl = new Function(fn('mailInboxUrl') + '; return mailInboxUrl;')();
  assert.match(mailInboxUrl('ana@gmail.com'), /^https:\/\/mail\.google\.com\//);
  assert.match(mailInboxUrl('ana@googlemail.com'), /^https:\/\/mail\.google\.com\//);
  assert.match(mailInboxUrl('ana@outlook.com'), /^https:\/\/outlook\.live\.com\//);
  assert.match(mailInboxUrl('ana@HOTMAIL.es'), /^https:\/\/outlook\.live\.com\//);
  assert.match(mailInboxUrl('ana@yahoo.com.ar'), /^https:\/\/mail\.yahoo\.com/);
  assert.match(mailInboxUrl('ana@icloud.com'), /^https:\/\/www\.icloud\.com\/mail/);
  assert.equal(mailInboxUrl('ana@empresa.com'), '');
  assert.equal(mailInboxUrl('sin-arroba'), '');
});

test('los textos nuevos existen en los 6 idiomas', () => {
  for (const l of LANGS) {
    const s = read('locales/' + l + '.js');
    for (const k of NEW_KEYS) assert.ok(s.includes(k + ':"'), l + ' ' + k);
  }
  assert.ok(read('locales/es.js').includes('confirm_resend_in:"Reenviar en {n} s"'));
});
