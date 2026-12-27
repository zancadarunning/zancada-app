// api/_lib/lapsed-watches.js
//
// Cuando una suscripción PAGA lleva más de 30 días vencida (o reembolsada), se corta la conexión con las marcas de relojes: se revoca el permiso y se borra la conexión con sus tokens.
// Lo piden los acuerdos de Wahoo (sección 7) y Polar (3.3). El historial de la persona se conserva; solo Wahoo exige además borrar lo importado.
// Nunca toca cuentas sin fila de suscripción, ni las regaladas (source 'manual'), ni a quien RevenueCat diga que está al día o no pueda confirmar.

const { decToken } = require('./token-crypto');
const { fetchWithTimeout } = require('./fetch-with-timeout');
const { lookupActivePlan } = require('./revenuecat-lookup');
const { refreshWahooToken, purgeWahooRunsForUser } = require('./wahoo-activity-helpers');
const { removeAllZancada } = require('./wahoo-plans-sync');
const { refreshCorosToken } = require('./coros-activity-helpers');
const { refreshHuaweiToken, cancelHuaweiConsent } = require('./huawei-activity-helpers');
const { ensureFreshSuuntoToken, suuntoApiHeaders, SUUNTO_API_BASE } = require('./suunto-activity-helpers');
const { ensureFreshGarminToken, deleteGarminRegistration } = require('./garmin-activity-helpers');
const { removeAllGarminWorkouts } = require('./garmin-plan-sync');

const GRACE_MS = 30 * 24 * 3600 * 1000;
const BRANDS = ['garmin', 'coros', 'huawei', 'suunto', 'polar', 'wahoo'];
const PAID_SOURCES = ['google_play', 'app_store'];

// Pura. ¿La fila de entitlements es de una suscripción paga que terminó hace más de 30 días?
function isLapsed(row, nowMs) {
  if (!row || !PAID_SOURCES.includes(row.source)) return false;
  const cutoff = nowMs - GRACE_MS;
  if (row.status === 'refunded') { const u = Date.parse(row.updated_at); return Number.isFinite(u) && u < cutoff; }
  const exp = row.expires_at ? Date.parse(row.expires_at) : NaN;
  return Number.isFinite(exp) && exp < cutoff;
}

async function freshToken(base, headers, userId, conn, refresh) {
  const exp = Number(conn.expires_at);
  const refreshToken = decToken(conn.refresh_token);
  if (refreshToken && Number.isFinite(exp) && exp < Math.floor(Date.now() / 1000) + 60) {
    const r = await refresh(base, headers, userId, refreshToken);
    if (r && r.accessToken) return r.accessToken;
  }
  return decToken(conn.access_token);
}

const revoke = {
  async garmin(base, headers, userId, conn) {
    const token = await ensureFreshGarminToken(base, headers, conn);
    if (!token) return;
    await removeAllGarminWorkouts(base, headers, userId, token).catch(() => {});
    await deleteGarminRegistration(token);
  },
  async coros(base, headers, userId, conn) {
    const token = await freshToken(base, headers, userId, conn, refreshCorosToken);
    if (token) await fetchWithTimeout('https://mcpus.coros.com/oauth2/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token, client_id: process.env.COROS_CLIENT_ID }) }, 8000);
  },
  async huawei(base, headers, userId, conn) {
    const token = await freshToken(base, headers, userId, conn, refreshHuaweiToken);
    if (token) await cancelHuaweiConsent(token);
  },
  async suunto(base, headers, userId, conn) {   // Suunto no tiene endpoint para revocar: se sacan las guías que subió Zancada
    const token = await ensureFreshSuuntoToken(base, headers, conn);
    if (!token) return;
    const list = await fetchWithTimeout(`${SUUNTO_API_BASE}/v2/guides/items`, { headers: suuntoApiHeaders(token) }, 8000);
    const data = list.ok ? await list.json().catch(() => null) : null;
    for (const g of ((data && data.payload) || []).filter(x => x && x.owner === 'Zancada' && String(x.externalId || '').startsWith('zancada-'))) {
      await fetchWithTimeout(`${SUUNTO_API_BASE}/v2/guides/files/${encodeURIComponent(g.id)}`, { method: 'DELETE', headers: suuntoApiHeaders(token) }, 8000).catch(() => {});
    }
  },
  async polar(base, headers, userId, conn) {
    const token = decToken(conn.access_token);
    if (token) await fetchWithTimeout(`https://www.polaraccesslink.com/v3/users/${conn.polar_user_id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }, 8000);
  },
  async wahoo(base, headers, userId, conn) {
    const token = await freshToken(base, headers, userId, conn, refreshWahooToken);
    if (!token) return;
    await removeAllZancada(token, userId).catch(() => {});
    await fetchWithTimeout('https://api.wahooligan.com/v1/permissions', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }, 8000);
  }
};

// Corta todas las conexiones de una cuenta. Devuelve cuántas cortó.
async function disconnectAll(base, headers, userId) {
  let count = 0;
  for (const brand of BRANDS) {
    const q = `${base}/rest/v1/${brand}_connections?user_id=eq.${encodeURIComponent(userId)}`;
    const r = await fetch(`${q}&select=*`, { headers });
    const rows = r.ok ? await r.json() : [];
    const conn = Array.isArray(rows) && rows[0];
    if (!conn) continue;
    // si la marca no responde igual se borra la conexión (los tokens no quedan guardados)
    try { await revoke[brand](base, headers, userId, conn); } catch (e) { console.error(`lapsed-watches: ${brand} revoke failed`, e && e.message); }
    const del = await fetch(q, { method: 'DELETE', headers });
    if (!del.ok) throw new Error(`${brand}: no se pudo borrar la conexión (${del.status})`);
    if (brand === 'wahoo') await purgeWahooRunsForUser(base, headers, userId);
    count++;
  }
  return count;
}

async function runCleanup(base, headers, opts) {
  const o = opts || {};
  const nowMs = o.nowMs == null ? Date.now() : o.nowMs;
  const lookup = o.lookup || lookupActivePlan;
  const disconnect = o.disconnect || disconnectAll;
  const cutoff = new Date(nowMs - GRACE_MS).toISOString();
  const r = await fetch(`${base}/rest/v1/entitlements?select=user_id,source,status,expires_at,updated_at&source=in.(google_play,app_store)&or=(expires_at.lt.${encodeURIComponent(cutoff)},and(status.eq.refunded,updated_at.lt.${encodeURIComponent(cutoff)}))`, { headers });
  if (!r.ok) throw new Error('entitlements HTTP ' + r.status);
  const rows = (await r.json()).filter(x => isLapsed(x, nowMs));
  const tally = { lapsed: rows.length, disconnected: 0, paid: 0, unknown: 0, error: 0, budget: 0 };
  const start = Date.now();
  // orden al azar según el día: si no alcanza el tiempo, no quedan siempre las mismas cuentas al final
  const offset = rows.length ? Math.floor(nowMs / 86400000) * 3 % rows.length : 0;
  for (const row of rows.slice(offset).concat(rows.slice(0, offset))) {
    if (Date.now() - start > 8000) { tally.budget++; continue; }
    try {
      const live = await lookup(row.user_id);
      if (!live) { tally.unknown++; continue; }   // sin confirmación de la tienda no se toca nada
      if (live.active) { tally.paid++; continue; }
      tally.disconnected += await disconnect(base, headers, row.user_id);
    } catch (e) { tally.error++; console.error('lapsed-watches', e && e.message); }
  }
  return tally;
}

module.exports = { isLapsed, runCleanup, disconnectAll, GRACE_MS };
