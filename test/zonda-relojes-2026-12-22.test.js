const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').replace(/\r\n/g, '\n');

const start = SRC.indexOf('function coachWatchInfo(){');
const code = SRC.slice(start, SRC.indexOf('\nfunction buildCoachSystem(ctx){'));
const info = platform => new Function('window', 't', code + '\nreturn coachWatchInfo();')(platform === 'web' ? {} : { Capacitor: { getPlatform: () => platform } }, key => '[' + key + ']');
const receiveOnly = text => text.split('\n').find(l => l.startsWith('- No reciben'));

test('Zonda distingue envío automático, manual y sin envío', () => {
  const t = info('ios');
  assert.match(t, /automáticamente[^\n]*Garmin, COROS, Suunto y Wahoo/);
  assert.match(t, /Huawei: [^\n]*a mano/);
  assert.match(t, /\[watch_steps_huawei_1\] \[watch_steps_huawei_2\]/);
  assert.match(receiveOnly(t), /Polar/);
});

test('las conexiones sin envío dependen de la plataforma', () => {
  assert.match(receiveOnly(info('web')), /Strava/);
  assert.doesNotMatch(info('ios'), /Strava|Health Connect/);
  assert.match(receiveOnly(info('android')), /Health Connect/);
  assert.doesNotMatch(info('android'), /Strava/);
});

test('el prompt del coach incluye los relojes', () => {
  assert.ok(SRC.slice(SRC.indexOf('function buildCoachSystem(ctx){')).includes('${coachWatchInfo()}'));
});
