// Los correos de seguridad avisan que Zancada nunca pide la contraseña ni el código por otro canal
// (anti-phishing). Las plantillas de Supabase no las sirve el repositorio: se pegan a mano (email-templates/INSTRUCCIONES.md).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { buildAlertEmail, LANGS } = require('../api/_lib/login-alert');

const LANG_LIST = ['es', 'en', 'pt', 'fr', 'it', 'de'];

for (const file of ['confirm-signup.html', 'reset-password.html']) {
  test(`${file}: la leyenda existe en los 6 idiomas y se muestra una vez`, () => {
    const s = fs.readFileSync(path.join(__dirname, '..', 'email-templates', file), 'utf8');
    assert.equal((s.match(/\{\{ \$safety := /g) || []).length, 1, 'valor por defecto (es)');
    assert.equal((s.match(/\{\{ \$safety = /g) || []).length, 5, 'en, pt, fr, it, de');
    assert.equal((s.match(/\{\{ \$safety \}\}/g) || []).length, 1, 'se pinta una sola vez');
    assert.ok(/Nunca te pediremos tu contraseña ni este código/.test(s), 'el código se usa solo dentro de la app');
    assert.ok(/We will never ask for your password or this code/.test(s));
    // el correo trae un código que la persona SÍ escribe en la app: la leyenda no puede decir "nunca pediremos tu código" a secas
    assert.ok(!/ni tu código de verificación/i.test(s));
  });
}

test('el aviso de inicio de sesión nuevo trae la leyenda en los 6 idiomas', () => {
  assert.deepEqual([...LANGS].sort(), [...LANG_LIST].sort());
  const esperado = {
    es: 'Nunca te pediremos tu contraseña', en: 'We will never ask for your password', pt: 'Nunca pediremos sua senha',
    fr: 'Nous ne te demanderons jamais ton mot de passe', it: 'Non ti chiederemo mai la password', de: 'Wir werden dich niemals'
  };
  for (const lang of LANG_LIST) {
    const { text } = buildAlertEmail({ lang, ua: 'Mozilla/5.0 (iPhone)', countryHeader: 'AR', tz: 'America/Argentina/Buenos_Aires', now: 0 });
    assert.ok(text.includes(esperado[lang]), lang);
    assert.ok(text.trim().endsWith('— Zancada'), lang + ': la firma sigue al final');
    assert.ok(!/https?:\/\//.test(text), lang + ': el aviso no lleva enlaces');
  }
});
