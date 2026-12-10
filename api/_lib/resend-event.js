// api/_lib/resend-event.js
//
// Verificación de la firma de los avisos de Resend (webhooks) y qué eventos valen una alerta. Resend firma con Svix: header svix-signature con una o más
// firmas "v1,<base64>" de HMAC-SHA256 sobre "<svix-id>.<svix-timestamp>.<cuerpo crudo>", con la clave que Resend entrega como "whsec_<base64>".
const crypto = require('crypto');

const TOLERANCE_SEC = 300;
// Eventos que significan "un correo NO llegó o hay un problema de reputación". Los demás (enviado, entregado, abierto...) se ignoran.
const ALERT_TYPES = ['email.bounced', 'email.complained', 'email.failed', 'email.suppressed'];

function verifySignature(rawBody, headers, secret, nowSec) {
  if (!secret || typeof rawBody !== 'string') return false;
  const id = headers['svix-id'], ts = headers['svix-timestamp'], sigs = headers['svix-signature'];
  if (!id || !ts || !sigs) return false;
  const t = parseInt(ts, 10);
  const now = Number.isFinite(nowSec) ? nowSec : Math.floor(Date.now() / 1000);
  if (!Number.isFinite(t) || Math.abs(now - t) > TOLERANCE_SEC) return false;
  let key;
  try { key = Buffer.from(String(secret).replace(/^whsec_/, ''), 'base64'); } catch (e) { return false; }
  if (!key.length) return false;
  const expected = crypto.createHmac('sha256', key).update(`${id}.${ts}.${rawBody}`).digest();
  for (const part of String(sigs).split(' ')) {
    const [ver, b64] = part.split(',');
    if (ver !== 'v1' || !b64) continue;
    const got = Buffer.from(b64, 'base64');
    if (got.length === expected.length && crypto.timingSafeEqual(got, expected)) return true;
  }
  return false;
}

// Resumen sin datos de personas (nada de correos ni nombres): solo el tipo y el motivo.
function summarize(event) {
  if (!event || typeof event.type !== 'string' || !ALERT_TYPES.includes(event.type)) return null;
  const d = event.data || {};
  const b = d.bounce || {};
  const reason = [b.type, b.subType].filter(x => typeof x === 'string').join('/') || (typeof d.reason === 'string' ? d.reason.slice(0, 80) : '');
  return { type: event.type, reason: reason.slice(0, 120) };
}

module.exports = { verifySignature, summarize, ALERT_TYPES, TOLERANCE_SEC };
