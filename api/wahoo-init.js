// api/wahoo-init.js
//
// Mismo rol que strava-init.js/polar-init.js: genera el "state" firmado que
// se manda a Wahoo al empezar la conexión.
//
// Variables de entorno que ya tenés:
//   SUPABASE_URL
//   SUPABASE_SERVICE_KEY
// Variables NUEVAS que hay que agregar en Vercel:
//   WAHOO_CLIENT_ID
//   WAHOO_CLIENT_SECRET
//   WAHOO_STATE_SECRET   (cualquier string largo al azar, uno nuevo -- no
//                          reuses el de Strava/Polar)

const crypto = require('crypto');
const verifyUser = require('./_lib/verify-user');
const { userCooldown } = require('./_lib/sync-cooldown');
const { applyCors, isPreflight } = require('./_lib/cors');

const { withSentry, reportError } = require('./_lib/sentry');

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  // Con el cobro prendido no se aceptan conexiones nuevas de Wahoo hasta tener su permiso para cobrar (sección 7 de su acuerdo).
  if (process.env.PAYWALL_ENFORCE === '1') { res.status(403).json({ error: 'brand_unavailable' }); return; }

  const secret = process.env.WAHOO_STATE_SECRET;
  if (!secret) { console.error('wahoo-init: falta WAHOO_STATE_SECRET'); res.status(500).json({ error: 'Internal error' }); return; }

  const auth = await verifyUser(req);
  if (!auth.ok) { res.status(auth.status).json({ error: auth.error }); return; }
  const userId = auth.userId;
  // tope de frecuencia: sin esto una cuenta podia pedir states sin limite y usarlos para golpear el intercambio de codigo con la marca
  if (!(await userCooldown(userId, 'wahoo-init', 5000))) { res.status(429).json({ error: 'Too many requests' }); return; }

  try {
    const timestamp = Date.now().toString();
    const payload = `${userId}.${timestamp}`;
    const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const state = `${payload}.${signature}`;

    res.status(200).json({ state });
  } catch (err) {
    console.error('wahoo-init error', err);
    await reportError(err, { endpoint: 'wahoo-init' });
    res.status(500).json({ error: 'Internal error' });
  }
});
