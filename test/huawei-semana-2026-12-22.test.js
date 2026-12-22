// Huawei como COROS: semana completa, actualizar en el lugar y reutilizar (Huawei no deja borrar). Huawei y Supabase simulados.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.env.SUPABASE_URL = 'https://x.supabase.co';
process.env.SUPABASE_SERVICE_KEY = 'service-key';
const { syncHuaweiPlan } = require('../api/_lib/huawei-plan-sync');

const ZONES = { 1: { min: 100, max: 120 }, 2: { min: 121, max: 140 } };
const day = (date, extra) => Object.assign({ date, name: 'Rodaje', typeKey: 'easy', zone: 2, distKm: 5, durMin: 30, desc: 'Suave', interval: null, repSec: 0, restSec: 0 }, extra || {});
const TODAY = '2026-12-22';

// slots: filas 'fecha|idDeHuawei|huella' ya guardadas
function world(slots, huawei) {
  const calls = [];
  let rows = slots.slice(), nextId = 1000;
  global.fetch = async (url, opts) => {
    const u = String(url), method = (opts && opts.method) || 'GET';
    const reply = (data, status = 200) => ({ ok: status < 400, status, headers: { get: () => null }, json: async () => data, text: async () => JSON.stringify(data) });
    if (u.includes('/rest/v1/sent_notifications')) {
      if (method === 'GET') return reply(rows.map(period => ({ period })));
      if (method === 'DELETE') { const id = decodeURIComponent(u).split('period=like.*|')[1].split('|')[0]; rows = rows.filter(p => p.split('|')[1] !== id); return reply([]); }
      rows.push(JSON.parse(opts.body).period); return reply([]);
    }
    const call = { method, id: (u.split('/workouts/')[1] || ''), body: JSON.parse(opts.body) };
    calls.push(call);
    const custom = huawei && huawei(call);
    if (custom) return reply(custom.data || {}, custom.status);
    return reply({ workoutId: call.id || String(nextId++) });
  };
  return { calls, rows: () => rows };
}
const run = (days, extra) => syncHuaweiPlan(Object.assign({ base: 'https://x.supabase.co', headers: {}, userId: 'u1', accessToken: 'at', days, zones: ZONES, labels: {}, keepDates: new Set(days.map(d => d.date)), today: TODAY, moved: 'Zancada - Sesión movida' }, extra || {}));

test('crea un entrenamiento por cada sesión de la semana y recuerda cuál es cuál', async () => {
  const w = world([]);
  const r = await run([day('2026-12-22'), day('2026-12-24')]);
  assert.equal(r.created, 2);
  assert.deepEqual(r.pushedDates, ['2026-12-22', '2026-12-24']);
  assert.deepEqual(w.calls.map(c => c.method), ['POST', 'POST']);
  assert.equal(w.rows().length, 2);
});

test('sin cambios no vuelve a llamar; un cambio actualiza el mismo entrenamiento', async () => {
  const w = world([]);
  await run([day('2026-12-24')]);
  w.calls.length = 0;
  let r = await run([day('2026-12-24')]);
  assert.equal(r.skipped, 1);
  assert.equal(w.calls.length, 0);
  r = await run([day('2026-12-24', { distKm: 7 })]);
  assert.equal(r.updated, 1);
  assert.deepEqual([w.calls[0].method, w.calls[0].id, w.calls[0].body.workoutId], ['PUT', '1000', '1000']);
  assert.equal(w.rows().length, 1);
});

test('una sesión movida de día reutiliza el mismo entrenamiento (no queda duplicado)', async () => {
  const w = world(['2026-12-24|77|abc']);
  const r = await run([day('2026-12-26')]);
  assert.equal(r.updated, 1);
  assert.equal(w.calls.length, 1);
  assert.deepEqual([w.calls[0].method, w.calls[0].id], ['PUT', '77']);
  assert.match(w.rows()[0], /^2026-12-26\|77\|/);
});

test('las de días pasados se reutilizan: la biblioteca no crece semana a semana', async () => {
  const w = world(['2026-12-15|1|a', '2026-12-17|2|b']);
  await run([day('2026-12-24'), day('2026-12-26')]);
  assert.deepEqual(w.calls.map(c => c.method), ['PUT', 'PUT']);
  assert.equal(w.rows().length, 2);
});

