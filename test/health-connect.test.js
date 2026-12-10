// Health Connect: recorrido GPS, pausas, parciales, datos extra y completado de carreras ya importadas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));

// 3 km en 18 min de movimiento (6:00/km); con pause=true hay además 2 min quieto entre el segundo 540 y el 660.
function exercise({ pause = false, route = true } = {}) {
  const shift = s => (pause && s > 540 ? s + 120 : s);
  const ex = {
    id: 'abc-1', startTime: '2026-11-20T10:00:00Z', durationSec: pause ? 1200 : 1080, distanceMeters: 3000,
    avgHr: 150, maxHr: 170, avgCadence: 172.4, avgPower: 240.6, maxPower: 410, calories: 230, title: 'Rodaje <b>suave</b>',
    deviceMaker: 'Amazfit', deviceModel: 'GTR 4', originPackage: 'com.huami.watch.hmwatchmanager',
    pauses: pause ? [[540, 660]] : [], routeState: route ? 'ok' : 'none',
    distT: [], distM: [], hrT: [], hrBpm: [], cadT: [], cadV: [], rT: [], rLat: [], rLon: [], rAlt: []
  };
  for (let s = 30; s <= 1080; s += 30) {
    ex.distT.push(shift(s)); ex.distM.push(Math.round(s * 3000 / 1080));
    ex.hrT.push(shift(s)); ex.hrBpm.push(s <= 360 ? 140 : s <= 720 ? 150 : 160);
    ex.cadT.push(shift(s)); ex.cadV.push(172);
  }
  if (route) for (let s = 0; s <= 1080; s += 10) {
    ex.rT.push(shift(s)); ex.rLat.push(-35.6 + s * 0.000025); ex.rLon.push(-63.75); ex.rAlt.push(100 + s / 54);
  }
  return ex;
}

test('con recorrido: mapa, parciales con pulso y cadencia, y los datos extra', () => {
  const app = loadApp();
  const run = plain(app.healthConnectExerciseToRun(exercise()));
  assert.equal(run.points.length, 109);
  assert.deepEqual(Object.keys(run.points[0]).sort(), ['alt', 'lat', 'lon', 't']);
  assert.equal(run.splits.length, 3);
  assert.deepEqual(run.splits.map(s => s.km), [1, 2, 3]);
  run.splits.forEach(s => { assert.ok(Math.abs(s.paceMin - 6) < 0.05, String(s.paceMin)); assert.equal(s.avgCadence, 172); });
  assert.ok(run.splits[0].avgHr < run.splits[2].avgHr);
  assert.equal(run.avgPower, 241); assert.equal(run.maxPower, 410);
  assert.equal(run.device, 'Amazfit GTR 4');
  assert.doesNotMatch(run.name, /[<>]/);
  assert.ok(run.elevationGain > 0 && run.elevationLoss === 0);
  assert.equal(run.aiExcluded, undefined);
  assert.equal(run.routeAsk, undefined);
});

test('las pausas no cuentan como tiempo ni como distancia en línea recta', () => {
  const app = loadApp();
  const run = plain(app.healthConnectExerciseToRun(exercise({ pause: true })));
  assert.equal(run.durationSec, 1080);
  assert.equal(run.points.filter(p => p.gap).length, 1);
  assert.equal(run.points[run.points.length - 1].t, 1080);
  run.splits.forEach(s => assert.ok(Math.abs(s.paceMin - 6) < 0.15, String(s.paceMin)));
});

test('sin recorrido igual hay parciales; si hay que pedirlo, queda anotado', () => {
  const app = loadApp();
  const none = plain(app.healthConnectExerciseToRun(exercise({ route: false })));
  assert.deepEqual(none.points, []); assert.equal(none.splits.length, 3); assert.equal(none.routeAsk, undefined);
  const ask = plain(app.healthConnectExerciseToRun(Object.assign(exercise({ route: false, pause: true }), { routeState: 'consent' })));
  assert.equal(ask.routeAsk, true); assert.deepEqual(ask.hcPauses, [[540, 660]]);
});

test('datos rotos de otra app: se descartan sin romper nada', () => {
  const app = loadApp();
  const bad = exercise();
  bad.rLat = bad.rLat.map(() => 999); bad.pauses = [[0, 1079], 'x', [5, 2]]; bad.avgPower = 1e9; bad.deviceModel = { a: 1 }; bad.title = 42;
  const run = plain(app.healthConnectExerciseToRun(bad));
  assert.deepEqual(run.points, []); assert.equal(run.durationSec, 1080);
  assert.equal(run.avgPower, null); assert.equal(run.device, null); assert.equal(run.name, null);
  const unsorted = exercise(); unsorted.rT[5] = 0;
  assert.deepEqual(plain(app.healthConnectExerciseToRun(unsorted)).points, []);
});

