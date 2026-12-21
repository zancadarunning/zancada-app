'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const CRONS = {
  'send-reminders': '*/30 * * * *', 'usage-alert': '0 13 * * *', 'coros-sync': '*/15 * * * *', 'wahoo-sync': '*/15 * * * *',
  'polar-sync': '*/15 * * * *', 'suunto-sync': '0 6 * * *', 'suunto-guides-cron': '20 * * * *', 'wahoo-plans-cron': '40 * * * *', 'coros-plans-cron': '50 * * * *'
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
      await sentry.withCron('t-' + code, '* * * * *', async (req, r) => { r.status(code).json({}); })({}, res);
      return calls.slice();
    };
    assert.deepEqual(await run(200), ['in_progress', 'ok']);
    assert.deepEqual(await run(502), ['in_progress', 'error']);
    assert.deepEqual(await run(401), ['in_progress']);
  } finally { sentry.Sentry.captureCheckIn = orig; }
});
