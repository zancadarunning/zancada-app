// api/delete-account.js
//
// Borra la cuenta de un usuario por completo: sus datos en la base y, al
// final, su usuario de autenticación en Supabase. Sigue el mismo estilo que
// tus otros endpoints (fetch directo a la REST API de Supabase, sin
// librerías extra como @supabase/supabase-js).
//
// Usa las mismas variables de entorno que ya tenés configuradas para
// strava-auth.js:
//   SUPABASE_URL
//   SUPABASE_SERVICE_KEY

const { decToken } = require('./_lib/token-crypto');
const verifyUser = require('./_lib/verify-user');
const { applyCors, isPreflight } = require('./_lib/cors');
const { ensureFreshSuuntoToken, suuntoApiHeaders, SUUNTO_API_BASE } = require('./_lib/suunto-activity-helpers');
const { removeAllZancada } = require('./_lib/wahoo-plans-sync');
const { refreshWahooToken } = require('./_lib/wahoo-activity-helpers');
const { refreshCorosToken } = require('./_lib/coros-activity-helpers');
const { refreshHuaweiToken, cancelHuaweiConsent } = require('./_lib/huawei-activity-helpers');

// El token guardado de Wahoo/COROS dura ~2 h: si ya venció o está por vencer, revocar con él fallaba en silencio (el permiso de Zancada seguía activo en la cuenta de la marca). Se renueva antes.
async function freshAccessToken(base, headers, userId, conn, refresh) {
  let token = decToken(conn.access_token);
  const exp = Number(conn.expires_at);
  const refreshToken = decToken(conn.refresh_token);
  if (refreshToken && Number.isFinite(exp) && exp < Math.floor(Date.now() / 1000) + 60) {
    const refreshed = await refresh(base, headers, userId, refreshToken);
    if (refreshed && refreshed.accessToken) token = refreshed.accessToken;
  }
  return token;
}
const { fetchWithTimeout } = require('./_lib/fetch-with-timeout');
const { issueDeleteCode, consumeDeleteCode } = require('./_lib/delete-code');
const { checkSyncCooldown } = require('./_lib/sync-cooldown');
const { ensureFreshGarminToken, deleteGarminRegistration } = require('./_lib/garmin-activity-helpers');
const { removeAllGarminWorkouts } = require('./_lib/garmin-plan-sync');
const { withinDailyCap } = require('./_lib/daily-cap');
const { revokeStravaAccess } = require('./_lib/strava-revoke');

