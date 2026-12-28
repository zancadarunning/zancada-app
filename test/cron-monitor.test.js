'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const CRONS = {
  'send-reminders': '*/30 * * * *', 'usage-alert': '0 13 * * *', 'coros-sync': '*/15 * * * *', 'wahoo-sync': '*/15 * * * *',
  'polar-sync': '*/15 * * * *', 'suunto-sync': '0 6 * * *', 'suunto-guides-cron': '20 * * * *', 'wahoo-plans-cron': '40 * * * *', 'coros-plans-cron': '50 * * * *',
  'huawei-plans-cron': '55 * * * *', 'watch-cleanup-cron': '30 5 * * *'
};

test('cada cron de vercel.json (salvo Strava, apagado) está envuelto en withCron con su mismo horario', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
  for (const [name, schedule] of Object.entries(CRONS)) {
    const entry = vercel.crons.find(c => c.path === '/api/' + name);
    assert.ok(entry, name + ' está en vercel.json');
    assert.equal(entry.schedule, schedule, name + ': el horario del monitor coincide con vercel.json');
    const src = fs.readFileSync(path.join(__dirname, '..', 'api', name + '.js'), 'utf8');
    assert.ok(src.includes(`withCron('${name}', '${schedule}'`), name + ' usa withCron');
  }
});

test('withCron no avisa corridas rechazadas (401) y marca error en 5xx', async () => {
  const sentry = require('../api/_lib/sentry');
  const calls = [];
  const orig = sentry.Sentry.captureCheckIn;
  sentry.Sentry.captureCheckIn = (c) => { calls.push(c.status); return 'id'; };
  try {
    const run = async (code) => {
      calls.length = 0;
      const res = { statusCode: code, headersSent: false, status(c) { this.statusCode = c; return this; }, json() { return this; } };
      await sentry.withCron('send-reminders', '* * * * *', async (req, r) => { r.status(code).json({}); })({}, res);
      return calls.slice();
    };
    assert.deepEqual(await run(200), ['in_progress', 'ok']);
    assert.deepEqual(await run(502), ['in_progress', 'error']);
    assert.deepEqual(await run(401), ['in_progress']);
  } finally { sentry.Sentry.captureCheckIn = orig; }
});

const { findStale, MAX_AGE_MIN } = require('../api/_lib/cron-health');

test('todas las tareas de vercel.json tienen plazo y fila inicial en cron_runs', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
  const sql = fs.readFileSync(path.join(__dirname, '..', 'sql', 'cron_runs.sql'), 'utf8');
  const names = vercel.crons.map(c => c.path.replace('/api/', '')).sort();
  assert.deepEqual(Object.keys(MAX_AGE_MIN).sort(), names);
  assert.deepEqual(Object.keys(CRONS).sort(), names);
  for (const n of names) assert.ok(sql.includes(`'${n}'`), n + ' falta en sql/cron_runs.sql');
});

test('avisa las atrasadas una vez por corte (y de nuevo al día siguiente), no las que están al día', () => {
  const now = Date.parse('2027-01-10T12:00:00Z');
  const at = min => new Date(now - min * 60000).toISOString();
  const rows = () => Object.keys(MAX_AGE_MIN).map(name => ({ name, last_ok_at: at(5), alerted_at: null }));
  assert.deepEqual(findStale(rows(), now), []);
  const set = extra => rows().map(r => r.name === 'coros-sync' ? Object.assign(r, extra) : r);
  assert.deepEqual(findStale(set({ last_ok_at: at(61) }), now).map(s => s.name), ['coros-sync']);
  assert.deepEqual(findStale(set({ last_ok_at: at(200), alerted_at: at(60) }), now), [], 'ya avisado hoy');
  assert.equal(findStale(set({ last_ok_at: at(3000), alerted_at: at(1500) }), now).length, 1, 'sigue caída al otro día');
  assert.equal(findStale(set({ last_ok_at: at(70), alerted_at: at(300) }), now).length, 1, 'un corte nuevo se avisa aunque haya habido otro hace poco');
  assert.equal(findStale(rows().filter(r => r.name !== 'usage-alert'), now)[0].lastOk, null, 'sin fila cuenta como atrasada');
});

test('solo anota las corridas buenas y solo send-reminders usa el monitor de Sentry y revisa las demás', async () => {
  const sentry = require('../api/_lib/sentry');
  const calls = [], checkins = [];
  const env = { SUPABASE_URL: process.env.SUPABASE_URL, SUPABASE_SERVICE_KEY: process.env.SUPABASE_SERVICE_KEY };
  const origFetch = global.fetch, orig = sentry.Sentry.captureCheckIn;
  process.env.SUPABASE_URL = 'https://db.test'; process.env.SUPABASE_SERVICE_KEY = 'k';
  global.fetch = async (url, o) => { calls.push((o && o.method) || 'GET'); return { ok: true, status: 200, json: async () => Object.keys(MAX_AGE_MIN).map(name => ({ name, last_ok_at: new Date().toISOString() })) }; };
  sentry.Sentry.captureCheckIn = c => { checkins.push(c.status); return 'id'; };
  try {
    const run = async (slug, code) => {
      calls.length = 0; checkins.length = 0;
      const res = { statusCode: 200, headersSent: false, status(c) { this.statusCode = c; return this; }, json() { return this; } };
      await sentry.withCron(slug, '* * * * *', async (req, r) => { r.status(code).json({}); })({}, res);
      return [calls.slice(), checkins.length];
    };
    assert.deepEqual(await run('coros-sync', 200), [['POST'], 0]);
    assert.deepEqual(await run('coros-sync', 500), [[], 0]);
    assert.deepEqual(await run('coros-sync', 401), [[], 0]);
    assert.deepEqual(await run('send-reminders', 200), [['POST', 'GET'], 2]);
    assert.deepEqual(await run('send-reminders', 500), [['GET'], 2]);
  } finally {
    global.fetch = origFetch; sentry.Sentry.captureCheckIn = orig;
    for (const [k, v] of Object.entries(env)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});

test('la respuesta sale recién después de anotar y revisar (Vercel puede pausar la función al responder)', async () => {
  const sentry = require('../api/_lib/sentry');
  const orden = [];
  const env = { SUPABASE_URL: process.env.SUPABASE_URL, SUPABASE_SERVICE_KEY: process.env.SUPABASE_SERVICE_KEY };
  const origFetch = global.fetch;
  process.env.SUPABASE_URL = 'https://db.test'; process.env.SUPABASE_SERVICE_KEY = 'k';
  global.fetch = async (url, o) => { await new Promise(r => setImmediate(r)); orden.push((o && o.method) || 'GET'); return { ok: true, status: 200, json: async () => [] }; };
  try {
    for (const code of [200, 500, 401]) {
      orden.length = 0;
      const res = { statusCode: 200, headersSent: false, status(c) { this.statusCode = c; return this; }, json(b) { this.end(JSON.stringify(b)); return this; }, end(body) { orden.push('respuesta ' + body); } };
      await sentry.withCron('send-reminders', '* * * * *', async (req, r) => { r.status(code).json({ code }); })({}, res);
      assert.equal(orden.at(-1), `respuesta {"code":${code}}`, String(code));
      assert.equal(orden.filter(x => x.startsWith('respuesta')).length, 1);
      if (code === 200) assert.deepEqual(orden.slice(0, 2), ['POST', 'GET']);
    }
  } finally {
    global.fetch = origFetch;
    for (const [k, v] of Object.entries(env)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});
