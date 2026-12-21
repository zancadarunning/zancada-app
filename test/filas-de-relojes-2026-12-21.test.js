const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const APP = read('app.js');

test('al refrescar las conexiones se repintan las filas de todas las marcas', () => {
  const i = APP.indexOf('async function refreshDeviceConnections(){');
  assert.match(APP.slice(i, APP.indexOf('async function updateStravaStatusDisplay')), /refreshDeviceRows\(\)/);
  const j = APP.indexOf('function refreshDeviceRows(){');
  const body = APP.slice(j, APP.indexOf('function openDevicesOverlay'));
  for (const b of ['Strava', 'Polar', 'Wahoo', 'Coros', 'Suunto', 'Huawei', 'Garmin', 'HealthConnect']) assert.ok(body.includes(`update${b}StatusDisplay`), b);
});

test('todas las marcas vuelven a la app por el mismo camino', () => {
  for (const f of ['strava-auth', 'polar-auth', 'wahoo-auth', 'coros-auth', 'suunto-auth', 'huawei-auth', 'garmin-callback']) assert.match(read(`api/${f}.js`), /withOAuthLink\(linkAccount/, f);
});
