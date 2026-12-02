// api/strava-init.js
//
// Genera el "state" firmado que se manda a Strava al empezar la conexión.
// Esto es lo que evita que alguien arme el link de autorización de Strava a
// mano con el user_id de otra persona: sin este endpoint, state=<user_id> se
// mandaba tal cual, sin firmar, y strava-auth.js confiaba en él ciegamente.
//
// Variables de entorno que ya tenés (las mismas de strava-auth.js):
//   SUPABASE_URL
//   SUPABASE_SERVICE_KEY
// Variable de entorno NUEVA que hay que agregar en Vercel:
//   STRAVA_STATE_SECRET   (cualquier string largo y al azar, por ejemplo generado
//                          con `openssl rand -hex 32` desde una terminal, o
//                          cualquier generador de contraseñas largas — no importa
//                          el valor exacto, solo que sea secreto y no se repita
//                          en ningún otro lado)

const crypto = require('crypto');
const verifyUser = require('./_lib/verify-user');
const { userCooldown } = require('./_lib/sync-cooldown');
const { applyCors, isPreflight } = require('./_lib/cors');

const { withSentry, reportError } = require('./_lib/sentry');

module.exports = withSentry(async (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const secret = process.env.STRAVA_STATE_SECRET;
  if (!secret) { console.error('strava-init: falta STRAVA_STATE_SECRET'); res.status(500).json({ error: 'Internal error' }); return; }

  // Verificamos el token contra Supabase Auth: el state solo puede
  // generarse para el usuario que realmente inició sesión, nunca para un
  // user_id que venga suelto del cliente.
  const auth = await verifyUser(req);
  if (!auth.ok) { res.status(auth.status).json({ error: auth.error }); return; }
  const userId = auth.userId;
  // tope de frecuencia: sin esto una cuenta podia pedir states sin limite y usarlos para golpear el intercambio de codigo con la marca
  if (!(await userCooldown(userId, 'strava-init', 5000))) { res.status(429).json({ error: 'Too many requests' }); return; }

  try {
    const timestamp = Date.now().toString();
    const payload = `${userId}.${timestamp}`;
    const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const state = `${payload}.${signature}`;

    res.status(200).json({ state });
  } catch (err) {
    console.error('strava-init error', err);
    await reportError(err, { endpoint: 'strava-init' });
    res.status(500).json({ error: 'Internal error' });
  }
});

// Al sacar Strava (STRAVA_SUNSET=1) este endpoint deja de hacer nada: ver api/_lib/strava-sunset.js
module.exports = require('./_lib/strava-sunset').guardStravaSunset(module.exports, 'gone');
