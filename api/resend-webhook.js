// api/resend-webhook.js
//
// Recibe los avisos de Resend (panel: Webhooks) y, cuando un correo rebota, es marcado como spam, falla o es suprimido, lo manda a Sentry para que llegue
// un correo de alerta. Se agrupa por tipo y por día: una alerta por día y por tipo, sin inundar. No se guarda ni se manda ninguna dirección de correo.
//
// Autenticación: firma Svix (ver api/_lib/resend-event.js) con RESEND_WEBHOOK_SECRET (el "Signing Secret" que muestra Resend al crear el webhook).
// Sin secreto configurado, todo se rechaza. Necesita el cuerpo crudo, por eso desactiva el bodyParser.
const { withSentry, reportSecurityEvent, Sentry } = require('./_lib/sentry');
const { verifySignature, summarize } = require('./_lib/resend-event');

function readRaw(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > 200000) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const handler = withSentry(async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  let raw;
  try { raw = await readRaw(req); } catch (e) { res.status(413).json({ error: 'Too large' }); return; }
  if (!verifySignature(raw, req.headers || {}, process.env.RESEND_WEBHOOK_SECRET)) {
    await reportSecurityEvent('resend-webhook: firma inválida o sin configurar', { endpoint: 'resend-webhook' });
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  let event;
  try { event = JSON.parse(raw); } catch (e) { res.status(400).json({ error: 'Bad request' }); return; }
  const s = summarize(event);
  if (s) {
    const day = new Date().toISOString().slice(0, 10);
    Sentry.captureMessage(`Resend: ${s.type}${s.reason ? ' (' + s.reason + ')' : ''}`, { level: 'error', fingerprint: ['resend', s.type, day], tags: { resend_event: s.type } });
    await Sentry.flush(2000).catch(() => {});
  }
  res.status(200).json({ ok: true });
});
handler.config = { api: { bodyParser: false } };
module.exports = handler;
