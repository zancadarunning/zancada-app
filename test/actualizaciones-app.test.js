// Aviso de versión nueva de la app nativa (2026-12-18): decisión, reglas de cuándo mostrarlo, servidor y textos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const handler = require('../api/app-version');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const mkRes = () => ({ code: 0, body: null, headers: {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, setHeader(k, v) { this.headers[k] = v; }, end() { return this; } });

test('compareVersions: compara por números, no por texto', () => {
  const app = loadApp();
  assert.equal(app.compareVersions('1.0.9', '1.0.10'), -1);
  assert.equal(app.compareVersions('1.0.34', '1.0.34'), 0);
  assert.equal(app.compareVersions('1.1', '1.0.99'), 1);
  assert.equal(app.compareVersions('1.0', '1.0.0'), 0);
  assert.equal(app.compareVersions(undefined, '0'), 0);
});

test('Android: obligatoria si la versión instalada es menor que la mínima del servidor o si Google la marca de prioridad alta', () => {
  const app = loadApp();
  const cfg = { android: { min: 35, latestName: '1.0.34' } };
  const info = (o) => Object.assign({ currentVersionCode: '34', updateAvailability: 2 }, o);
  assert.equal(app.decideUpdatePrompt({ platform: 'android', cfg, info: info() }).kind, 'mandatory');
  assert.equal(app.decideUpdatePrompt({ platform: 'android', cfg: { android: { min: 0 } }, info: info({ updatePriority: 5 }) }).kind, 'mandatory');
  assert.equal(app.decideUpdatePrompt({ platform: 'android', cfg: { android: { min: 0 } }, info: info({ updatePriority: 3 }) }).kind, 'optional');
  assert.equal(app.decideUpdatePrompt({ platform: 'android', cfg: { android: { min: 0 } }, info: info({ updateAvailability: 1 }) }).kind, 'none', 'si la tienda no tiene nada nuevo y no hay mínima, no se avisa');
  assert.equal(app.decideUpdatePrompt({ platform: 'android', cfg: { android: { min: 34 } }, info: info({ updateAvailability: 1 }) }).kind, 'none', 'igual a la mínima no es obligatoria');
  assert.equal(app.decideUpdatePrompt({ platform: 'android', cfg, info: info({ updateAvailability: 1 }) }).kind, 'mandatory', 'obligatoria aunque la tienda todavía no la ofrezca: abre la ficha de la tienda');
});

test('iPhone: obligatoria por la versión mínima del servidor; opcional si la App Store tiene una más nueva', () => {
  const app = loadApp();
  const base = { currentVersionName: '1.0.5', updateAvailability: 1 };
  assert.equal(app.decideUpdatePrompt({ platform: 'ios', cfg: { ios: { min: '1.0.10' } }, info: base }).kind, 'mandatory');
  assert.equal(app.decideUpdatePrompt({ platform: 'ios', cfg: { ios: { min: '0' } }, info: base }).kind, 'none');
  const r = app.decideUpdatePrompt({ platform: 'ios', cfg: { ios: { min: '0' } }, info: Object.assign({}, base, { updateAvailability: 2, availableVersionName: '1.0.9' }) });
  assert.equal(r.kind, 'optional'); assert.equal(r.version, '1.0.9');
});

test('ante datos raros no avisa (nunca bloquea por un error)', () => {
  const app = loadApp();
  assert.equal(app.decideUpdatePrompt(null).kind, 'none');
  assert.equal(app.decideUpdatePrompt({ platform: 'android', cfg: null, info: null }).kind, 'none');
  assert.equal(app.decideUpdatePrompt({ platform: 'android', cfg: { android: { min: 99 } }, info: { currentVersionCode: 'abc', updateAvailability: 2 } }).kind, 'none');
  assert.equal(app.decideUpdatePrompt({ platform: 'web', cfg: {}, info: { updateAvailability: 2 } }).kind, 'none');
});

test('/api/app-version: público, con CORS para la app, solo GET, y por defecto nada es obligatorio', () => {
  let r = mkRes(); handler({ method: 'GET', headers: { origin: 'https://localhost' } }, r);
  assert.equal(r.code, 200); assert.equal(r.headers['Access-Control-Allow-Origin'], 'https://localhost');
  assert.equal(r.body.android.min, 0); assert.equal(String(r.body.ios.min), '0');
  assert.match(r.headers['Cache-Control'], /s-maxage/);
  r = mkRes(); handler({ method: 'POST', headers: {} }, r); assert.equal(r.code, 405);
  const src = read('api/app-version.js'); assert.doesNotMatch(src, /process\.env|fetch\(/);
});

test('el aviso respeta las reglas: no en carreras, alta ni consentimiento; Atrás y Escape; sin manejadores en línea', () => {
  const app = read('app.js'), html = read('index.html');
  const fn = name => { const i = app.indexOf('function ' + name); return app.slice(i, app.indexOf('\n}\n', i)); };
  const can = fn('canShowUpdatePrompt');
  assert.match(can, /tracker\.running/); assert.match(can, /exercising/); assert.match(can, /state\.onboarded/); assert.match(can, /hasConsent/); assert.match(can, /consent-modal/);
  assert.match(app, /updSheet && updSheet\.style\.display !== 'none'\)\{ if\(!updatePromptCtx\.mandatory\) updateLater\(\); return; \}/, 'Atrás: cierra la opcional y no hace nada en la obligatoria');
  assert.match(fn('updateLater'), /if\(updatePromptCtx\.mandatory\) return;/);
  assert.match(app, /ev\.key === 'Escape' && !updatePromptCtx\.mandatory/);
  const sheet = html.slice(html.indexOf('id="update-sheet"'), html.indexOf('id="consent-modal"'));
  assert.doesNotMatch(sheet, /\sonclick=/i); assert.match(sheet, /role="dialog"/); assert.match(sheet, /aria-modal="true"/);
  assert.match(fn('checkForAppUpdate'), /catch\(e\)\{ \/\* sin aviso/);
});

test('los textos del aviso existen en los 6 idiomas', () => {
  for (const l of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const s = read('locales/' + l + '.js');
    for (const k of ['update_title', 'update_title_must', 'update_body', 'update_body_must', 'update_cta', 'update_later', 'update_version', 'update_downloading', 'update_restart', 'update_check_btn', 'update_uptodate']) assert.match(s, new RegExp(k + ':"'), l + ' ' + k);
  }
});