test('una sesión quitada del plan se reescribe una sola vez como movida', async () => {
  const w = world(['2026-12-26|9|abc']);
  const keep = new Set(['2026-12-24']);
  let r = await run([], { keepDates: keep });
  assert.equal(r.marked, 1);
  assert.equal(w.calls[0].body.name, 'Zancada - Sesión movida');
  assert.deepEqual(w.rows(), ['2026-12-26|9|x']);
  w.calls.length = 0;
  r = await run([], { keepDates: keep });
  assert.equal(w.calls.length, 0);
});

test('la sesión de hoy que ya no está (hecha o salteada) no se toca, y sin keepDates no se marca nada', async () => {
  let w = world([`${TODAY}|5|a`]);
  await run([], { keepDates: new Set(['2026-12-24']) });
  assert.equal(w.calls.length, 0);
  w = world(['2026-12-26|9|abc']);
  await run([], { keepDates: new Set() });
  assert.equal(w.calls.length, 0);
});

test('la sesión de hoy movida a mañana reutiliza su entrenamiento (no queda la de hoy repetida)', async () => {
  const w = world([`${TODAY}|5|a`]);
  const r = await run([day('2026-12-23')], { todayFree: true });
  assert.deepEqual([r.updated, r.created], [1, 0]);
  assert.match(w.rows()[0], /^2026-12-23\|5\|/);
  assert.equal(w.rows().length, 1);
});

test('la sesión de hoy cancelada se marca como movida, aunque no quede ninguna otra en la semana', async () => {
  const w = world([`${TODAY}|5|a`]);
  const r = await run([], { keepDates: new Set(), todayFree: true });
  assert.equal(r.marked, 1);
  assert.deepEqual(w.rows(), [`${TODAY}|5|x`]);
});

test('si la persona borró el entrenamiento en HUAWEI Health, se crea de nuevo', async () => {
  const w = world(['2026-12-24|55|abc'], c => c.method === 'PUT' ? { status: 404 } : null);
  const r = await run([day('2026-12-24')]);
  assert.equal(r.created, 1);
  assert.deepEqual(w.calls.map(c => c.method), ['PUT', 'POST']);
  assert.match(w.rows()[0], /^2026-12-24\|1000\|/);
  assert.equal(w.rows().length, 1);
});

test('sin permiso corta enseguida; un error del servidor de Huawei no olvida ni duplica', async () => {
  let w = world([], () => ({ status: 403 }));
  let r = await run([day('2026-12-24'), day('2026-12-26')]);
  assert.equal(r.authError, true);
  assert.equal(w.calls.length, 1);
  w = world(['2026-12-24|55|abc'], () => ({ status: 503 }));
  r = await run([day('2026-12-24')]);
  assert.equal(r.failed, 1);
  assert.equal(w.calls.length, 1);
  assert.deepEqual(w.rows(), ['2026-12-24|55|abc']);
});

test('si fallan la actualización y la creación por el contenido, no se pierde el que ya estaba', async () => {
  const w = world(['2026-12-24|55|abc'], () => ({ status: 400 }));
  const r = await run([day('2026-12-24')]);
  assert.equal(r.failed, 1);
  assert.deepEqual(w.rows(), ['2026-12-24|55|abc']);
});

test('force reescribe aunque no haya cambios (botón Volver a enviar y reconexión)', async () => {
  const w = world([]);
  await run([day('2026-12-24')]);
  w.calls.length = 0;
  const r = await run([day('2026-12-24')], { force: true });
  assert.equal(r.updated, 1);
  assert.equal(w.calls.length, 1);
});

test('la app manda la semana y hay un envío automático de la semana nueva', () => {
  const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  const app = read('app.js');
  const fn = app.slice(app.indexOf('async function syncPlanToHuawei'), app.indexOf('const EXPIRABLE_LINKS'));
  for (const s of ['watchWindow()', 'keepDates:keep', 'storeWatchPlanCopy', 'coros_moved_name', 'todayFree', 'scheduleHuaweiSync(6*60*1000']) assert.ok(fn.includes(s), s);
  assert.ok(JSON.parse(read('vercel.json')).crons.some(c => c.path === '/api/huawei-plans-cron'));
  assert.ok(read('api/huawei-plans-cron.js').includes('requireCronSecret'));
});
