// El cron de COROS sube la semana nueva aunque nadie abra la app.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.env.SUPABASE_URL = 'https://x.supabase.co';
process.env.SUPABASE_SERVICE_KEY = 'service-key';
process.env.CRON_SECRET = 'cron-secret';
delete process.env.COROS_PLAN_PUSH;
const coros = require('../api/_lib/coros-activity-helpers');
const sent = [];
coros.callCorosMcpTool = async (token, tool, args) => { sent.push({ tool, date: args.date }); return 'ok\nidInPlan: 4' + sent.length; };
const tokens = require('../api/_lib/token-crypto');
tokens.decToken = v => v;
const cron = require('../api/coros-plans-cron');

const mkRes = () => ({ code: 200, body: null, headersSent: false, status(c) { this.code = c; return this; }, json(o) { this.body = o; this.headersSent = true; return this; } });
const rows = [];   // sent_notifications
function fakeFetch(url, opts = {}) {
  const u = decodeURIComponent(String(url));
  const reply = body => Promise.resolve({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });
  if (u.includes('/coros_connections')) return reply([{ user_id: 'u1', access_token: 't', refresh_token: 'r', expires_at: 4102444800 }]);
  if (u.includes('/app_state')) {
    const date = new Date(Date.now() + 14 * 3600 * 1000).toISOString().slice(0, 10);   // Kiritimati, UTC+14
    return reply([{ tz: 'Pacific/Kiritimati', auto: null, plan: { zones: {}, labels: {}, days: [{ date, name: 'Rodaje', typeKey: 'easy', zone: 2, distKm: 8, durMin: 50 }] } }]);
  }
  if (u.includes('/sent_notifications')) {
    if (opts.method === 'POST') { const b = JSON.parse(opts.body); rows.push(Object.assign({ sent_at: new Date().toISOString() }, Array.isArray(b) ? b[0] : b)); return reply([{}]); }
    if (opts.method === 'DELETE') return reply([]);
    const kind = (u.match(/kind=eq\.([a-z_]+)/) || [])[1], period = (u.match(/period=eq\.([^&]+)/) || [])[1];
    return reply(rows.filter(r => r.kind === kind && r.period === period));
  }
  return reply([]);
}

test('sube la sesión de la semana una sola vez', async () => {
  const realFetch = global.fetch, realNow = Date.now;
  global.fetch = fakeFetch;
  const d = new Date(); d.setUTCHours(0, 0, 0, 0);
  Date.now = () => d.getTime();   // 00:00 UTC = 14:00 en Kiritimati, ya pasaron las 2 am
  try {
    const req = { method: 'GET', headers: { authorization: 'Bearer cron-secret' } };
    const first = mkRes(); await cron(req, first);
    assert.equal(first.body.synced, 1, JSON.stringify(first.body));
    assert.equal(sent.length, 1);
    const second = mkRes(); await cron(req, second);
    assert.equal(second.body.done, 1, JSON.stringify(second.body));
    assert.equal(sent.length, 1);
  } finally { global.fetch = realFetch; Date.now = realNow; }
});

test('la app guarda la copia del plan que lee el cron', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const body = app.slice(app.indexOf('async function syncPlanToCoros('), app.indexOf('async function connectCoros('));
  assert.match(body, /storeWatchPlanCopy\(buildWatchPlanDays\(\), zones, labels\)/);
});
