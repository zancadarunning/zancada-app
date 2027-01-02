// Guardado con comparación de versión (compare-and-swap) y arranque sin conexión.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./support/load-app');

const run = (id, extra) => Object.assign({ id, date: '2026-12-01T10:00:00.000Z', distanceKm: 5, durationSec: 1800 }, extra || {});

test('mergeRemoteIntoLocal: suma lo nuevo del servidor, respeta lo borrado acá, quita lo borrado allá y no pisa lo local', () => {
  const app = loadApp();
  const base = new Set(['a', 'b', 'c']);
  // acá: se borró "b", se agregó "L" y "a" quedó editada; el servidor: tiene "a", "c"?? no: borró "c", agregó "S"
  const local = { runs: [run('a', { name: 'editada acá' }), run('c'), run('L')], plan: [{ day: 'mon' }], chat: [] };
  const remote = { runs: [run('a'), run('b'), run('S')], plan: [{ day: 'mon' }], chat: [] };
  const out = app.mergeRemoteIntoLocal(local, remote, base);
  const ids = out.runs.map(r => r.id).sort();
  assert.deepEqual(ids, ['L', 'S', 'a'], 'queda: la nueva de acá (L), la nueva del servidor (S) y la que está en los dos (a); "b" borrada acá no vuelve, "c" borrada allá se va');
  assert.equal(out.runs.find(r => r.id === 'a').name, 'editada acá', 'la versión local de una carrera común se conserva');
});

test('mergeRemoteIntoLocal: el chat une por hora, el plan toma el día que el servidor vinculó a una carrera', () => {
  const app = loadApp();
  const local = { runs: [run('a')], weekStart: '2026-11-30', plan: [{ day: 'mon', status: null }, { day: 'tue', status: null }], chat: [{ role: 'user', text: 'hola', ts: 100 }, { role: 'coach', text: 'ok', ts: 300 }] };
  const remote = { runs: [run('a'), run('S')], weekStart: '2026-11-30', plan: [{ day: 'mon' }, { day: 'tue', status: 'done', linkedRunId: 'S' }], chat: [{ role: 'user', text: 'hola', ts: 100 }, { role: 'coach', text: 'importamos tu carrera', ts: 200 }] };
  const out = app.mergeRemoteIntoLocal(local, remote, new Set(['a']));
  assert.deepEqual(out.chat.map(m => m.ts), [100, 200, 300]);
  assert.equal(out.plan[1].status, 'done');
  assert.equal(out.plan[1].linkedRunId, 'S');
  assert.equal(out.plan[0].linkedRunId, undefined, 'un día sin vínculo en el servidor no cambia');
});

test('persist: si el servidor cambió mientras tanto, une su carrera nueva con la local y vuelve a guardar sobre esa versión (sin pisarla)', async () => {
  const updates = [];
  let phase = 'first';   // first = el primer guardado (sin versión conocida: upsert); conflict = el servidor ya tiene otra versión; ok = guardado normal
  const serverData = { onboarded: true, runs: [run('orig'), run('S-del-reloj')], plan: [], chat: [], profile: {} };
  const app = loadApp({
    onUpsert(payload) {
      updates.push({ phase, ids: (payload.data.runs || []).map(r => r.id) });
      if (phase === 'conflict') { phase = 'ok'; return Promise.resolve({ data: [], error: null }); }   // 0 filas: la versión cambió
      return Promise.resolve({ data: [{ user_id: 'u' }], error: null });
    },
    onMaybeSingle() { return Promise.resolve({ data: { data: serverData, updated_at: '2999-01-01T00:00:00.000Z' }, error: null }); },
  });
  app.setCurrentUserId('u');
  app.document.visibilityState = 'visible';
  app.state.onboarded = true;
  app.state.runs = [run('orig')];
  await app.persist();                       // primer guardado: fija la versión conocida y las carreras que tenía
  app.getState().runs.push(run('L-local'));  // una carrera grabada acá
  phase = 'conflict';
  await app.persist();
  await new Promise(r => setTimeout(r, 50)); // el segundo guardado (con lo unido) corre encolado
  const ids = updates.map(u => u.ids.slice().sort().join(','));
  assert.equal(updates.length >= 3, true, 'primer guardado + intento en conflicto + reintento con lo unido: ' + JSON.stringify(updates));
  assert.equal(ids[1], 'L-local,orig', 'el intento en conflicto llevaba solo lo local');
  assert.equal(ids[ids.length - 1], 'L-local,S-del-reloj,orig', 'el reintento lleva las dos: lo local y lo que había llegado del reloj');
});

test('persist: si el conflicto no se resuelve nunca, no entra en un bucle (tope de reintentos) y queda el respaldo local', async () => {
  let calls = 0;
  const serverData = { onboarded: true, runs: [run('orig')], plan: [], chat: [], profile: {} };
  const app = loadApp({
    onUpsert() { calls++; return Promise.resolve({ data: calls === 1 ? [{ user_id: 'u' }] : [], error: null }); },   // el primero entra, todos los demás "no cambian ninguna fila"
    onMaybeSingle() { return Promise.resolve({ data: { data: serverData, updated_at: '2999-01-01T00:00:00.000Z' }, error: null }); },
  });
  app.setCurrentUserId('u');
  app.document.visibilityState = 'visible';
  app.state.onboarded = true;
  app.state.runs = [run('orig')];
  await app.persist();
  await app.persist();
  await new Promise(r => setTimeout(r, 100));
  assert.ok(calls <= 8, 'tope de reintentos: ' + calls + ' llamadas');
  assert.ok(app.hasPendingBackup(), 'queda el respaldo local de lo que no se pudo guardar');
});

