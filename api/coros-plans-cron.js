// api/coros-plans-cron.js
//
// Cron CADA HORA que sube a COROS los entrenamientos de la semana nueva "a las 2 am del lunes" (hora LOCAL de cada usuario), aunque nadie abra la app. Gemelo de wahoo-plans-cron.js:
// la app deja en app_state.data.watchPlan las sesiones ya armadas; acá solo se leen. No borra ni reescribe lo que sobra (eso lo hace la app al abrirse).
// La semana ya enviada se anota en sent_notifications (tipo 'coros_plans_week'): no hace falta ninguna columna nueva.

const { decToken } = require('./_lib/token-crypto');
const requireCronSecret = require('./_lib/require-cron-secret');
const { rotateForFairness } = require('./_lib/cron-rotation');
const { refreshCorosToken } = require('./_lib/coros-activity-helpers');
const { corosPlanMemory, sendCorosDays } = require('./_lib/coros-plan-sync');
const { localDateParts, addDaysIso, mondayOfIso } = require('./_lib/suunto-guides-sync');
const { cleanZones, cleanLabels, cleanDay } = require('./_lib/watch-plan-clean');
const { withCron, reportError } = require('./_lib/sentry');
const { isDuplicate, remember } = require('./_lib/plan-dedupe');

const FIRST_HOUR = 2;

async function processConnection(base, headers, conn, nowMs) {
  const stateRes = await fetch(`${base}/rest/v1/app_state?user_id=eq.${conn.user_id}&select=plan:data->watchPlan,tz:data->profile->>tz,auto:data->>watchAutoPush`, { headers });
  const rows = await stateRes.json();
  const row = Array.isArray(rows) && rows[0];
  if (!row || !row.plan || row.auto === 'false') return 'skip';

  const { date: localDate, hour } = localDateParts(row.tz || 'UTC', nowMs);
  if (hour < FIRST_HOUR) return 'early';
  const weekStart = mondayOfIso(localDate);
  if (await isDuplicate(base, headers, conn.user_id, 'coros_plans_week', weekStart, 8 * 24 * 3600 * 1000)) return 'done';
  // un intento que falló hace menos de 24 h para esta misma semana: no se repite cada hora
  if (await isDuplicate(base, headers, conn.user_id, 'coros_plans_fail', weekStart, 24 * 3600 * 1000)) return 'backoff';

  const weekEnd = addDaysIso(weekStart, 6);
  const days = (Array.isArray(row.plan.days) ? row.plan.days : [])
    .map(cleanDay).filter(d => d && d.date >= weekStart && d.date <= weekEnd && d.date >= localDate)
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7);
  if (!days.length) return 'skip';

  let accessToken = decToken(conn.access_token);
  if (conn.expires_at < Math.floor(nowMs / 1000)) {
    const refreshed = await refreshCorosToken(base, headers, conn.user_id, decToken(conn.refresh_token));
    if (!refreshed) return 'token';
    accessToken = refreshed.accessToken;
  }

  const memory = await corosPlanMemory(base, headers, conn.user_id, localDate);
  const out = await sendCorosDays(accessToken, { days, zones: cleanZones(row.plan.zones), labels: cleanLabels(row.plan.labels), memory });
  if (out.failed) { await remember(base, headers, conn.user_id, 'coros_plans_fail', weekStart); return 'error'; }
  await remember(base, headers, conn.user_id, 'coros_plans_week', weekStart);
  return 'synced';
}

module.exports = withCron('coros-plans-cron', '50 * * * *', async (req, res) => {
  if (!(await requireCronSecret(req))) return res.status(401).json({ error: 'Unauthorized' });
  if (process.env.COROS_PLAN_PUSH === '0') return res.status(200).json({ total: 0, reason: 'not_enabled' });

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

  try {
    const connsRes = await fetch(`${base}/rest/v1/coros_connections?select=*`, { headers });
    const conns = await connsRes.json();
    const list = rotateForFairness(Array.isArray(conns) ? conns : [], 3600 * 1000);

    const CRON_TIME_BUDGET_MS = 8000;
    const start = Date.now();
    const tally = { synced: 0, done: 0, early: 0, skip: 0, backoff: 0, token: 0, error: 0, budget: 0 };
    for (const conn of list) {
      if (Date.now() - start > CRON_TIME_BUDGET_MS) { tally.budget++; continue; }
      try {
        const r = await processConnection(base, headers, conn, Date.now());
        tally[r] = (tally[r] || 0) + 1;
      } catch (e) {
        tally.error++;
        console.error('coros-plans-cron: error for user', conn.user_id, e && e.message);
      }
    }
    res.status(200).json(Object.assign({ total: list.length }, tally));
  } catch (err) {
    console.error('coros-plans-cron error', err);
    await reportError(err, { endpoint: 'coros-plans-cron' });
    res.status(500).json({ error: 'Internal error' });
  }
});
