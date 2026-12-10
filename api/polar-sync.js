// api/polar-sync.js
//
// Mismo rol que sync-strava.js/coros-sync.js/wahoo-sync.js pero para Polar: lo dispara el
// cron de Vercel y recorre TODAS las cuentas conectadas. Hasta ahora Polar solo se
// sincronizaba con el botón "Sincronizar" manual de polar-sync-now.js. Los tokens de Polar
// no vencen (ver polar-sync-now.js), así que acá no hace falta ningún paso de refresh.

const { decToken } = require('./_lib/token-crypto');
const requireCronSecret = require('./_lib/require-cron-secret');
const { rotateForFairness } = require('./_lib/cron-rotation');
const { syncProbe, probeHasNew, probeMayBackfill } = require('./_lib/sync-probe');
const { exerciseToRun, mergePolarRuns, fetchFitSplits, polarStartIso, parseIsoDurationToSeconds } = require('./_lib/polar-activity-helpers');
const { fetchWithTimeout } = require('./_lib/fetch-with-timeout');
const { withSentry, withCron, reportError } = require('./_lib/sentry');
const { mergeAndNotify } = require('./_lib/notify-new-run');
const { safeConvert } = require('./_lib/safe-convert');
const { knownRunIds } = require('./_lib/known-run-ids');
const { isDuplicateOfExisting } = require('./_lib/duplicate-run');

// Cuántas carreras sin splits reales se completan por cuenta en cada corrida del cron.
// Un lote chico en vez de todas de una: la mayoría de las cuentas no van a tener nada
// pendiente (el cron normal ya trae el FIT de cada carrera nueva, ver más abajo), y esto
// solo existe para ir vaciando de a poco lo que quedó sin completar por otras vías (ver
// backfillPolarSplits).
const BACKFILL_BATCH = 5;

// Completa splits/series/potencia de carreras YA guardadas que quedaron sin el FIT real
// (splitsV !== 3) -- el caso típico es una carrera cargada por el botón "Sincronizar
// ahora" (polar-sync-now.js) o por la conexión inicial (polar-auth.js), que a propósito
// no piden el FIT ahí para responder rápido. Antes esas carreras quedaban así para
// siempre: el resto de este cron solo procesa ejercicios NUEVOS (ver más abajo), nunca
// vuelve a mirar uno que ya esté guardado. Mismo criterio que api/strava-resync.js, pero
// plegado acá adentro del cron normal en vez de un endpoint aparte -- así no hace falta
// registrar un cron más (Vercel limita la cantidad de crons según el plan).
async function backfillPolarSplits(base, headers, conn) {
  const stateRes = await fetch(`${base}/rest/v1/app_state?user_id=eq.${conn.user_id}&select=data`, { headers });
  const stateRows = await stateRes.json();
  if (!stateRows || !stateRows.length) return 0;
  const data = stateRows[0].data || {};
  const runs = data.runs || [];
  // Pendientes: sin parciales todavía (splitsV !== 3) o sin ruta GPS para el mapa (salvo que ya se sepa que no tiene GPS: noGps).
  const pending = runs.filter(r => r.source === 'polar' && r.polarId && (r.splitsV !== 3 || (!(r.points && r.points.length > 1) && !r.noGps))).slice(0, BACKFILL_BATCH);
  if (!pending.length) return 0;

  const updated = [];
  for (const run of pending) {
    const fit = await fetchFitSplits(run.polarId, decToken(conn.access_token));
    if (fit._failed) continue; // falla pasajera: se reintenta en el próximo ciclo
    run.splits = fit.splits;
    run.series = fit.series;
    if (fit.elevationGain != null) run.elevationGain = fit.elevationGain;
    if (fit.elevationLoss != null) run.elevationLoss = fit.elevationLoss;
    if (fit.avgCadence != null) run.avgCadence = fit.avgCadence;
    if (fit.avgPower != null) run.avgPower = fit.avgPower;
    if (fit.maxPower != null) run.maxPower = fit.maxPower;
    if (fit.maxHr != null && run.maxHr == null) run.maxHr = fit.maxHr;
    if (fit.avgHr != null && run.avgHr == null) run.avgHr = fit.avgHr;
    if (fit.points && fit.points.length > 1) run.points = fit.points; else run.noGps = true;
    // Se marca completo aunque el FIT haya venido vacío (mismo criterio que
    // strava-resync.js) -- si Polar de verdad no tiene el archivo para ese ejercicio,
    // reintentarlo cada 15min para siempre no cambiaría el resultado.
    run.splitsV = 3;
    updated.push(run);
  }
  // mergePolarRuns en modo 'upsert' hace el reemplazo adentro de una transacción con la
  // fila bloqueada (ver merge_polar_runs.sql), preservando el shoeId que el usuario haya
  // asignado a mano -- reemplaza al viejo PATCH directo de acá, que mandaba de vuelta TODO
  // app_state.data tal como se había leído al principio de esta función, minutos antes:
  // si el usuario guardaba algo (chat, plan, perfil) en el medio, ese guardado se perdía.
  if (updated.length) await mergePolarRuns(base, headers, conn.user_id, updated, 'upsert');
  return updated.length;
}

