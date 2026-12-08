// Aviso de errores de la app: lo que falla en el teléfono llega a Sentry, sin datos de la persona, con topes, y la política lo dice.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const { clean, ownFrames } = require('../js/error-report.js');

test('el texto del error sale sin correos, ids, claves, coordenadas, consultas de direcciones ni contenido entre comillas', () => {
  // Clave inventada, armada por partes para que el control de claves no la tome por real.
  const fakeToken = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxIn0', 'abcDEF123456'].join('.');
  const out = clean('fallo de ana.perez@example.com en https://x.supabase.co/rest/v1/runs?user_id=eq.1&apikey=abc '
    + 'id 3f0c2a52-8d6e-4f5a-9a3e-1c2d3e4f5a6b en -34.603722,-58.381592 token ' + fakeToken + ' nota "me duele la rodilla izquierda" tel 1155667788');
  for (const secret of ['ana.perez', 'example.com', 'apikey', 'user_id=', '3f0c2a52', '34.603722', '58.381592', 'eyJ', 'rodilla', '1155667788']) assert.ok(!out.includes(secret), secret + ' en: ' + out);
});

test('lo que sirve para encontrar el fallo se conserva y el largo se acota', () => {
  assert.equal(clean("TypeError: Cannot read properties of undefined (reading 'distance')"), "TypeError: Cannot read properties of undefined (reading 'distance')");
  assert.ok(clean('x '.repeat(1000)).length <= 300);
});

test('de la traza solo quedan archivos propios con línea y columna', () => {
  const stack = 'TypeError: x\n at saveRun (https://www.zancada.org/app.js?v=1:2:345)\n at https://localhost/js/ui-events.js:10:2\n at chrome-extension://abc/content.js:1:1';
  assert.deepEqual(ownFrames(stack), ['app.js:2:345', 'js/ui-events.js:10:2']);
  assert.deepEqual(ownFrames('at chrome-extension://abc/content.js:1:1'), []);
});

// ---- en la app ----
function boot() {
  const listeners = {};
  const window = { addEventListener(type, fn) { listeners[type] = fn; }, Capacitor: { getPlatform: () => 'android' } };
  const sandbox = { window, document: { querySelector: () => ({ id: 'view-correr' }) }, APP_VERSION: '2026-12-08T00:00:00Z' };
  vm.createContext(sandbox);
  vm.runInContext(read('js/error-report.js'), sandbox);
  const sent = [];
  const fail = (message, line) => listeners.error({ message, error: { stack: 'Error\n at https://localhost/app.js:1:' + (line || 10) } });
  return { window, listeners, sent, fail };
}
const settle = () => new Promise((r) => setImmediate(r));

test('en la app: envía pantalla, versión y plataforma; no repite el mismo error y corta a los 5 por sesión', async () => {
  const { window, sent, fail } = boot();
  window.zancadaErrors.connect(async (p) => { sent.push(p); return true; });
  fail('Error: uno'); await settle();
  fail('Error: uno'); await settle();
  assert.equal(sent.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(sent[0])), { message: 'Error: uno', stack: ['app.js:1:10'], screen: 'view-correr', version: '2026-12-08T00:00:00Z', platform: 'android' });
  for (let i = 0; i < 20; i++) { fail('Error: otro ' + 'abcdefghijklmnopqrst'[i], 20 + i); await settle(); }
  assert.equal(sent.length, 5);
});

test('en la app: lo que falla antes de iniciar sesión espera y sale después', async () => {
  const { window, sent, fail } = boot();
  fail('Error: al arrancar');
  let session = false;
  window.zancadaErrors.connect(async (p) => { if (!session) return false; sent.push(p); return true; });
  await settle();
  assert.equal(sent.length, 0);
  session = true;
  window.zancadaErrors.flush(); await settle();
  assert.equal(sent.length, 1);
});

