// Botón de arrepentimiento y botón de baja (Disposición 954/2025), 2026-12-18: código, correo, topes, endpoint y pantallas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const W = require('../api/_lib/withdrawal');
const handler = require('../api/withdrawal');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const mkRes = () => ({ code: 0, body: null, sent: null, headers: {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, send(b) { this.sent = b; return this; }, setHeader(k, v) { this.headers[k] = v; }, end() { return this; } });

test('el código: tipo, año y 6 letras sin confusiones (0/O, 1/I)', () => {
  const now = new Date(Date.UTC(2026, 11, 18));
  const a = W.makeCode('arrepentimiento', now), b = W.makeCode('baja', now);
  assert.match(a, /^ARR-2026-[A-HJ-NP-Z2-9]{6}$/); assert.match(b, /^BAJA-2026-[A-HJ-NP-Z2-9]{6}$/);
  assert.notEqual(W.makeCode('baja', now), W.makeCode('baja', now));
});

test('normalizeEmail: acepta correos normales y rechaza basura', () => {
  assert.equal(W.normalizeEmail('  Ana@Correo.COM '), 'ana@correo.com');
  for (const bad of ['', 'sin-arroba', 'a@b', 'a b@c.com', '<x>@y.com', 'a@b.c', null, undefined, 'x'.repeat(260) + '@a.com']) assert.equal(W.normalizeEmail(bad), '', String(bad));
});

test('el correo a la persona lleva el código, el horario y los pasos de la tienda correcta, en los 6 idiomas', () => {
  for (const lang of W.LANGS) for (const kind of ['arrepentimiento', 'baja']) {
    const g = W.userMail({ code: 'ARR-2026-ABC234', kind, platform: 'android', lang, when: new Date(0) });
    assert.match(g.subject, /ARR-2026-ABC234/); assert.match(g.text, /ARR-2026-ABC234/); assert.match(g.text, /play\.google\.com\/store\/account\/subscriptions/); assert.doesNotMatch(g.text, /apps\.apple\.com/);
    assert.match(g.text, /9/); assert.match(g.text, /17/); assert.match(g.text, /info@zancada\.org/);
    const i = W.userMail({ code: 'X', kind, platform: 'ios', lang });
    assert.match(i.text, /apps\.apple\.com\/account\/subscriptions/); assert.doesNotMatch(i.text, /play\.google\.com/);
    if (kind === 'arrepentimiento') assert.match(i.text, /reportaproblem\.apple\.com/);
    const w = W.userMail({ code: 'X', kind, platform: 'web', lang });
    assert.match(w.text, /play\.google\.com/); assert.match(w.text, /apps\.apple\.com/);
  }
});

test('el aviso para quien atiende trae código, correo, plataforma y qué hacer; un idioma raro cae en español', () => {
  const o = W.ownerMail({ code: 'BAJA-2026-ABC234', kind: 'baja', email: 'a@b.com', accountId: 'u1', platform: 'ios', lang: 'xx' });
  assert.match(o.subject, /BAJA-2026-ABC234/); assert.match(o.text, /a@b\.com/); assert.match(o.text, /Apple: no hay nada que hacer/); assert.match(o.text, /withdrawal_requests/);
  assert.match(W.ownerMail({ code: 'ARR-2026-ABC234', kind: 'arrepentimiento', email: 'a@b.com', platform: 'android', lang: 'es' }).text, /Google Play: no hay nada que hacer/);
  assert.match(W.userMail({ code: 'C', kind: 'baja', platform: 'web', lang: 'xx' }).subject, /Tu pedido de baja/);
});

test('la página de respuesta del formulario escapa todo y no lleva scripts', () => {
  const html = W.resultPage({ lang: 'es', state: 'ok', code: '<b>ARR</b>', emailed: true });
  assert.doesNotMatch(html, /<script/i); assert.match(html, /&lt;b&gt;ARR/); assert.match(html, /arrepentimiento\.html#es/);
  assert.match(W.resultPage({ lang: 'en', state: 'limit' }), /Write to info@zancada\.org/);
});

function withFetch(routes, fn) {
  const real = global.fetch, calls = [];
  global.fetch = async (url, opts) => { calls.push({ url: String(url), opts }); const r = routes(String(url), opts); return { ok: r.ok !== false, status: r.status || 200, json: async () => r.json === undefined ? true : r.json }; };
  process.env.SUPABASE_URL = 'https://x.supabase.co'; process.env.SUPABASE_SERVICE_KEY = 'k'; process.env.RESEND_API_KEY = 're_test';
  return Promise.resolve(fn(calls)).finally(() => { global.fetch = real; });
}
const okRoutes = (u) => u.includes('/rpc/increment_chat_usage') ? { json: true } : (u.includes('withdrawal_requests') ? { status: 201 } : { status: 200 });

test('endpoint: método, tipo y correo se validan antes de tocar nada', async () => {
  let r = mkRes(); await handler({ method: 'GET', headers: {} }, r); assert.equal(r.code, 405);
  await withFetch(okRoutes, async (calls) => {
    r = mkRes(); await handler({ method: 'POST', headers: {}, body: { kind: 'otra', email: 'a@b.com' } }, r); assert.equal(r.code, 400);
    r = mkRes(); await handler({ method: 'POST', headers: {}, body: { kind: 'baja', email: 'no-es-correo' } }, r); assert.equal(r.code, 400);
    assert.equal(calls.length, 0, 'sin llamadas externas si el pedido es inválido');
  });
});

test('endpoint sin sesión: registra, devuelve el código y manda dos correos (persona y soporte)', async () => {
  await withFetch(okRoutes, async (calls) => {
    const r = mkRes(); await handler({ method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4' }, body: { kind: 'arrepentimiento', email: 'Ana@Correo.com', lang: 'es', platform: 'web' } }, r);
    assert.equal(r.code, 200); assert.match(r.body.code, /^ARR-\d{4}-[A-Z2-9]{6}$/); assert.equal(r.body.emailed, true);
    const ins = calls.find(c => c.url.includes('/rest/v1/withdrawal_requests')); const row = JSON.parse(ins.opts.body);
    assert.equal(row.email, 'ana@correo.com'); assert.equal(row.account_id, null); assert.equal(row.kind, 'arrepentimiento');
    const mails = calls.filter(c => c.url.includes('api.resend.com')).map(c => JSON.parse(c.opts.body));
    assert.equal(mails.length, 2); assert.deepEqual(mails.map(m => m.to[0]).sort(), ['ana@correo.com', 'info@zancada.org']);
    assert.equal(r.headers['Cache-Control'], 'private, no-store');
  });
});

test('endpoint con formulario de la web: responde una página con el código (sin JSON)', async () => {
  await withFetch(okRoutes, async () => {
    const r = mkRes(); await handler({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'kind=baja&email=a%40b.com&lang=en' }, r);
    assert.equal(r.code, 200); assert.match(r.headers['Content-Type'], /text\/html/); assert.match(r.sent, /BAJA-\d{4}-/); assert.match(r.sent, /Your code/);
    const bad = mkRes(); await handler({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'kind=baja&email=x&lang=de' }, bad);
    assert.equal(bad.code, 400); assert.match(bad.sent, /<html lang="de">/);
  });
});

test('endpoint: si ya se pasó el tope diario responde 429 y no registra nada', async () => {
  await withFetch(u => u.includes('/rpc/increment_chat_usage') ? { json: false } : { status: 201 }, async (calls) => {
    const r = mkRes(); await handler({ method: 'POST', headers: {}, body: { kind: 'baja', email: 'a@b.com' } }, r);
    assert.equal(r.code, 429); assert.ok(!calls.some(c => c.url.includes('/rest/v1/withdrawal_requests')));
  });
});

test('endpoint: si no se puede guardar, 503 y no se manda ningún correo con un código que no existe', async () => {
  await withFetch(u => u.includes('/rpc/') ? { json: true } : u.includes('withdrawal_requests') ? { ok: false, status: 500 } : { status: 200 }, async (calls) => {
    const r = mkRes(); await handler({ method: 'POST', headers: {}, body: { kind: 'baja', email: 'a@b.com' } }, r);
    assert.equal(r.code, 503); assert.ok(!calls.some(c => c.url.includes('api.resend.com')));
  });
});

test('endpoint con sesión: usa el correo y la cuenta que verifica el servidor, no los del cliente', async () => {
  await withFetch(u => u.includes('/auth/v1/user') ? { json: { id: 'user-1', email: 'real@cuenta.com' } } : okRoutes(u), async (calls) => {
    const r = mkRes(); await handler({ method: 'POST', headers: { authorization: 'Bearer tok' }, body: { kind: 'baja', email: 'otro@falso.com', platform: 'android' } }, r);
    assert.equal(r.code, 200);
    const row = JSON.parse(calls.find(c => c.url.includes('/rest/v1/withdrawal_requests')).opts.body);
    assert.equal(row.email, 'real@cuenta.com'); assert.equal(row.account_id, 'user-1'); assert.equal(row.platform, 'android');
    const r2 = mkRes(); await withFetch(u => u.includes('/auth/v1/user') ? { ok: false, status: 401, json: {} } : okRoutes(u), () => handler({ method: 'POST', headers: { authorization: 'Bearer malo' }, body: { kind: 'baja' } }, r2));
    assert.equal(r2.code, 401);
  });
});

test('SQL: tabla con RLS, sin permisos para anon/authenticated y sin clave foránea (se conserva si se borra la cuenta)', () => {
  const s = read('sql/withdrawal_requests.sql').replace(/--.*$/gm, '');
  assert.match(s, /alter table public\.withdrawal_requests enable row level security/i);
  assert.match(s, /revoke all on public\.withdrawal_requests from anon, authenticated/i);
  assert.doesNotMatch(s, /references\s+auth\.users/i); assert.doesNotMatch(s, /\buser_id\b/i);
});

test('app: la hoja registra con el servidor, no pide datos y ofrece la tienda; los textos existen en los 6 idiomas', () => {
  const app = read('app.js'), html = read('index.html');
  assert.match(app, /fetch\(apiUrl\('\/api\/withdrawal'\)/); assert.match(app, /'Authorization': 'Bearer ' \+ session\.access_token/);
  assert.match(app, /play\.google\.com\/store\/account\/subscriptions\?package=org\.zancada\.app/); assert.match(app, /apps\.apple\.com\/account\/subscriptions/);
  const sheet = html.slice(html.indexOf('id="withdraw-sheet"'), html.indexOf('id="update-sheet"'));
  assert.doesNotMatch(sheet, /<input/i, 'sin campos: un toque registra el pedido'); assert.doesNotMatch(sheet, /\sonclick=/i); assert.match(sheet, /role="dialog"/);
  for (const l of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const s = read('locales/' + l + '.js');
    for (const k of ['withdraw_baja_link', 'withdraw_title_arr', 'withdraw_title_baja', 'withdraw_body_arr', 'withdraw_body_baja', 'withdraw_body_arr_android', 'withdraw_body_arr_ios', 'withdraw_body_baja_android', 'withdraw_body_baja_ios', 'withdraw_google_refund', 'withdraw_btn_arr', 'withdraw_btn_baja', 'withdraw_close', 'withdraw_busy', 'withdraw_done_title', 'withdraw_code', 'withdraw_sent', 'withdraw_not_sent', 'withdraw_store_android', 'withdraw_store_ios', 'withdraw_apple_refund', 'withdraw_error', 'withdraw_limit', 'withdraw_hours']) assert.match(s, new RegExp(k + ':"'), l + ' ' + k);
  }
});

test('legales: citan la Disposición 954/2025, el horario de atención y la conservación del pedido', () => {
  const T = read('js/legal-terms.js'), P = read('js/legal-privacy.js');
  assert.match(T, /954\/2025/); assert.match(T, /lunes a viernes de 9 a 17/); assert.match(P, /Pedidos de arrepentimiento y de baja/); assert.match(read('eliminar-cuenta.html'), /pedido de arrepentimiento o de baja/);
});
