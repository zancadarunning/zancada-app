// api/wahoo-disconnect.js
//
// Mismo rol que strava-disconnect.js/polar-disconnect.js: borra la fila de
// wahoo_connections, revoca el permiso del lado de Wahoo (DELETE
// /v1/permissions) y purga las carreras importadas.

const { freshAccessToken } = require('./_lib/fresh-token');
const { refreshWahooToken } = require('./_lib/wahoo-activity-helpers');
const verifyUser = require('./_lib/verify-user');
const { applyCors, isPreflight } = require('./_lib/cors');
const { purgeWahooRunsForUser } = require('./_lib/wahoo-activity-helpers');
const { removeAllZancada } = require('./_lib/wahoo-plans-sync');

const { withSentry, reportError } = require('./_lib/sentry');
const { fetchWithTimeout } = require('./_lib/fetch-with-timeout');

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const auth = await verifyUser(req);
  if (!auth.ok) { res.status(auth.status).json({ error: auth.error }); return; }
  const userId = auth.userId;

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;

  try {
    const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

    try {
      const connRes = await fetch(`${base}/rest/v1/wahoo_connections?user_id=eq.${userId}&select=access_token,refresh_token,expires_at`, { headers });
      const connRows = await connRes.json();
      const accessToken = connRows && connRows[0] && await freshAccessToken(base, headers, userId, connRows[0], refreshWahooToken);
      if (accessToken) {
        // Antes de revocar el permiso, se borran los entrenamientos que Zancada había subido (best-effort).
        try { await removeAllZancada(accessToken, userId); } catch (e) { console.error('wahoo-disconnect: no se pudieron borrar los entrenamientos', e && e.message); }
        await fetchWithTimeout('https://api.wahooligan.com/v1/permissions', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` }
        });
      }
    } catch (e) {
      console.error('wahoo-disconnect: revoke failed', e);
    }

    await fetch(`${base}/rest/v1/sent_notifications?user_id=eq.${userId}&kind=eq.wahoo_plan`, { method: 'DELETE', headers }).catch(() => {});   // el plan enviado ya no está en Wahoo: la próxima conexión tiene que mandarlo de nuevo
    const delRes = await fetch(`${base}/rest/v1/wahoo_connections?user_id=eq.${userId}`, { method: 'DELETE', headers });
    if (!delRes.ok) {
      console.error('wahoo-disconnect: failed to delete connection row', await delRes.text());
      res.status(500).json({ error: 'Could not disconnect Wahoo' });
      return;
    }

    try {
      await purgeWahooRunsForUser(base, headers, userId);
    } catch (e) {
      console.error('wahoo-disconnect: error purging synced runs', e);
      await reportError(e, { endpoint: 'wahoo-disconnect', step: 'purge' }).catch(() => {});   // antes solo quedaba en el log de Vercel
    }

    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('wahoo-disconnect error', err);
    await reportError(err, { endpoint: 'wahoo-disconnect' });
    res.status(500).json({ error: 'Internal error' });
  }
});