const { withSentry, reportError } = require('./_lib/sentry');

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  // Verificamos el token contra Supabase Auth para saber con certeza qué
  // usuario está pidiendo el borrado (nunca confiamos en un user_id que
  // venga del cliente).
  const auth = await verifyUser(req);
  if (!auth.ok) { res.status(auth.status).json({ error: auth.error }); return; }
  const userId = auth.userId;
  // Acción sin vuelta atrás: quien tiene cuenta con contraseña tiene que haberla escrito hace poco (la app la vuelve a pedir); una sesión robada no alcanza.
  if (!verifyUser.isRecentLogin(auth, 600)) { res.status(403).json({ error: 'recent_login_required' }); return; }
  // mode 'data' = "Borrar mis datos" (Perfil): borra TODO lo de la persona pero conserva la cuenta de acceso. Sin mode = borrar la cuenta entera.
  const wipeDataOnly = !!(req.body && req.body.mode === 'data');

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;

  // Cuentas de Google/Apple (sin contraseña): si el ingreso no es reciente, hace falta un código de 6 dígitos que se manda al mail verificado (ver api/_lib/delete-code.js).
  // Una sesión robada o vieja ya no alcanza para borrar todo. action:'send-code' pide el código; al borrar se manda como "code".
  const oauthNeedsCode = auth.provider !== 'email' && !verifyUser.isRecentAuth(auth, 600);   // proveedor nulo o desconocido también exige el código (antes se saltaba la reautenticación)
  const codeHeaders = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  if (req.body && req.body.action === 'send-code') {
    if (!oauthNeedsCode) { res.status(200).json({ needed: false }); return; }
    if (!auth.email || !auth.emailConfirmed) { res.status(403).json({ error: 'email_not_confirmed' }); return; }
    if (!(await checkSyncCooldown(base, codeHeaders, userId, 'delete-code', 60000, { failClosed: true })) || !(await withinDailyCap(base, codeHeaders, 'delete-code-send', userId, 5, { failClosed: true }))) { res.status(429).json({ error: 'Too many requests' }); return; }
    const sent = await issueDeleteCode(base, codeHeaders, userId, auth.email, req.body.lang);
    if (!sent) { res.status(502).json({ error: 'code_not_sent' }); return; }
    res.status(200).json({ needed: true, sent: true });
    return;
  }
  if (oauthNeedsCode && !(await consumeDeleteCode(base, codeHeaders, userId, req.body && req.body.code))) { res.status(403).json({ error: 'code_required' }); return; }

  try {
    const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

    // Antes de borrar cada conexión, le avisamos al proveedor que revoque el
    // permiso -- si no, la autorización queda activa de su lado aunque acá
    // ya no quede rastro de ella (esto un rato NO lo hacíamos para Polar y
    // Wahoo, solo para Strava; quedaba el mismo problema para los otros dos
    // relojes, solo que nadie lo había notado todavía).
    // Helper para las 4 lecturas de conexión de abajo: si Supabase devuelve un error
    // transitorio (rate limit, timeout), el body es un objeto {code,message}, no un
    // array -- connRows[0] en ese objeto da undefined, así que accessToken queda falsy
    // y la revocación se salteaba en silencio, sin loguear nada (el try/catch de
    // alrededor nunca se disparaba porque nada tiraba excepción). Mismo chequeo
    // response.ok que ya usa send-reminders.js para este mismo problema.
    async function readConnection(table, select) {
      const connRes = await fetch(`${base}/rest/v1/${table}?user_id=eq.${userId}&select=${select}`, { headers });
      if (!connRes.ok) {
        console.error(`delete-account: ${table} fetch failed`, connRes.status, await connRes.text().catch(() => ''));
        return null;
      }
      const rows = await connRes.json();
      return (Array.isArray(rows) && rows[0]) || null;
    }

    try {
      const conn = await readConnection('strava_connections', 'access_token,refresh_token,expires_at');
      await revokeStravaAccess(conn);
    } catch (e) { console.error('delete-account: strava revoke failed', e); await reportError(e, { endpoint: 'delete-account', step: 'strava-revoke' }).catch(() => {}); }

    try {
      const conn = await readConnection('polar_connections', 'access_token,polar_user_id');
      if (conn && decToken(conn.access_token)) {
        const pr = await fetchWithTimeout(`https://www.polaraccesslink.com/v3/users/${conn.polar_user_id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${decToken(conn.access_token)}` }
        }, 8000);
        if (!pr.ok && pr.status !== 404 && pr.status !== 401) throw new Error('polar revoke HTTP ' + pr.status);
      }
    } catch (e) { console.error('delete-account: polar revoke failed', e); await reportError(e, { endpoint: 'delete-account', step: 'polar-revoke' }).catch(() => {}); }

    try {
      const conn = await readConnection('wahoo_connections', 'access_token,refresh_token,expires_at');
      if (conn && decToken(conn.access_token)) {
        const wahooToken = await freshAccessToken(base, headers, userId, conn, refreshWahooToken);
        // primero los entrenamientos que Zancada subió a su cuenta de Wahoo (igual que wahoo-disconnect.js)
        try { await removeAllZancada(wahooToken, userId); } catch (e) { console.error('delete-account: wahoo plans cleanup failed', e && e.message); }
        const wr = await fetchWithTimeout('https://api.wahooligan.com/v1/permissions', {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${wahooToken}` }
        }, 8000);
        if (!wr.ok && wr.status !== 404 && wr.status !== 401) throw new Error('wahoo revoke HTTP ' + wr.status);
      }
    } catch (e) { console.error('delete-account: wahoo revoke failed', e); await reportError(e, { endpoint: 'delete-account', step: 'wahoo-revoke' }).catch(() => {}); }

    // Suunto: no documenta un endpoint público para revocar el permiso, pero sí se pueden borrar las guías que Zancada subió a su cuenta
    // (igual que suunto-disconnect.js). Antes el borrado de cuenta no tocaba Suunto en absoluto.
    try {
      const sRes = await fetch(`${base}/rest/v1/suunto_connections?user_id=eq.${userId}&select=*`, { headers });
      const sRows = sRes.ok ? await sRes.json() : [];
      if (Array.isArray(sRows) && sRows.length) {
        const accessToken = await ensureFreshSuuntoToken(base, headers, sRows[0]);
        if (accessToken) {
          const listRes = await fetchWithTimeout(`${SUUNTO_API_BASE}/v2/guides/items`, { headers: suuntoApiHeaders(accessToken) }, 8000);
          const data = listRes.ok ? await listRes.json().catch(() => null) : null;
          const mine = ((data && data.payload) || []).filter(g => g && g.owner === 'Zancada' && String(g.externalId || '').startsWith('zancada-'));
          for (const g of mine) {
            await fetchWithTimeout(`${SUUNTO_API_BASE}/v2/guides/files/${encodeURIComponent(g.id)}`, { method: 'DELETE', headers: suuntoApiHeaders(accessToken) }, 8000).catch(() => {});
          }
        }
      }
    } catch (e) { console.error('delete-account: suunto cleanup failed', e && e.message); }

    // COROS se sumó después de que se hiciera este mismo arreglo para Polar/Wahoo (ver el
    // comentario de arriba) y quedó afuera -- mismo problema: sin este bloque, el borrado
    // de cuenta borraba coros_connections de nuestra base (por el ON DELETE CASCADE hacia
    // auth.users) pero nunca le avisaba a COROS, así que el permiso de Zancada seguía
    // apareciendo activo del lado de la cuenta de COROS del usuario para siempre.
    try {
      const conn = await readConnection('coros_connections', 'access_token,refresh_token,expires_at');
      if (conn && decToken(conn.access_token)) {
        const corosToken = await freshAccessToken(base, headers, userId, conn, refreshCorosToken);
        const cr = await fetchWithTimeout('https://mcpus.coros.com/oauth2/revoke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ token: corosToken, client_id: process.env.COROS_CLIENT_ID })
        }, 8000);
        if (!cr.ok && cr.status !== 404 && cr.status !== 401 && cr.status !== 400) throw new Error('coros revoke HTTP ' + cr.status);
      }
    } catch (e) { console.error('delete-account: coros revoke failed', e); await reportError(e, { endpoint: 'delete-account', step: 'coros-revoke' }).catch(() => {}); }

    // Huawei Health Kit: al borrar la cuenta se revoca el permiso del lado de Huawei (solo si la conexión está configurada en este entorno: sin HUAWEI_CLIENT_ID no hay nada que revocar).
    if (process.env.HUAWEI_CLIENT_ID) {
      try {
        const conn = await readConnection('huawei_connections', 'access_token,refresh_token,expires_at');
        if (conn && decToken(conn.access_token)) {
          const huaweiToken = await freshAccessToken(base, headers, userId, conn, refreshHuaweiToken);
          await cancelHuaweiConsent(huaweiToken);
        }
      } catch (e) { console.error('delete-account: huawei revoke failed', e); await reportError(e, { endpoint: 'delete-account', step: 'huawei-revoke' }).catch(() => {}); }
    }

    // Garmin (acuerdo del Garmin Connect Developer Program): al borrar la cuenta o los datos hay que avisarle con DELETE user/registration, y se sacan los entrenamientos que Zancada había mandado.
    try {
      const gRes = await fetch(`${base}/rest/v1/garmin_connections?user_id=eq.${userId}&select=user_id,access_token,refresh_token,expires_at,refresh_expires_at`, { headers });
      const gRows = gRes.ok ? await gRes.json() : [];
      if (Array.isArray(gRows) && gRows.length) {
        const accessToken = await ensureFreshGarminToken(base, headers, gRows[0]);
        if (accessToken) {
          try { await removeAllGarminWorkouts(base, headers, userId, accessToken); } catch (e) { console.error('delete-account: garmin workouts cleanup failed', e && e.message); }
          await deleteGarminRegistration(accessToken);
        }
      }
    } catch (e) { console.error('delete-account: garmin revoke failed', e && e.message); }

    if (wipeDataOnly) {
      // Borra TODO lo de la persona (conexiones con sus tokens, notificaciones, contadores, lo social y el estado de la app), sin tocar
      // su usuario de acceso. Cada borrado se verifica: si algo falla se responde error y la app NO le dice al usuario que se borró.
      const failed = [];
      const wipe = async (table, filter) => {
        try {
          const r = await fetch(`${base}/rest/v1/${table}?${filter}`, { method: 'DELETE', headers });
          if (!r.ok && r.status !== 404) failed.push(table);   // 404 = la tabla no existe en esta base
        } catch (e) { failed.push(table); }
      };
      // chat_usage y sync_cooldowns NO se borran acá: son solo contadores de uso (cuántos mensajes al coach hoy, cuándo fue la última sincronización) y existen para frenar el abuso;
      // borrarlos permitía reiniciar el tope diario del coach y el enfriamiento de la sincronización con "Borrar mis datos". Se borran igual al eliminar la cuenta entera (más abajo).
      for (const t of ['strava_connections', 'polar_connections', 'wahoo_connections', 'coros_connections', 'huawei_connections', 'suunto_connections', 'garmin_connections', 'push_subscriptions',
        'sent_notifications', 'known_devices']) {
        await wipe(t, `user_id=eq.${userId}`);
      }
      await wipe('run_tracks', `user_id=eq.${userId}`);   // el GPS y las series de las carreras (sql/run_tracks.sql); borrar la fila de app_state también los limpia (trigger), esto es explícito por las dudas
      await wipe('app_state', `user_id=eq.${userId}`);
      if (failed.length) {
        console.error('delete-account: no se pudo borrar', failed.join(','));
        res.status(500).json({ error: 'Could not delete all data', failed });
        return;
      }
      res.status(200).json({ ok: true, mode: 'data' });
      return;
    }

    // Borramos el usuario de autenticación ANTES que los datos de la app -- a
    // propósito, en este orden y no al revés. Antes se borraban primero
    // app_state/push_subscriptions/strava_connections/chat_usage y recién al final
    // se intentaba borrar el usuario de auth: si ese último paso fallaba (un timeout,
    // un rate limit del admin API, o dos taps seguidos al botón de borrar cuenta
    // disparando dos pedidos en paralelo), la cuenta seguía existiendo y el usuario
    // podía volver a entrar -- pero ya con todos sus datos borrados para siempre, sin
    // ningún aviso de que eso había pasado. Ahora, si este borrado falla, no se tocó
    // ninguna fila de datos todavía: el usuario puede simplemente reintentar.
    //
    // Este es también el paso que de verdad limpia la base: strava_connections/
    // polar_connections/wahoo_connections/coros_connections tienen su user_id con ON DELETE CASCADE
    // hacia auth.users (ver sql/create_polar_connections.sql, sql/create_wahoo_connections.sql,
    // sql/create_coros_connections.sql), así que este DELETE las limpia
    // solas. app_state/push_subscriptions/strava_connections se crearon a mano (no
    // versionadas) y también tienen cascade, pero se vuelven a borrar explícito más
    // abajo por las dudas.
    // push_subscriptions y strava_connections tienen su user_id apuntando a auth.users SIN "ON DELETE CASCADE" (ver sql/cascade_user_foreign_keys.sql):
    // mientras tengan una fila, la base NO deja borrar el usuario y el borrado de la cuenta fallaba con 500 para casi todo el mundo (notificaciones
    // activadas o Strava conectado). Se vacían ANTES; no se pierde nada que importe, el permiso de Strava ya se revocó arriba y las notificaciones se
    // vuelven a activar. Si esto falla se corta acá, sin tocar la cuenta.
    for (const table of ['push_subscriptions', 'strava_connections']) {
      const pre = await fetch(`${base}/rest/v1/${table}?user_id=eq.${userId}`, { method: 'DELETE', headers });
      if (!pre.ok && pre.status !== 404) {
        console.error(`delete-account: no se pudo vaciar ${table} antes de borrar el usuario`, pre.status);
        res.status(500).json({ error: 'Could not delete account' });
        return;
      }
    }
    const deleteRes = await fetch(`${base}/auth/v1/admin/users/${userId}`, {
      method: 'DELETE',
      headers: { apikey: key, Authorization: `Bearer ${key}` }
    });
    if (!deleteRes.ok) {
      const errBody = await deleteRes.text();
      console.error('delete-account: failed to delete auth user', errBody);
      res.status(500).json({ error: 'Could not delete account' });
      return;
    }

    // A partir de acá la cuenta ya no existe (el paso irreversible ya pasó), así que
    // estos borrados son solo limpieza extra -- tolerantes a errores, si una tabla
    // falla seguimos con las demás en vez de frenar la respuesta. chat_usage
    // (sql/chat_usage.sql) es la única que de verdad los necesita: su user_id NO tiene
    // ninguna foreign key hacia auth.users (PRIMARY KEY (user_id, usage_date) suelto,
    // sin REFERENCES), así que el borrado de arriba no la toca -- sin este loop
    // quedaría huérfana para siempre una fila por cada día que el usuario haya usado
    // el chat con el coach.
    const tables = ['app_state', 'run_tracks', 'push_subscriptions', 'strava_connections', 'chat_usage', 'sent_notifications', 'sync_cooldowns', 'entitlements'];
    for (const table of tables) {
      try {
        await fetch(`${base}/rest/v1/${table}?user_id=eq.${userId}`, { method: 'DELETE', headers });
      } catch (e) { console.error(`delete-account: failed to clear ${table}`, e); }
    }

    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('delete-account error', err);
    await reportError(err, { endpoint: 'delete-account' });
    res.status(500).json({ error: 'Internal error' });
  }
});
