// El idioma ya se detectaba por el teléfono, pero fechas, números y voz usaban una región fija (es-AR, pt-BR...). Ahora respetan la región del teléfono si es el mismo idioma.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function resolverCon(navigator) {
  const i = app.indexOf('function resolveLocale(l, def){');
  const j = app.indexOf('const LOCALE_MAP = {}', i);
  assert.ok(i > 0 && j > i, 'existe resolveLocale');
  const ctx = vm.createContext({ navigator, Intl });
  vm.runInContext(app.slice(i, j) + '; this.f = resolveLocale;', ctx);
  return ctx.f;
}

test('usa la región del teléfono cuando es el mismo idioma', () => {
  assert.equal(resolverCon({ languages: ['es-MX', 'en-US'], language: 'es-MX' })('es', 'es-AR'), 'es-MX');
  assert.equal(resolverCon({ languages: ['es-ES'], language: 'es-ES' })('es', 'es-AR'), 'es-ES');
  assert.equal(resolverCon({ languages: ['pt-PT'], language: 'pt-PT' })('pt', 'pt-BR'), 'pt-PT');
  assert.equal(resolverCon({ languages: ['en-GB'], language: 'en-GB' })('en', 'en-US'), 'en-GB');
  assert.equal(resolverCon({ languages: ['fr-CA'], language: 'fr-CA' })('fr', 'fr-FR'), 'fr-CA');
});

test('usa el valor de siempre si el teléfono no tiene región o es otro idioma', () => {
  assert.equal(resolverCon({ languages: ['es'], language: 'es' })('es', 'es-AR'), 'es-AR');
  assert.equal(resolverCon({ languages: ['en-US'], language: 'en-US' })('es', 'es-AR'), 'es-AR');
  assert.equal(resolverCon({ language: 'de-AT' })('de', 'de-DE'), 'de-AT');
  assert.equal(resolverCon(undefined)('es', 'es-AR'), 'es-AR');
});

test('una etiqueta rara o inválida no rompe nada', () => {
  assert.equal(resolverCon({ languages: ['es-@@@', 42, null], language: 'es' })('es', 'es-AR'), 'es-AR');
});

test('LOCALE_MAP sigue teniendo los 6 idiomas con valor', () => {
  assert.match(app, /const LOCALE_DEFAULTS=\{es:"es-AR",en:"en-US",pt:"pt-BR",fr:"fr-FR",it:"it-IT",de:"de-DE"\};/);
  assert.match(app, /Object\.keys\(LOCALE_DEFAULTS\)\.forEach\(l => \{ LOCALE_MAP\[l\] = resolveLocale\(l, LOCALE_DEFAULTS\[l\]\); \}\);/);
});

test('un idioma del teléfono que la app no tiene abre en inglés (app.js y boot-locale.js)', () => {
  const boot = fs.readFileSync(path.join(__dirname, '..', 'js', 'boot-locale.js'), 'utf8');
  assert.match(boot, /supported\.indexOf\(nav\) >= 0 \? nav : 'en'/);
  assert.match(app, /return supported\.includes\(nav\) \? nav : 'en';/);
});