module.exports = withCron('polar-sync', '*/15 * * * *', async (req, res) => {
  if (!(await requireCronSecret(req))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

  try {
    const connsRes = await fetch(`${base}/rest/v1/polar_connections?select=*`, { headers });
    const conns = await connsRes.json();

    // Auditoría de costos: mismo tope que sync-strava.js -- sin esto, este cron (corre cada
    // 15 min sobre TODAS las cuentas conectadas, en secuencia) eventualmente supera el
    // límite de duración de la función y Vercel la mata a la mitad. Cortamos antes: lo que
    // no llegue en esta corrida lo agarra la de dentro de 15 minutos.
    const CRON_TIME_BUDGET_MS = 8000;
    const cronStart = Date.now();
    let synced = 0, errors = 0, backfilled = 0, skipped = 0;
    const connsList = rotateForFairness(Array.isArray(conns) ? conns : [], 15 * 60 * 1000);
    for (const conn of connsList) {
      if (Date.now() - cronStart > CRON_TIME_BUDGET_MS) {
        skipped = connsList.length - synced - errors;
        console.error(`polar-sync (cron): tope de tiempo alcanzado, ${skipped} cuentas quedan para la próxima corrida`);
        break;
      }
      try {
        const exsRes = await fetchWithTimeout('https://www.polaraccesslink.com/v3/exercises', {
          headers: { Authorization: `Bearer ${decToken(conn.access_token)}` }
        });
        const exsData = await exsRes.json().catch(() => null);
        if (!exsRes.ok) {
          errors++;
          console.error('polar-sync (cron): exercises fetch failed', conn.user_id, exsRes.status, JSON.stringify(exsData).slice(0, 500));
          continue;
        }
        const exercises = (exsData && exsData.exercises) || [];
        const runExercises = exercises.filter(ex => String(ex.sport || '').toUpperCase().includes('RUN'));

        // Sonda liviana (sql/sync_probe.sql): evita bajar el estado completo de la cuenta en cada corrida cuando no hay nada nuevo
        // ni carreras por completar. Sin la función en la base, hace lo de siempre.
        const probe = await syncProbe(base, headers, conn.user_id, 'polar', 'polarId', runExercises.map(ex => ex.id));
        if (runExercises.length && probeHasNew(probe)) {
          const stateRes = await fetch(`${base}/rest/v1/app_state?user_id=eq.${conn.user_id}&select=data`, { headers });
          const stateRows = await stateRes.json();
          if (stateRows && stateRows.length) {
            const knownIds = knownRunIds(stateRows[0].data, 'polarId', 'polar');
            // El cron sí busca el FIT de cada ejercicio nuevo (splits/series/potencia) --
            // a diferencia del botón "Sincronizar ahora" (polar-sync-now.js), acá no hay
            // apuro por responder rápido a un usuario esperando en pantalla.
            const newRuns = [];
            for (const ex of runExercises.filter(ex => !knownIds.has(ex.id))) {
              // ya guardada desde otra fuente: se salta ANTES de bajar el FIT (ver api/_lib/duplicate-run.js)
              if (isDuplicateOfExisting(stateRows[0].data && stateRows[0].data.runs, Date.parse(polarStartIso(ex)), (ex.distance || 0) / 1000, parseIsoDurationToSeconds(ex.duration))) continue;
              const run = await safeConvert(() => exerciseToRun(ex, decToken(conn.access_token)), 'polar'); if (run) newRuns.push(run);
            }
            if (newRuns.length) await mergeAndNotify(mergePolarRuns, base, headers, conn.user_id, newRuns, 'skip', 'polar');
          }
        }

        if (probeMayBackfill(probe)) backfilled += await backfillPolarSplits(base, headers, conn);
        synced++;
      } catch (e) {
        errors++;
        console.error('polar-sync (cron): error syncing user', conn.user_id, e);
      }
    }

    res.status(200).json({ synced, errors, backfilled, skipped, total: connsList.length });
  } catch (err) {
    console.error('polar-sync error', err);
    await reportError(err, { endpoint: 'polar-sync' });
    res.status(500).json({ error: 'Internal error' });
  }
});
