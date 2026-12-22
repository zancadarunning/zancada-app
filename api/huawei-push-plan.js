// api/huawei-push-plan.js
//
// Deja al día en HUAWEI Health las sesiones de la semana del plan (la persona elige el curso y lo pasa al reloj). Lo llama la app cada vez que cambia el plan
// (syncPlanToHuawei en app.js). Cómo se crea, actualiza y reutiliza cada curso: api/_lib/huawei-plan-sync.js.

const { decToken } = require('./_lib/token-crypto');
const verifyUser = require('./_lib/verify-user');
const { applyCors, isPreflight } = require('./_lib/cors');
const { checkSyncCooldown } = require('./_lib/sync-cooldown');
const { withinDailyCap } = require('./_lib/daily-cap');
const { DATE_RE, cleanZones, cleanLabels, cleanDay } = require('./_lib/watch-plan-clean');
const { refreshHuaweiToken } = require('./_lib/huawei-activity-helpers');
const { syncHuaweiPlan } = require('./_lib/huawei-plan-sync');
const { withSentry, reportError } = require('./_lib/sentry');

const MAX_DAYS = 7;

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const auth = await verifyUser(req);
  if (!auth.ok) { res.status(auth.status).json({ error: auth.error }); return; }
  const userId = auth.userId;

  const body = req.body || {};
  const days = (Array.isArray(body.days) ? body.days : []).slice(0, MAX_DAYS).map(cleanDay).filter(Boolean).sort((x, y) => x.date.localeCompare(y.date));
  // las versiones viejas de la app no mandan keepDates ni today: en ese caso solo se crea o actualiza, sin marcar nada como sobrante
  const keepDates = new Set((Array.isArray(body.keepDates) ? body.keepDates : []).filter(d => DATE_RE.test(String(d))).slice(0, 14));
  const today = DATE_RE.test(String(body.today || '')) ? body.today : new Date().toISOString().slice(0, 10);
  const moved = String((body.moved && body.moved.name) || '').slice(0, 60);
  const zones = cleanZones(body.zones), labels = cleanLabels(body.labels);
  const todayFree = body.todayFree === true;
  if (!days.length && !keepDates.size && !todayFree) { res.status(200).json({ pushed: 0, pushedDates: [] }); return; }

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

  try {
    const connRes = await fetch(`${base}/rest/v1/huawei_connections?user_id=eq.${userId}&select=*`, { headers });
    const conns = await connRes.json();
    if (!Array.isArray(conns) || !conns.length) { res.status(200).json({ pushed: 0, reason: 'not_connected' }); return; }

    if (!(await checkSyncCooldown(base, headers, userId, 'huawei-plan', 300000, { failClosed: true }))) { res.status(200).json({ pushed: 0, reason: 'cooldown' }); return; }
    if (!(await withinDailyCap(base, headers, 'huawei-plan', userId, 24, { failClosed: true }))) { res.status(200).json({ pushed: 0, reason: 'cooldown' }); return; }

    const conn = conns[0];
    let accessToken = decToken(conn.access_token);
    if (conn.expires_at < Math.floor(Date.now() / 1000) + 60) {
      const refreshed = await refreshHuaweiToken(base, headers, userId, decToken(conn.refresh_token));
      if (!refreshed) { res.status(200).json({ pushed: 0, reason: 'token_expired' }); return; }
      accessToken = refreshed.accessToken;
    }

    const out = await syncHuaweiPlan({ base, headers, userId, accessToken, days, zones, labels, keepDates, today, moved, force: body.force === true, todayFree });
    res.status(200).json({
      pushed: out.created + out.updated, created: out.created, updated: out.updated, skipped: out.skipped, failed: out.failed, marked: out.marked, pushedDates: out.pushedDates,
      // 401/403: la conexión no tiene el permiso de planes (se conectó antes de pedirlo) -> hay que volver a conectar
      reason: out.authError ? 'not_connected' : (out.failed && !(out.created + out.updated + out.skipped)) ? 'huawei_error' : undefined
    });
  } catch (err) {
    console.error('huawei-push-plan error', err);
    await reportError(err, { endpoint: 'huawei-push-plan' });
    res.status(500).json({ error: 'Internal error' });
  }
});
