// api/watch-cleanup-cron.js
//
// Cron diario: corta las conexiones de relojes de las suscripciones pagas vencidas hace más de 30 días (ver api/_lib/lapsed-watches.js).
// APAGADO hasta el lanzamiento: hacen falta PAYWALL_ENFORCE=1 y REVENUECAT_SECRET_KEY en Vercel.

const requireCronSecret = require('./_lib/require-cron-secret');
const { runCleanup } = require('./_lib/lapsed-watches');
const { withCron, reportError } = require('./_lib/sentry');

module.exports = withCron('watch-cleanup-cron', '30 5 * * *', async (req, res) => {
  if (!(await requireCronSecret(req))) return res.status(401).json({ error: 'Unauthorized' });
  if (process.env.PAYWALL_ENFORCE !== '1' || !process.env.REVENUECAT_SECRET_KEY) return res.status(200).json({ skipped: 'off' });

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  try {
    res.status(200).json(await runCleanup(base, { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }));
  } catch (err) {
    console.error('watch-cleanup-cron error', err);
    await reportError(err, { endpoint: 'watch-cleanup-cron' });
    res.status(500).json({ error: 'Internal error' });
  }
});