test('en la app: se ignoran cortes de red, errores de extensiones y rechazos que no son errores', async () => {
  const { window, listeners, sent, fail } = boot();
  window.zancadaErrors.connect(async (p) => { sent.push(p); return true; });
  fail('TypeError: Failed to fetch');
  fail('ResizeObserver loop limit exceeded');
  listeners.error({ message: 'Script error.' });
  listeners.error({ message: 'x', error: { stack: 'at chrome-extension://a/c.js:1:1' } });
  listeners.unhandledrejection({ reason: 'texto suelto' });
  await settle();
  assert.equal(sent.length, 0);
  listeners.unhandledrejection({ reason: { name: 'RangeError', message: 'fuera de rango', stack: 'at https://localhost/app.js:3:4' } });
  await settle();
  assert.equal(sent[0].message, 'RangeError: fuera de rango');
});

// ---- en el servidor ----
async function call(body, opts) {
  const o = opts || {};
  const stub = (p, exports) => { const id = require.resolve(p); require.cache[id] = { id, filename: id, loaded: true, exports }; return id; };
  const reported = [];
  const ids = [
    stub('../api/_lib/verify-user', async () => (o.anon ? { ok: false, status: 401, error: 'Unauthorized' } : { ok: true, userId: 'u-secreto', email: 'a@b.com' })),
    stub('../api/_lib/daily-cap', { withinDailyCap: async () => !o.capped }),
    stub('../api/_lib/sentry', { withSentry: (h) => h, reportClientError: async (info) => reported.push(info) })
  ];
  delete require.cache[require.resolve('../api/client-error')];
  const handler = require('../api/client-error');
  try {
    const out = await new Promise((resolve) => {
      const res = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { resolve({ code: this.code, body: b }); }, end() { resolve({ code: this.code }); } };
      handler({ method: o.method || 'POST', headers: {}, body }, res);
    });
    return Object.assign(out, { reported });
  } finally {
    ids.forEach((id) => delete require.cache[id]);
    delete require.cache[require.resolve('../api/client-error')];
  }
}
const good = { message: 'Error: de a@b.com', stack: ['app.js:1:2', '../../etc/passwd'], screen: 'view-correr', version: '2026-12-08T00:00:00Z', platform: 'android' };

test('servidor: exige sesión y método POST, y respeta el tope', async () => {
  assert.equal((await call(good, { anon: true })).code, 401);
  assert.equal((await call(good, { method: 'GET' })).code, 405);
  const capped = await call(good, { capped: true });
  assert.equal(capped.code, 429);
  assert.equal(capped.reported.length, 0);
  assert.equal((await call({}, {})).code, 400);
});

test('servidor: vuelve a limpiar todo y no manda a Sentry quién es la persona', async () => {
  const r = await call(good);
  assert.equal(r.code, 200);
  const info = r.reported[0];
  assert.ok(!JSON.stringify(info).match(/a@b\.com|u-secreto|passwd/));
  assert.deepEqual(info.stack, ['app.js:1:2']);
  assert.equal(info.screen, 'view-correr');
  const odd = (await call(Object.assign({}, good, { screen: '<script>', version: 'x'.repeat(500), platform: 'otra' }))).reported[0];
  assert.equal(odd.screen, ''); assert.equal(odd.version, ''); assert.equal(odd.platform, 'web');
});

test('servidor: el tope por cuenta y el global siguen puestos', () => {
  const s = read('api/client-error.js');
  assert.match(s, /'client-error', auth\.userId, PER_USER_PER_DAY/);
  assert.match(s, /'client-error-global', null, GLOBAL_PER_DAY/);
});

// ---- publicación ----
test('el aviso se carga antes que la app, queda disponible sin conexión y la política lo declara en los 6 idiomas', () => {
  const html = read('index.html');
  assert.ok(html.indexOf('/js/error-report.js') > 0 && html.indexOf('/js/error-report.js') < html.indexOf('/app.js'));
  assert.match(read('sw.js'), /\/js\/error-report\.js/);
  const L = new Function(read('js/legal-privacy.js').split('\n')[0].replace(/^const L =/, 'return ') + ';')();
  const words = { es: /error en la aplicación/, en: /error occurs in the app/, pt: /erro no aplicativo/, fr: /erreur survient dans l'application/, it: /errore nell'app/, de: /Fehler in der App/ };
  for (const l of Object.keys(words)) assert.match(L[l].sections[5].ul.join('\n'), words[l], l);
});
