// api/suunto-init.js
//
// Mismo rol que strava-init.js/polar-init.js: genera el "state" firmado que
// se manda a Suunto al empezar la conexión.
//
// Variables de entorno que ya tenés:
//   SUPABASE_URL
//   SUPABASE_SERVICE_KEY
// Variables NUEVAS que hay que agregar en Vercel:
//   SUUNTO_CLIENT_ID
//   SUUNTO_CLIENT_SECRET
//   SUUNTO_SUBSCRIPTION_KEY  (clave de suscripción de API Zone)
//   SUUNTO_NOTIFICATION_SECRET  (el "notification secret" del perfil de API Zone, firma del webhook)
//   SUUNTO_STATE_SECRET   (cualquier string largo al azar, uno nuevo -- no
//                          reuses el de Strava/Polar/Wahoo)

const crypto = require('crypto');
const verifyUser = require('./_lib/verify-user');
const { userCooldown } = require('./_lib/sync-cooldown');
const { applyCors, isPreflight } = require('./_lib/cors');

const { withSentry, reportError } = require('./_lib/sentry');

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const secret = process.env.SUUNTO_STATE_SECRET;
  if (!secret) { console.error('suunto-init: falta SUUNTO_STATE_SECRET'); res.status(500).json({ error: 'Internal error' }); return; }

  const auth = await verifyUser(req);
  if (!auth.ok) { res.status(auth.status).json({ error: auth.error }); return; }
  const userId = auth.userId;
  // tope de frecuencia: sin esto una cuenta podia pedir states sin limite y usarlos para golpear el intercambio de codigo con la marca
  if (!(await userCooldown(userId, 'suunto-init', 5000))) { res.status(429).json({ error: 'Too many requests' }); return; }

  try {
    const timestamp = Date.now().toString();
    const payload = `${userId}.${timestamp}`;
    const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const state = `${payload}.${signature}`;

    // clientId no es un secreto (viaja en la URL de autorización que ve el navegador): se manda
    // desde acá para no tener que copiarlo a mano dentro de app.js.
    res.status(200).json({ state, clientId: process.env.SUUNTO_CLIENT_ID || null });
  } catch (err) {
    console.error('suunto-init error', err);
    await reportError(err, { endpoint: 'suunto-init' });
    res.status(500).json({ error: 'Internal error' });
  }
});
