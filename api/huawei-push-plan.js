// api/huawei-push-plan.js
//
// Manda a HUAWEI Health la PRÓXIMA sesión pendiente del plan como "curso de carrera" (la persona lo pasa al reloj desde HUAWEI Health).
// Lo llama la app (syncPlanToHuawei en app.js). Huawei no documenta cómo borrar ni editar un curso: por eso va de a una sesión y el servidor
// recuerda lo enviado (sent_notifications, tipo 'huawei_course') para no repetirlo aunque se usen dos teléfonos.

const crypto = require('crypto');
const { decToken } = require('./_lib/token-crypto');
const verifyUser = require('./_lib/verify-user');
const { applyCors, isPreflight } = require('./_lib/cors');
const { checkSyncCooldown } = require('./_lib/sync-cooldown');
const { withinDailyCap } = require('./_lib/daily-cap');
const { fetchWithTimeout } = require('./_lib/fetch-with-timeout');
const { cleanZones, cleanLabels, cleanDay } = require('./_lib/watch-plan-clean');
const { refreshHuaweiToken } = require('./_lib/huawei-activity-helpers');
const { buildHuaweiWorkout } = require('./_lib/huawei-workout-builder');
const { withSentry, reportError } = require('./_lib/sentry');

const WORKOUTS_URL = 'https://health-api.cloud.huawei.com/healthkit/v2/trainingplan/workouts';

async function sendWorkout(accessToken, workout) {
  const h = { 'Content-Type': 'application/json; charset=UTF-8', Authorization: `Bearer ${accessToken}` };
  if (process.env.HUAWEI_CLIENT_ID) h['x-client-id'] = process.env.HUAWEI_CLIENT_ID;
  const res = await fetchWithTimeout(WORKOUTS_URL, { method: 'POST', headers: h, body: JSON.stringify(workout) }, 8000);
  const text = await res.text().catch(() => '');
  let id = null;
  try { id = JSON.parse(text).workoutId || null; } catch (e) { /* respuesta sin JSON */ }
  return { ok: res.ok && !!id, status: res.status, detail: text.slice(0, 300) };
}

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const auth = await verifyUser(req);
  if (!auth.ok) { res.status(auth.status).json({ error: auth.error }); return; }
  const userId = auth.userId;

  const body = req.body || {};
  const day = cleanDay(Array.isArray(body.days) ? body.days[0] : null);
  if (!day) { res.status(200).json({ pushed: 0, pushedDates: [] }); return; }
  const zones = cleanZones(body.zones), labels = cleanLabels(body.labels);

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

  try {
    const connRes = await fetch(`${base}/rest/v1/huawei_connections?user_id=eq.${userId}&select=*`, { headers });
    const conns = await connRes.json();
    if (!Array.isArray(conns) || !conns.length) { res.status(200).json({ pushed: 0, reason: 'not_connected' }); return; }

    const workout = buildHuaweiWorkout(day, zones, labels);
    const period = `${day.date}|${crypto.createHash('sha256').update(JSON.stringify(workout)).digest('hex').slice(0, 16)}`;
    const seenRes = await fetch(`${base}/rest/v1/sent_notifications?user_id=eq.${userId}&kind=eq.huawei_course&period=eq.${encodeURIComponent(period)}&select=period&limit=1`, { headers });
    const seen = seenRes.ok ? await seenRes.json() : [];
    // force: la persona tocó "enviar de nuevo" (por ejemplo, porque borró el curso en HUAWEI Health)
    if (body.force !== true && Array.isArray(seen) && seen.length) { res.status(200).json({ pushed: 0, skipped: 1, pushedDates: [day.date] }); return; }

    if (!(await checkSyncCooldown(base, headers, userId, 'huawei-plan', 300000, { failClosed: true }))) { res.status(200).json({ pushed: 0, reason: 'cooldown' }); return; }
    if (!(await withinDailyCap(base, headers, 'huawei-plan', userId, 12, { failClosed: true }))) { res.status(200).json({ pushed: 0, reason: 'cooldown' }); return; }

    const conn = conns[0];
    let accessToken = decToken(conn.access_token);
    if (conn.expires_at < Math.floor(Date.now() / 1000) + 60) {
      const refreshed = await refreshHuaweiToken(base, headers, userId, decToken(conn.refresh_token));
      if (!refreshed) { res.status(200).json({ pushed: 0, reason: 'token_expired' }); return; }
      accessToken = refreshed.accessToken;
    }

    let out = await sendWorkout(accessToken, workout);
    // diagnóstico sin datos personales: el código y el mensaje de error de Huawei
    if (!out.ok) console.log('huawei-push-plan: rejected', out.status, out.detail);
    if (!out.ok && out.status !== 401 && out.status !== 403) {
      out = await sendWorkout(accessToken, buildHuaweiWorkout(day, zones, labels, { timeOnly: true }));
      console.log('huawei-push-plan: retry by time', out.status, out.ok ? '' : out.detail);
    }
    if (!out.ok) {
      // 401/403: la conexión no tiene el permiso de planes (se conectó antes de pedirlo) -> hay que volver a conectar
      res.status(200).json({ pushed: 0, failed: 1, pushedDates: [], reason: (out.status === 401 || out.status === 403) ? 'not_connected' : 'huawei_error' });
      return;
    }
    await fetch(`${base}/rest/v1/sent_notifications`, { method: 'POST', headers: { ...headers, Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ user_id: userId, kind: 'huawei_course', period }) }).catch(() => {});
    res.status(200).json({ pushed: 1, created: 1, pushedDates: [day.date] });
  } catch (err) {
    console.error('huawei-push-plan error', err);
    await reportError(err, { endpoint: 'huawei-push-plan' });
    res.status(500).json({ error: 'Internal error' });
  }
});
