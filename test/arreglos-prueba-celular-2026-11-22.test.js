// Encontrado en la prueba en el A33 (2026-11-22): la frase de Zonda decía "Tu tramo más rápido fue el 1: 0:01/km" (salto de GPS) y el Historial mostraba "Distancia total 0" con una carrera de 0,2 km.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('un tramo con ritmo imposible (menos de 2:00/km) no se elige como "el más rápido"', () => {
  const a = loadApp();
  const run = { distanceKm: 4.2, durationSec: 1500, splits: [{ km: '1', paceMin: 0.02 }, { km: '2', paceMin: 6.1 }, { km: '3', paceMin: 6.0 }, { km: '4', paceMin: 6.2 }] };
  const h = a.computeRunHighlight(run, []);
  assert.ok(!h || !(h.key === 'hl_fast_km' && h.vars.n === '1'), JSON.stringify(h));
});

test('un tramo claramente más rápido pero humano sí se destaca', () => {
  const a = loadApp();
  const run = { distanceKm: 4.2, durationSec: 1500, splits: [{ km: '1', paceMin: 5.0 }, { km: '2', paceMin: 6.6 }, { km: '3', paceMin: 6.1 }, { km: '4', paceMin: 7.0 }, { km: '5', paceMin: 6.5 }] };
  const h = a.computeRunHighlight(run, []);
  assert.ok(h && h.key === 'hl_fast_km', JSON.stringify(h));
});

test('la distancia total del Historial muestra un decimal hasta 100 km (antes 0,2 km se veía como 0)', () => {
  assert.match(app, /fmtDist\(trTotals\.km, trTotals\.km < 100 \? 1 : 0\)/);   // ahora son los km del período elegido
});

test('los tiempos de menos de una hora se muestran mm:ss (no 00:02:49) en Inicio, Historial y el detalle de la carrera', () => {
  assert.match(app, /home-done-time'\)\.textContent = fmtRunClock\(/);
  assert.match(app, /<span class="mono">\$\{fmtRunClock\(r\.durationSec\)\}<\/span><span class="muted" style="font-size:11px;">\$\{t\('run_time'\)\}/);
  assert.match(app, /tiles\.push\(\[t\('run_time'\), fmtRunClock\(r\.durationSec\)\]\);/);
  const a = loadApp();
  assert.equal(a.fmtRunClock(169), '02:49');
  assert.equal(a.fmtRunClock(3725), '01:02:05');
});

test('humanPaces descarta ritmos imposibles (saltos de GPS) y deja los humanos', () => {
  const a = loadApp();
  assert.equal(JSON.stringify(a.humanPaces([0.02, 5.5, 6.1, 1.2, NaN, 2, 19.9])), JSON.stringify([5.5, 6.1, 2, 19.9]));
  assert.equal(JSON.stringify(a.humanPaces(undefined)), '[]');
});

test('el detalle de la carrera usa humanPaces para "más lento / más rápido"', () => {
  assert.match(app, /const paces = humanPaces\(fullSplitsOnly\(getDisplaySplits\(r\)\)/);
  assert.match(app, /const fullPaces = humanPaces\(fullSplitsOnly\(splits\)/);
});

test('blindaje: un tiempo vacío o dañado se ve 00:00:00 y un trote y caminata dañado no muestra "NaN"', () => {
  const a = loadApp(); a.setLangValue('es');
  for (const v of [NaN, undefined, null, -5, Infinity]) assert.ok(!/NaN|undefined|Infinity/.test(a.fmtTime(v)), String(v));
  assert.equal(a.fmtRunClock(NaN), '00:00');
  a.state.profile = Object.assign(a.state.profile || {}, { trainBy: 'distance', units: 'metric', name: 'T', runnerType: 'new', weeklyKm: 0, currentWeeklyKm: 0 });
  const body = a.planLabelBody({ day: 'wed', typeKey: 'easy', dist: 2, durMin: 20, beginner: true, runWalk: { reps: 5, runSec: null, walkSec: 120 } });
  assert.ok(!/NaN|undefined/.test(body.desc), body.desc);
  const pay = a.watchDayPayload({ day: 'wed', typeKey: 'easy', dist: 2, durMin: 20, beginner: true, runWalk: { reps: 5, runSec: null, walkSec: 120 } }, '2026-12-01');
  assert.equal(pay.interval, null, 'sin bloques con datos dañados');
});
