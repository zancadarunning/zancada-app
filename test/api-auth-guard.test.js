// Ningún endpoint de api/ puede quedar abierto por descuido: cada archivo tiene que autenticar de alguna de las formas conocidas.
// Si agregás un endpoint nuevo y este test falla, ES A PROPÓSITO: o usa verifyUser (sesión), requireCronSecret (crons), una firma de
// webhook, o se suma acá a una lista con el motivo escrito.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'api');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
const src = f => fs.readFileSync(path.join(dir, f), 'utf8');

// Abiertos a propósito, con la defensa que tienen en lugar de la sesión:
const PUBLIC = {
  'strava-auth.js': /verifyState/,      // vuelta del OAuth: el "state" lo firmó nuestro servidor
  'polar-auth.js': /verifyState/,
  'wahoo-auth.js': /verifyState/,
  'huawei-auth.js': /verifyState/,
  'suunto-auth.js': /verifyState/,
  'coros-auth.js': /verifyState/,
  'garmin-callback.js': /verifyState/,           // vuelta del OAuth de Garmin: el state lo firmó nuestro servidor
  'garmin-webhook.js': /GARMIN_WEBHOOK_SECRET/,  // avisos de Garmin (no firman): secreto en la dirección, comparado en tiempo constante
  'strava-webhook.js': /STRAVA_WEBHOOK_SECRET/,  // avisos de Strava: secreto en la URL + subscription_id
  'suunto-webhook.js': /signatureMatches/,        // avisos de Suunto: firma HMAC del cuerpo
  'revenuecat-webhook.js': /REVENUECAT_WEBHOOK_SECRET/,   // avisos de RevenueCat (el plan de pago): secreto en el header Authorization, tiempo constante
  'resend-webhook.js': /verifySignature/,         // avisos de Resend (rebotes): firma Svix del cuerpo con RESEND_WEBHOOK_SECRET
  'health.js': /status: 'ok'/,                     // chequeo de vida para el monitoreo: sin datos y sin tocar la base
  'app-version.js': /const CONFIG = \{/            // versión mínima de la app nativa: público, sin datos de nadie ni base
};
const SESSION = /verifyUser\(/;
const CRON = /requireCronSecret\(/;

for (const f of files) {
  test(`api/${f}: exige autenticación`, () => {
    const s = src(f);
    if (PUBLIC[f]) {
      assert.match(s, PUBLIC[f], `${f} es público a propósito pero perdió su defensa`);
      return;
    }
    assert.ok(SESSION.test(s) || CRON.test(s), `${f} no llama a verifyUser ni a requireCronSecret: quedaría abierto a cualquiera`);
  });
}

test('los endpoints de cron comparan el secreto en tiempo constante', () => {
  const s = fs.readFileSync(path.join(dir, '_lib', 'require-cron-secret.js'), 'utf8');
  assert.match(s, /timingSafeEqual/);
});

test('ningún endpoint devuelve el mensaje interno de un error al cliente', () => {
  for (const f of files) {
    const s = src(f);
    assert.doesNotMatch(s, /res\.status\(500\)\.json\(\{\s*error:\s*(err|e|error)\.message/, `${f} filtra err.message`);
  }
});
