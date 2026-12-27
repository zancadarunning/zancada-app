// api/_lib/cron-health.js
//
// Vigilancia propia de las tareas automáticas: el plan gratis de Sentry deja vigilar una sola (send-reminders). Cada tarea anota acá cuándo terminó bien
// (tabla cron_runs, sql/cron_runs.sql) y send-reminders revisa cada 30 minutos que ninguna esté atrasada: se detuvo, se cortó por tiempo o falla siempre.

const { fetchWithTimeout } = require('./fetch-with-timeout');

// Minutos sin una corrida buena a partir de los cuales se avisa (unas 4 corridas en las frecuentes, 3 h en las de cada hora, 26 h en las diarias).
const MAX_AGE_MIN = {
  'send-reminders': 90, 'usage-alert': 1560, 'coros-sync': 60, 'wahoo-sync': 60, 'polar-sync': 60, 'suunto-sync': 1560,
  'suunto-guides-cron': 180, 'wahoo-plans-cron': 180, 'coros-plans-cron': 180, 'huawei-plans-cron': 180, 'watch-cleanup-cron': 1560
};
const REPEAT_MS = 24 * 3600 * 1000;

function db() {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  return base && key ? { base, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } } : null;
}

async function upsert(c, row) {
  const r = await fetchWithTimeout(`${c.base}/rest/v1/cron_runs`, { method: 'POST', headers: Object.assign({}, c.headers, { Prefer: 'resolution=merge-duplicates' }), body: JSON.stringify(row) }, 3000);
  if (!r.ok) throw new Error('cron_runs HTTP ' + r.status);
}

// Nunca hace fallar la tarea: si no se puede anotar, a la larga salta el aviso de atraso.
async function recordRun(name) {
  const c = db();
  if (!c) return;
  try { await upsert(c, { name, last_ok_at: new Date().toISOString() }); } catch (e) { console.error('cron-health: no se pudo anotar', name, e && e.message); }
}

// Pura. Tareas atrasadas que todavía no se avisaron (un aviso por corte, repetido como mucho una vez por día).
function findStale(rows, nowMs) {
  const byName = new Map((rows || []).map(r => [r.name, r]));
  const out = [];
  for (const [name, maxMin] of Object.entries(MAX_AGE_MIN)) {
    const row = byName.get(name);
    const last = row ? Date.parse(row.last_ok_at) : NaN;
    if (Number.isFinite(last) && nowMs - last <= maxMin * 60000) continue;
    const alerted = row && row.alerted_at ? Date.parse(row.alerted_at) : NaN;
    if (Number.isFinite(alerted) && nowMs - alerted < REPEAT_MS && !(last > alerted)) continue;
    out.push({ name, lastOk: Number.isFinite(last) ? row.last_ok_at : null });
  }
  return out;
}

async function checkStale(onStale, onError) {
  const c = db();
  if (!c) return;
  try {
    const r = await fetchWithTimeout(`${c.base}/rest/v1/cron_runs?select=name,last_ok_at,alerted_at`, { headers: c.headers }, 3000);
    if (!r.ok) throw new Error('cron_runs HTTP ' + r.status);
    const nowMs = Date.now();
    for (const s of findStale(await r.json(), nowMs)) {
      onStale(s.name, s.lastOk);
      await upsert(c, { name: s.name, last_ok_at: s.lastOk || new Date(0).toISOString(), alerted_at: new Date(nowMs).toISOString() });
    }
  } catch (e) {
    console.error('cron-health: no se pudo revisar', e && e.message);
    await onError(e, { endpoint: 'cron-health' });
  }
}

module.exports = { recordRun, checkStale, findStale, MAX_AGE_MIN };
