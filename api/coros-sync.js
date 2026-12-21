// api/coros-sync.js
//
// Mismo rol que sync-strava.js pero para COROS: lo dispara el cron de Vercel (no un
// usuario) y recorre TODAS las cuentas conectadas, no solo la de quien esté con la app
// abierta. Hasta ahora COROS solo se sincronizaba con el botón "Sincronizar" manual de
// coros-sync-now.js -- a diferencia de Strava, que además de eso ya se sincroniza solo
// cada 15'. Reportado como bug ("aparece conectado pero no aparecen las carreras") por un
// usuario que nunca tocó ese botón -- no hay forma de que alguien nuevo sepa que existe.

const { decToken } = require('./_lib/token-crypto');
const requireCronSecret = require('./_lib/require-cron-secret');
const { rotateForFairness } = require('./_lib/cron-rotation');
const { syncProbe, probeHasNew, probeMayBackfill } = require('./_lib/sync-probe');
const { activityToRun, mergeCorosRuns, refreshCorosToken, callCorosMcpTool, corosDateRangeArgs, getCorosRunRecords, getCorosRecordId } = require('./_lib/coros-activity-helpers');
const { withSentry, withCron, reportError } = require('./_lib/sentry');
const { mergeAndNotify } = require('./_lib/notify-new-run');
const { enrichCorosRecord, applyCorosEnrichmentToRun } = require('./_lib/coros-activity-helpers');
const { safeConvertSync } = require('./_lib/safe-convert');
const { knownRunIds } = require('./_lib/known-run-ids');

// Se renueva una semana ANTES de vencer: esperando al vencimiento, COROS rechazó la renovación (invalid_grant, 2026-12-21).
const RENEW_AHEAD_SECONDS = 7 * 24 * 3600;

module.exports = withCron('coros-sync', '*/15 * * * *', async (req, res) => {
  if (!(await requireCronSecret(req))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

  try {
    const connsRes = await fetch(`${base}/rest/v1/coros_connections?select=*`, { headers });
    const conns = await connsRes.json();

    // Auditoría de costos: mismo tope que sync-strava.js/polar-sync.js/wahoo-sync.js.
    const CRON_TIME_BUDGET_MS = 8000;
    const cronStart = Date.now();
    let synced = 0, errors = 0, skipped = 0;
    const connsList = rotateForFairness(Array.isArray(conns) ? conns : [], 15 * 60 * 1000);
    for (const conn of connsList) {
      if (Date.now() - cronStart > CRON_TIME_BUDGET_MS) {
        skipped = connsList.length - synced - errors;
        console.error(`coros-sync (cron): tope de tiempo alcanzado, ${skipped} cuentas quedan para la próxima corrida`);
        break;
      }
      try {
        let accessToken = decToken(conn.access_token);
        const now = Math.floor(Date.now() / 1000);
        if (conn.expires_at < now + RENEW_AHEAD_SECONDS) {
          const expired = conn.expires_at < now;
          let refreshed = null;
          try {
            refreshed = await refreshCorosToken(base, headers, conn.user_id, decToken(conn.refresh_token));
          } catch (e) {
            if (expired) throw e;
            console.error('coros-sync (cron): renovación anticipada fallida', e && e.message);
          }
          if (refreshed) accessToken = refreshed.accessToken;
          else if (expired) { errors++; continue; }   // si todavía no venció, se sigue con el token actual
        }

        const records = await callCorosMcpTool(accessToken, 'querySportRecords', corosDateRangeArgs(30));
        // querySportRecords devuelve un reporte de texto (no JSON) cuando hay actividades --
        // confirmado en producción, ver parseCorosSportRecordsText en coros-activity-helpers.js.
        const runRecords = getCorosRunRecords(records);

        // Sonda liviana (sql/sync_probe.sql): evita bajar el estado completo de la cuenta en cada corrida cuando no hay nada nuevo
        // ni carreras por completar. Sin la función en la base, hace lo de siempre.
        const probe = runRecords.length ? await syncProbe(base, headers, conn.user_id, 'coros', 'corosId', runRecords.map(getCorosRecordId)) : null;
        if (runRecords.length && (probeHasNew(probe) || probeMayBackfill(probe))) {
          const stateRes = await fetch(`${base}/rest/v1/app_state?user_id=eq.${conn.user_id}&select=data`, { headers });
          const stateRows = await stateRes.json();
          if (stateRows && stateRows.length) {
            const knownIds = knownRunIds(stateRows[0].data, 'corosId', 'coros');
            const newRecs = runRecords.filter(r => !knownIds.has(getCorosRecordId(r)));
            for (const rec of newRecs.slice(0, 3)) await enrichCorosRecord(accessToken, rec);
            const newRuns = newRecs.map(record => safeConvertSync(() => activityToRun(record), 'coros')).filter(Boolean);
            if (newRuns.length) await mergeAndNotify(mergeCorosRuns, base, headers, conn.user_id, newRuns, 'skip', 'coros');

            // Carreras que ya estaban guardadas sin mapa/parciales/cadencia (se sincronizaron antes de que se leyera el
            // FIT y el detalle de COROS): se completa UNA por corrida de cron, y como máximo 3 intentos por carrera.
            // Solo se pueden completar las de los últimos 30 días (las que devuelve querySportRecords: ahí está el sportType).
            const stateRuns = (stateRows[0].data && stateRows[0].data.runs) || [];
            const pendingRun = stateRuns.find(r => r && r.source === 'coros' && r.corosId && !(r.points && r.points.length > 1) && !r.noGps
              && (r.corosBackfillTries || 0) < 3 && runRecords.some(x => getCorosRecordId(x) === r.corosId));
            // Si COROS ya cortó los FIT del día (límite diario), no se intenta ni se gasta un intento de esta carrera: espera a mañana.
            const fitLimited = newRecs.some(r => r._fitRateLimited);
            if (pendingRun && !fitLimited) {
              const rec = runRecords.find(x => getCorosRecordId(x) === pendingRun.corosId);
              await enrichCorosRecord(accessToken, rec);
              if (!rec._fitRateLimited) {
                applyCorosEnrichmentToRun(pendingRun, rec);
                await mergeCorosRuns(base, headers, conn.user_id, [pendingRun], 'upsert');
              }
            }
          }
        }

        synced++;
      } catch (e) {
        errors++;
        console.error('coros-sync (cron): error syncing user', conn.user_id, e);
      }
    }

    res.status(200).json({ synced, errors, skipped, total: connsList.length });
  } catch (err) {
    console.error('coros-sync error', err);
    await reportError(err, { endpoint: 'coros-sync' });
    res.status(500).json({ error: 'Internal error' });
  }
});
