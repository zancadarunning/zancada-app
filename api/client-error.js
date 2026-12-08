// api/client-error.js — recibe los fallos de la app (js/error-report.js) y los pasa a Sentry.
//
// Exige sesión (así nadie de afuera puede gastar la cuota de Sentry), tiene un tope diario por cuenta y otro global, y vuelve a limpiar todo lo que llega.
// La sesión se usa solo para el tope: a Sentry no va quién es la persona.
const verifyUser = require('./_lib/verify-user');
const { applyCors, isPreflight } = require('./_lib/cors');
const { withSentry, reportClientError } = require('./_lib/sentry');
const { withinDailyCap } = require('./_lib/daily-cap');
const { clean } = require('../js/error-report.js');

const PER_USER_PER_DAY = 10;
const GLOBAL_PER_DAY = 200;
const FRAME = /^(app\.js|(js|locales|vendor)\/[\w.-]+\.js):\d{1,7}:\d{1,7}$/;
const SCREEN = /^view-[a-z-]{1,30}$/;
const VERSION = /^\d{4}-\d{2}-\d{2}T[\d:.]{5,15}Z$/;
const PLATFORMS = ['android', 'ios', 'web'];

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  const auth = await verifyUser(req);
  if (!auth.ok) { res.status(auth.status).json({ error: auth.error }); return; }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const message = typeof body.message === 'string' ? clean(body.message).trim() : '';
  if (!message) { res.status(400).json({ error: 'Empty message' }); return; }

  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  if (!(await withinDailyCap(base, headers, 'client-error', auth.userId, PER_USER_PER_DAY, { failClosed: true }))
    || !(await withinDailyCap(base, headers, 'client-error-global', null, GLOBAL_PER_DAY, { failClosed: true }))) {
    res.status(429).json({ error: 'Too many requests' });
    return;
  }

  await reportClientError({
    message,
    stack: (Array.isArray(body.stack) ? body.stack : []).filter((f) => typeof f === 'string' && FRAME.test(f)).slice(0, 8),
    screen: SCREEN.test(body.screen) ? body.screen : '',
    version: VERSION.test(body.version) ? body.version : '',
    platform: PLATFORMS.includes(body.platform) ? body.platform : 'web'
  });
  res.status(200).json({ ok: true });
});