test('marcas que no permiten IA siguen excluidas aunque lleguen por Health Connect', () => {
  const app = loadApp();
  for (const pkg of ['com.strava', 'com.garmin.android.apps.connectmobile', 'fi.polar.polarflow', 'com.wahoofitness.bolt', 'com.huawei.health']) {
    const run = app.healthConnectExerciseToRun(Object.assign(exercise(), { originPackage: pkg }));
    assert.equal(run.aiExcluded, true, pkg);
    assert.equal(app.isRestrictedRun(run), true, pkg);
  }
});

test('completar una carrera ya importada: agrega lo que falta una sola vez (sin bucle de guardado)', () => {
  const app = loadApp();
  const old = { id: 'healthconnect_abc-1', healthConnectId: 'abc-1', name: null, distanceKm: 3, durationSec: 1080, elevationGain: 0, elevationLoss: null, points: [], splits: [], series: null, source: 'healthconnect' };
  assert.equal(app.hcEnrichRun(old, exercise()), true);
  assert.equal(old.points.length, 109); assert.equal(old.splits.length, 3); assert.equal(old.device, 'Amazfit GTR 4');
  assert.equal(app.hcEnrichRun(old, exercise()), false);
  // versión liviana: el recorrido y las series ya están guardados aparte
  const lean = Object.assign(plain(old), { points: [], series: undefined, trkN: 109, trkS: true });
  assert.equal(app.hcEnrichRun(lean, exercise()), false);
  assert.equal(lean.series, undefined); assert.equal(lean.points.length, 0);
  const waiting = Object.assign(plain(old), { points: [] });
  const consent = Object.assign(exercise({ route: false }), { routeState: 'consent' });
  assert.equal(app.hcEnrichRun(waiting, consent), true);
  assert.equal(app.hcEnrichRun(waiting, consent), false);
});

test('Android declara los permisos que la app usa y el recorrido no se pide en el diálogo común', () => {
  const manifest = read('mobile/android/app/src/main/AndroidManifest.xml');
  for (const p of ['EXERCISE', 'DISTANCE', 'HEART_RATE', 'ELEVATION_GAINED', 'TOTAL_CALORIES_BURNED', 'STEPS', 'ACTIVE_CALORIES_BURNED', 'SPEED', 'POWER', 'EXERCISE_ROUTES'])
    assert.ok(manifest.includes('"android.permission.health.READ_' + p + '"'), p);
  assert.doesNotMatch(manifest, /permission\.health\.(WRITE_|READ_SLEEP|READ_WEIGHT)/);
  const kt = read('mobile/android/app/src/main/java/org/zancada/app/HealthConnectBridgePlugin.kt');
  assert.match(kt, /fun requestRoute\(/);
  assert.match(kt, /ExerciseRouteRequestContract/);
});

test('si Health Connect revocó los permisos, el plugin lo avisa en vez de fallar en silencio', () => {
  const kt = read('mobile/android/app/src/main/java/org/zancada/app/HealthConnectBridgePlugin.kt');
  assert.match(kt, /permissionsLost/);
  assert.match(kt, /Log\.e\("ZancadaHC"/);
  assert.ok(kt.indexOf('containsAll(requiredPermissions)') < kt.indexOf('hc.readRecords('), 'se comprueba antes de leer');
});

test('Health Connect: al conectar durante el alta la fila del reloj pasa a "Conectado" y avisa', () => {
  const src = read('app.js');
  const fn = src.slice(src.indexOf('async function connectHealthConnect()'), src.indexOf('let hcAutoSyncAt'));
  assert.match(fn, /refreshObConnectRows\(\)/, 'sin esto la fila del alta seguía diciendo "Conectar" y parecía que no pasó nada');
  assert.match(fn, /showToast\(t\('perfil_strava_connected'\)\)/);
  assert.ok(fn.indexOf('refreshObConnectRows()') > fn.indexOf('state.healthConnectConnected = true'), 'se refresca después de marcarlo como conectado');
});

test('Health Connect también se sincroniza al abrir la app desde cero (enterApp)', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
  const enter = src.slice(src.indexOf('function enterApp()'), src.indexOf('function enterApp()') + 6000);
  assert.ok(/autoSyncHealthConnect\(\)/.test(enter), 'enterApp llama a autoSyncHealthConnect');
});

test('Enter en los campos de código y contraseña no confirma mientras el teclado está componiendo texto (IME)', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(/codeInput\.addEventListener\('keydown', e=>\{ if\(e\.key === 'Enter' && !e\.isComposing && e\.keyCode !== 229/.test(src));
  assert.ok(/pwInput\.addEventListener\('keydown', e=>\{ if\(e\.key === 'Enter' && !e\.isComposing && e\.keyCode !== 229/.test(src));
});
