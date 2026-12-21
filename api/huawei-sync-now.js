// api/huawei-sync-now.js
//
// Mismo rol que wahoo-sync-now.js: traer las carreras nuevas "a pedido" (lo llama syncTodayNow() en app.js).
// El access_token de Huawei dura 1 hora: se renueva con el refresh_token si venció (ver refreshHuaweiToken()).

const { decToken } = require('./_lib/token-crypto');
const verifyUser = require('./_lib/verify-user');
const { recordToRun, isImportableRecord, fetchRunRecords, mergeHuaweiRuns, refreshHuaweiToken } = require('./_lib/huawei-activity-helpers');
const { applyCors, isPreflight } = require('./_lib/cors');
const { checkSyncCooldown } = require('./_lib/sync-cooldown');

const { withSentry, reportError } = require('./_lib/sentry');
const { safeConvert } = require('./_lib/safe-convert');
const { knownRunIds } = require('./_lib/known-run-ids');

const SYNC_COOLDOWN_MS = 20000;
const WINDOW_MS = 30 * 24 * 3600 * 1000;   // 30 días, igual que al conectar: si el permiso en HUAWEI Health se activa después, no se pierde nada

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  const auth = await verifyUser(req);
  if (!auth.ok) return res.status(auth.status).json({ error: auth.error });
  const userId = auth.userId;

  const base = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' };

  const allowed = await checkSyncCooldown(base, headers, userId, 'huawei', SYNC_COOLDOWN_MS);
  if (!allowed) return res.status(200).json({ synced: false, reason: 'cooldown' });

  try {
    const connRes = await fetch(`${base}/rest/v1/huawei_connections?user_id=eq.${userId}&select=*`, { headers });
    const conns = await connRes.json();
    if (!conns || !conns.length) {
      return res.status(200).json({ synced: false, reason: 'not_connected' });
    }
    const conn = conns[0];
    let accessToken = decToken(conn.access_token);

    if (conn.expires_at < Math.floor(Date.now() / 1000) + 60) {
      const refreshed = await refreshHuaweiToken(base, headers, userId, decToken(conn.refresh_token));
      if (!refreshed) {
        return res.status(200).json({ synced: false, reason: 'token_expired' });
      }
      accessToken = refreshed.accessToken;
    }

    const found = await fetchRunRecords(accessToken, Date.now() - WINDOW_MS, Date.now());
    if (!found.ok) {
      console.error('huawei-sync-now: records fetch failed', found.status);
      return res.status(200).json({ synced: false, reason: found.status === 401 ? 'token_expired' : 'no_new_activity' });
    }
    // Diagnóstico sin datos personales: permiso en HUAWEI Health (1 sí, 2 no, 3 no es usuario), cuántos registros llegaron y de qué tipo de actividad.
    console.log('huawei-sync-now: privacy', found.privacy, 'records', found.records.length, 'types', [...new Set(found.records.map(r => Number(r && r.activityType)))].join(','), 'importable', found.records.filter(isImportableRecord).length);
    // Qué datos manda Huawei en el resumen (solo NOMBRES de campos, ningún valor), para saber cuáles más se pueden mostrar.
    const fields = new Set();
    for (const r of found.records) {
      Object.keys(r || {}).forEach(k => fields.add(k));
      const sum = (r && r.activitySummary) || {};
      Object.keys(sum).forEach(k => fields.add('summary.' + k));
      (Array.isArray(sum.dataSummary) ? sum.dataSummary : []).forEach(d => ((d && d.value) || []).forEach(v => fields.add(String(d.dataTypeName) + ':' + String(v && v.fieldName))));
    }
    if (fields.size) console.log('huawei-sync-now: fields', [...fields].join(' ').slice(0, 3000));
    if (found.privacy === 2) return res.status(200).json({ synced: false, reason: 'not_authorized_in_health_app' });   // la persona no aceptó el permiso en la app Huawei Health
    const runRecords = (found.records || []).filter(isImportableRecord);
    if (!runRecords.length) {
      return res.status(200).json({ synced: false, reason: 'no_new_activity' });
    }

    const stateRes = await fetch(`${base}/rest/v1/app_state?user_id=eq.${userId}&select=data`, { headers });
    const stateRows = await stateRes.json();
    if (!stateRows || !stateRows.length) {
      return res.status(200).json({ synced: false });
    }
    const knownIds = knownRunIds(stateRows[0].data, 'huaweiId', 'huawei');
    const newRuns = [];
    for (const r of runRecords.filter(r => !knownIds.has(String(r.id)))) {
      const run = await safeConvert(() => recordToRun(r), 'huawei'); if (run) newRuns.push(run);
    }
    if (newRuns.length) {
      await mergeHuaweiRuns(base, headers, userId, newRuns, 'skip');
    }
    // Carreras guardadas antes de que se leyeran parciales, cadencia y desnivel: se completan (conservan la zapatilla).
    // Solo las que SIGUEN en el historial: una borrada no se toca, para que no vuelva.
    const bare = new Set((stateRows[0].data.runs || []).filter(x => x && x.source === 'huawei' && x.avgCadence == null && !(x.splits && x.splits.length)).map(x => String(x.huaweiId)));
    const fuller = [];
    for (const r of runRecords.filter(r => bare.has(String(r.id)))) {
      const run = await safeConvert(() => recordToRun(r), 'huawei');
      if (run && (run.avgCadence != null || run.splits.length)) fuller.push(run);
    }
    if (fuller.length) await mergeHuaweiRuns(base, headers, userId, fuller, 'upsert');

    res.status(200).json({ synced: newRuns.length > 0 || fuller.length > 0 });
  } catch (err) {
    console.error('huawei-sync-now error', err);
    await reportError(err, { endpoint: 'huawei-sync-now' });
    res.status(500).json({ error: 'Internal error' });
  }
});
