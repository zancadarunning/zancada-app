// api/revenuecat-webhook.js
//
// Recibe los avisos de RevenueCat (alta, renovación, cancelación, vencimiento, reembolso...) y deja el plan de la cuenta en la tabla `entitlements`
// (sql/entitlements.sql). Es lo ÚNICO que escribe ahí: la app nunca decide sola si alguien pagó.
//
// Autenticación: RevenueCat manda el valor que se cargue en su panel (Project settings > Integrations > Webhooks > "Authorization header value") en el header
// Authorization. Tiene que ser exactamente "Bearer <REVENUECAT_WEBHOOK_SECRET>"; se compara en tiempo constante. Sin secreto configurado, todo se rechaza.
//
// Respuestas: 200 cuando se procesó o se ignoró a propósito (RevenueCat no reintenta); 500 si falla la base (RevenueCat reintenta). Nunca se devuelve el detalle de un error.
// Privacidad: los logs no llevan ids de cuenta ni correos, solo el tipo de aviso.
// Orden: los avisos pueden llegar desordenados; un aviso más viejo (event_timestamp_ms) que el último ya aplicado no pisa nada.
const crypto = require('crypto');
const { entitlementFromEvent } = require('./_lib/revenuecat-event');
const { fetchWithTimeout } = require('./_lib/fetch-with-timeout');
const { entitlementFromRow } = require('./entitlement');
const { withSentry, reportError, reportSecurityEvent } = require('./_lib/sentry');