test('copia para abrir sin conexión: se guarda por cuenta, se lee y se borra con wipeLocalUserData; nunca devuelve basura', () => {
  const app = loadApp();
  const m = new Map();
  app.localStorage = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), get length() { return m.size; }, key: i => [...m.keys()][i] ?? null };
  app.setCurrentUserId('cuenta-1');
  app.saveOfflineCache({ onboarded: true, runs: [run('a')] }, '2026-12-05T10:00:00.000Z', true);
  const c = app.readOfflineCache('cuenta-1');
  assert.equal(c.v, '2026-12-05T10:00:00.000Z');
  assert.equal(c.data.runs[0].id, 'a');
  assert.equal(app.readOfflineCache('otra-cuenta'), null, 'solo la de su cuenta');
  app.wipeLocalUserData('cuenta-1');
  assert.equal(app.readOfflineCache('cuenta-1'), null, 'wipeLocalUserData la borra');
  assert.equal(app.looksOffline(new Error('TypeError: Failed to fetch')), true);
  assert.equal(app.looksOffline(new Error('permission denied for table app_state')), false);
});

test('el arranque sin conexión y el cierre de sesión están conectados en el código', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(src.includes('const cache = readOfflineCache(user.id);') && src.includes('enterOfflineFromCache(user, cache)'));
  assert.ok(src.includes("navigator.onLine === false && (() => { const u = readStoredAuthUser();"));
  assert.ok(src.includes('localStorage.removeItem(offlineCacheKey(currentUserId))'), 'logout borra la copia siempre');
  assert.ok(src.includes('saveOfflineCache(buildUploadState().data, contentVersion || loadedStateVersion, true)'));
  assert.ok(src.includes("pending.base !== undefined && Array.isArray(pending.baseRuns)"), 'un respaldo recuerda de qué versión viene');
});

test('abrir sin conexión: una carrera guardada sin señal sigue ahí y el respaldo no se pisa con la copia vieja', async () => {
  const app = loadApp({
    onUpsert() { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); },   // sigue sin señal
  });
  app.setCurrentUserId('u');
  app.document.visibilityState = 'visible';
  const base = { onboarded: true, lang: 'es', runs: [run('vieja')], plan: [], chat: [{ role: 'coach', text: 'hola', ts: 1 }], profile: {} };
  const version = '2026-12-01T00:00:00.000Z';
  // como queda el teléfono: la copia es de antes de la carrera y el respaldo pendiente ya la tiene
  app.localStorage.setItem('zancada_cache_u', JSON.stringify({ data: base, v: version, ts: Date.parse(version) }));
  app.localStorage.setItem('zancada_pending_u', JSON.stringify({ data: Object.assign({}, base, { runs: [run('vieja'), run('sin-senal')] }), ts: Date.parse(version) + 3600000, base: version, baseRuns: ['vieja'] }));
  await app.enterOfflineFromCache({ id: 'u' }, app.readOfflineCache('u'));
  assert.equal(app.getState().runs.map(r => r.id).join(','), 'vieja,sin-senal', 'la carrera se ve al abrir');
  await app.persist();
  const pending = JSON.parse(app.localStorage.getItem('zancada_pending_u'));
  assert.deepEqual(pending.data.runs.map(r => r.id), ['vieja', 'sin-senal'], 'un guardado que falla al abrir no la borra del respaldo');
});

test('sesión vencida sin señal: lo que se corre igual queda guardado en el teléfono', async () => {
  const app = loadApp({ onUpsert() { return Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }); } });
  app.document.visibilityState = 'visible';
  // sin setCurrentUserId: con la sesión vencida nadie lo puso antes de abrir la copia
  const base = { onboarded: true, lang: 'es', runs: [run('vieja')], plan: [], chat: [{ role: 'coach', text: 'hola', ts: 1 }], profile: {} };
  app.localStorage.setItem('zancada_cache_u', JSON.stringify({ data: base, v: '2026-12-01T00:00:00.000Z', ts: 1 }));
  await app.enterOfflineFromCache({ id: 'u' }, JSON.parse(app.localStorage.getItem('zancada_cache_u')));
  app.getState().runs.push(run('nueva'));
  await app.persist();
  const pending = JSON.parse(app.localStorage.getItem('zancada_pending_u') || 'null');
  assert.ok(pending, 'hay respaldo');
  assert.equal(pending.data.runs.map(r => r.id).join(','), 'vieja,nueva');
});

test('sin sesión vigente, que el servidor no devuelva la fila no borra los datos del teléfono', async () => {
  // así responde la base a un pedido sin sesión: no cambia ninguna fila y no ve ninguna
  const app = loadApp({ onUpsert() { return Promise.resolve({ data: [], error: null }); } });
  app.document.visibilityState = 'visible';
  const base = { onboarded: true, lang: 'es', runs: [run('vieja')], plan: [], chat: [{ role: 'coach', text: 'hola', ts: 1 }], profile: {} };
  app.localStorage.setItem('zancada_cache_u', JSON.stringify({ data: base, v: '2026-12-01T00:00:00.000Z', ts: 1 }));
  await app.enterOfflineFromCache({ id: 'u' }, JSON.parse(app.localStorage.getItem('zancada_cache_u')));
  await app.persist();
  await new Promise(r => setTimeout(r, 50));   // al abrir ya puede haber un guardado en marcha: este queda encolado
  assert.ok(app.localStorage.getItem('zancada_cache_u'), 'la copia sigue');
  assert.ok(app.localStorage.getItem('zancada_pending_u'), 'queda el respaldo para subir cuando haya sesión');
});
