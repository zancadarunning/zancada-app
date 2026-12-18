// api/withdrawal.js
//
// "Botón de arrepentimiento" y "Botón de baja de servicio" (Disposición 954/2025): registra el pedido SIN pedir nada más, devuelve el código en el acto
// (pantalla) y lo manda por correo, dentro de las 24 h que exige la norma. Lo atiende una persona (ver el mail a info@zancada.org).
//
// Dos caminos:
//  - Con sesión (la app): el correo es el de la cuenta, verificado por el servidor; no se confía en uno que mande el cliente.
//  - Sin sesión (la página web zancada.org/arrepentimiento): hace falta un correo. Como cualquiera podría escribir el correo de otra persona, hay topes
//    diarios por correo, por IP y global (los mails salen de Resend, con cupo compartido con los de Supabase).
// Guarda lo mínimo en public.withdrawal_requests (sql/withdrawal_requests.sql). No toca datos de salud ni de entrenamiento.

const crypto = require('crypto');
const verifyUser = require('./_lib/verify-user');
const { applyCors, isPreflight } = require('./_lib/cors');
const { withSentry } = require('./_lib/sentry');
const { withinDailyCap } = require('./_lib/daily-cap');
const { fetchWithTimeout } = require('./_lib/fetch-with-timeout');
const W = require('./_lib/withdrawal');

const PER_PERSON_PER_DAY = 3;
const PER_IP_PER_DAY = 15;
const GLOBAL_PER_DAY = 200;
const OWNER_MAIL = 'info@zancada.org';

async function sendMail(apiKey, to, mail) {
  try {
    const r = await fetchWithTimeout('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Zancada <no-reply@zancada.org>', reply_to: OWNER_MAIL, to: [to], subject: mail.subject, text: mail.text })
    }, 8000);
    return r.ok;
  } catch (e) { return false; }
}

const handler = withSentry(async (req, res) => {
  applyCors(req, res);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (isPreflight(req, res)) return;
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const isForm = /application\/x-www-form-urlencoded/i.test(String(req.headers['content-type'] || ''));   // el formulario de la página web (sin scripts) responde con una página
  let body = req.body;
  if (typeof body === 'string') {
    try { body = isForm ? Object.fromEntries(new URLSearchParams(body)) : JSON.parse(body); } catch (e) { body = null; }
  }
  body = body && typeof body === 'object' ? body : {};
  const lang = W.pickLang(body.lang);
  const fail = (status, error, state) => {
    if (isForm) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.status(status).send(W.resultPage({ lang, state: state || 'err' })); }
    else res.status(status).json({ error });
  };
  const kind = W.KINDS.includes(body.kind) ? body.kind : null;
  if (!kind) { fail(400, 'kind'); return; }
  const platform = isForm ? 'web' : W.pickPlatform(body.platform);

  // con sesión: el correo y la cuenta salen del servidor; sin sesión: el correo que escribió la persona
  let email = '', accountId = null;
  if (req.headers['authorization']) {
    const auth = await verifyUser(req);
    if (!auth.ok) { fail(auth.status, auth.error); return; }
    email = W.normalizeEmail(auth.email); accountId = auth.userId;
    if (!email) { fail(400, 'email'); return; }
  } else {
    email = W.normalizeEmail(body.email);
    if (!email) { fail(400, 'email'); return; }
  }

  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'sin-ip';
  const ipId = crypto.createHash('sha256').update(ip).digest('hex');
  const okCaps = (await withinDailyCap(base, headers, 'withdrawal-person', accountId || ('mail:' + email), PER_PERSON_PER_DAY, { failClosed: true }))
    && (await withinDailyCap(base, headers, 'withdrawal-ip', ipId, PER_IP_PER_DAY, { failClosed: true }))
    && (await withinDailyCap(base, headers, 'withdrawal-global', null, GLOBAL_PER_DAY, { failClosed: true }));
  if (!okCaps) { fail(429, 'Too many requests', 'limit'); return; }

  // el código es único; si chocara (casi imposible) se genera otro
  let code = '';
  for (let i = 0; i < 4 && !code; i++) {
    const candidate = W.makeCode(kind, new Date());
    const ins = await fetch(`${base}/rest/v1/withdrawal_requests`, {
      method: 'POST', headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ code: candidate, kind, account_id: accountId, email, platform, lang })
    });
    if (ins.ok) code = candidate;
    else if (ins.status !== 409) { console.error('withdrawal insert failed', ins.status); break; }
  }
  if (!code) { fail(503, 'Could not register the request'); return; }

  const apiKey = process.env.RESEND_API_KEY;
  let emailed = false;
  if (apiKey) {
    const info = { code, kind, email, accountId, platform, lang, when: new Date() };
    emailed = await sendMail(apiKey, email, W.userMail(info));
    await sendMail(apiKey, OWNER_MAIL, W.ownerMail(info));
  }
  if (isForm) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.status(200).send(W.resultPage({ lang, state: 'ok', code, emailed })); return; }
  res.status(200).json({ code, emailed });
});

module.exports = handler;