function secretMatches(auth, secret) {
  const a = Buffer.from(String(auth || '')), b = Buffer.from('Bearer ' + secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Condición de orden que evalúa la base: solo se toca una fila cuyo último aviso aplicado no es más nuevo que este.
function patchUrl(base, userId, eventMs) {
  return `${base}/rest/v1/entitlements?user_id=eq.${encodeURIComponent(userId)}&or=(last_event_ms.is.null,last_event_ms.lte.${encodeURIComponent(String(Math.floor(eventMs)))})`;
}

// Devuelve true/false según haya actualizado una fila, o null si la base falló.
async function patchIfNewer(base, headers, userId, eventMs, changes) {
  const r = await fetchWithTimeout(patchUrl(base, userId, eventMs), { method: 'PATCH', headers: Object.assign({}, headers, { Prefer: 'return=representation' }), body: JSON.stringify(changes) }, 8000);
  if (!r.ok) { console.error('revenuecat-webhook: no se pudo guardar el plan (HTTP ' + r.status + ')'); return null; }
  const out = await r.json();
  return Array.isArray(out) && out.length > 0;
}

// Escritura atómica y en orden (dos avisos casi simultáneos no se pisan):
//   1) se actualiza la fila SOLO si el último aviso aplicado no es más nuevo que este;
//   2) si no había fila, se inserta (sin pisar una fila que apareció en el medio);
//   3) si el insert no escribió nada, otro aviso creó la fila justo ahora: se reintenta el paso 1 una vez (si no, un aviso NUEVO se descartaría por error);
//   4) si tampoco así, la fila tiene un aviso más nuevo y este se descarta.
// Devuelve 'applied' | 'stale' | 'gone' (la cuenta ya no existe) | 'fail'.
async function writeRow(base, headers, row) {
  let done = await patchIfNewer(base, headers, row.user_id, row.last_event_ms, row);
  if (done === null) return 'fail';
  if (done) return 'applied';
  const ins = await fetchWithTimeout(`${base}/rest/v1/entitlements?on_conflict=user_id`, {
    method: 'POST',
    headers: Object.assign({}, headers, { Prefer: 'resolution=ignore-duplicates,return=representation' }),
    body: JSON.stringify(row)
  }, 8000);
  // 409 = la cuenta ya no existe (se borró): no hay a quién asignarle el plan y reintentar no sirve
  if (ins.status === 409) return 'gone';
  if (!ins.ok) { console.error('revenuecat-webhook: no se pudo guardar el plan (HTTP ' + ins.status + ')'); return 'fail'; }
  const inserted = await ins.json();
  if (Array.isArray(inserted) && inserted.length) return 'applied';
  done = await patchIfNewer(base, headers, row.user_id, row.last_event_ms, row);
  if (done === null) return 'fail';
  return done ? 'applied' : 'stale';
}

// La compra pasó a otra cuenta. Primero se le da el plan al destino y recién después se le quita al origen: si algo falla en el medio, RevenueCat reintenta y nadie queda sin lo que pagó.
// Solo se mueve lo comprado en una tienda: un plan puesto a mano (source 'manual', ver sql/entitlements_gift_existing.sql) no es una compra y queda donde está.
// Devuelve false si la base falló.
async function moveEntitlement(base, headers, move) {
  const ids = move.from.concat(move.to).map(encodeURIComponent).join(',');
  const r = await fetchWithTimeout(`${base}/rest/v1/entitlements?user_id=in.(${ids})&select=user_id,plan,status,source,product_id,expires_at,last_event_ms`, { headers }, 8000);
  if (!r.ok) { console.error('revenuecat-webhook: no se pudo leer el plan (HTTP ' + r.status + ')'); return false; }
  const rows = await r.json();
  const now = Date.now();
  const until = (row) => (row.expires_at ? Date.parse(row.expires_at) : Infinity);
  const movable = (Array.isArray(rows) ? rows : []).filter((row) => move.from.indexOf(row.user_id) !== -1
    && row.source && row.source !== 'manual'
    && !(Number(row.last_event_ms) > move.eventMs)
    && entitlementFromRow(row, now).active).sort((a, b) => until(b) - until(a));
  if (!movable.length) return true;

  const best = movable[0], target = move.to[0];
  const current = target && rows.find((row) => row.user_id === target);
  const keepsOwn = current && entitlementFromRow(current, now).active && until(current) >= until(best);
  if (target && !keepsOwn) {
    const result = await writeRow(base, headers, { user_id: target, plan: best.plan, status: best.status, source: best.source, product_id: best.product_id, expires_at: best.expires_at, last_event_ms: move.eventMs, updated_at: new Date(now).toISOString() });
    if (result === 'fail') return false;
  }
  for (const row of movable) {
    const done = await patchIfNewer(base, headers, row.user_id, move.eventMs, { status: 'expired', expires_at: new Date(now).toISOString(), last_event_ms: move.eventMs, updated_at: new Date(now).toISOString() });
    if (done === null) return false;
  }
  return true;
}

const handler = withSentry(async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  const secret = process.env.REVENUECAT_WEBHOOK_SECRET;
  if (!secret || !secretMatches(req.headers['authorization'], secret)) {
    await reportSecurityEvent('Webhook de RevenueCat con secreto ausente o incorrecto', { method: req.method }).catch(() => {});
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  const decision = entitlementFromEvent(body && body.event, { allowSandbox: process.env.REVENUECAT_ALLOW_SANDBOX === '1' });
  if (decision.action === 'ignore') { res.status(200).json({ ok: true, ignored: true }); return; }

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  try {
    if (decision.action === 'transfer') {
      if (!(await moveEntitlement(base, headers, decision))) { res.status(500).json({ error: 'Error interno' }); return; }
      res.status(200).json({ ok: true });
      return;
    }
    const result = await writeRow(base, headers, decision.row);
    if (result === 'fail') { res.status(500).json({ error: 'Error interno' }); return; }
    res.status(200).json(result === 'applied' ? { ok: true } : result === 'gone' ? { ok: true, ignored: true } : { ok: true, stale: true });
  } catch (e) {
    await reportError(e, { where: 'revenuecat-webhook' }).catch(() => {});
    console.error('revenuecat-webhook: error al guardar el plan');
    res.status(500).json({ error: 'Error interno' });
  }
});

module.exports = handler;
module.exports.secretMatches = secretMatches;
