const test = require('node:test');
const assert = require('node:assert/strict');
const { buildHuaweiWorkout } = require('../api/_lib/huawei-workout-builder');

const zones = { 1: { min: 100, max: 120 }, 2: { min: 120, max: 140 }, 4: { min: 160, max: 172 } };
const labels = { warmup: 'Calentamiento', cooldown: 'Vuelta a la calma', work: 'Carrera', rest: 'Recuperación' };
const base = { date: '2026-12-22', name: 'Series', typeKey: 'intervals', zone: 4, distKm: 6, durMin: 40, desc: '', warmupMin: 10, cooldownMin: 5 };

test('series: calentamiento, bloque repetido y vuelta a la calma', () => {
  const w = buildHuaweiWorkout({ ...base, interval: { reps: 5, repMeters: 400, recoveryMin: 2 } }, zones, labels);
  assert.equal(w.name, 'Zancada 22/12 Series');
  assert.deepEqual(w.actionCombine.map(c => c.repeatTimes), [1, 5, 1]);
  assert.deepEqual(w.actionCombine[1].actionList.map(a => a.target), [{ name: 'distance', value: 400 }, { name: 'time', value: 120 }]);
  assert.match(w.actionCombine[1].actionList[0].describe, /160-172 bpm/);
});

test('rodaje por distancia; si Huawei la rechaza, va entero por tiempo', () => {
  const day = { ...base, typeKey: 'easy', name: 'Rodaje', zone: 2, interval: null };
  assert.deepEqual(buildHuaweiWorkout(day, zones, labels).actionCombine[1].actionList[0].target, { name: 'distance', value: 6000 });
  const t = buildHuaweiWorkout(day, zones, labels, { timeOnly: true });
  assert.ok(t.actionCombine.every(c => c.actionList.every(a => a.target.name === 'time')));
  assert.equal(t.actionCombine[1].actionList[0].target.value, 2400);
});

test('el envío usa el permiso y la dirección que pide Huawei (healthplan.write, v2)', () => {
  const fs = require('fs'), path = require('path');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const api = fs.readFileSync(path.join(__dirname, '..', 'api', '_lib', 'huawei-plan-sync.js'), 'utf8');
  const scopes = app.match(/const HUAWEI_SCOPES = \[[^\]]*\]/)[0];
  assert.ok(scopes.includes('/healthkit/healthplan.write'));
  assert.ok(!scopes.includes('location.write'));
  assert.ok(api.includes('/healthkit/v2/trainingplan/workouts'));
});

test('la descripción no pasa de 255 caracteres (límite de Huawei) y conserva el rango de pulso', () => {
  const day = { ...base, typeKey: 'easy', zone: 2, interval: null, desc: 'Rodaje suave y cómodo. '.repeat(40) };
  const w = buildHuaweiWorkout(day, zones, labels);
  assert.ok(w.description.length <= 255);
  assert.match(w.description, /… · 120-140 bpm$/);
  const short = buildHuaweiWorkout({ ...day, desc: 'Rodaje suave.' }, zones, labels);
  assert.equal(short.description, 'Rodaje suave. · 120-140 bpm');
});

test('los tramos usan los nombres y límites que admite Huawei, con alerta de pulso; el texto traducido va en la descripción', () => {
  const { buildHuaweiWorkout: build } = require('../api/_lib/huawei-workout-builder');
  const day = { ...base, typeKey: 'intervals', zone: 4, warmupMin: 10, cooldownMin: 5, interval: { reps: 5, repMeters: 30, recoveryMin: 2 } };
  const es = { warmup: 'Calentamiento', work: 'Correr', rest: 'Recuperación', cooldown: 'Vuelta a la calma' };
  const hr = { 1: { min: 30, max: 110 }, 2: { min: 120, max: 140 }, 4: { min: 160, max: 230 } };
  const acts = build(day, hr, es).actionCombine.flatMap(c => c.actionList);
  assert.deepEqual(acts.map(a => a.name), ['Warm up', 'Run', 'Have a rest', 'Relax']);
  assert.match(acts[0].describe, /^Calentamiento/);
  assert.deepEqual(acts[1].target, { name: 'distance', value: 50 });
  assert.deepEqual(acts[1].strength, { name: 'heart rate', valueH: 213, valueL: 160 });
  assert.equal(acts[2].strength.valueL, 38);
  assert.equal(acts[3].strength, undefined);
  // si Huawei rechaza algo, el reintento va sin distancia ni alerta de pulso
  const plain = build(day, hr, es, { timeOnly: true }).actionCombine.flatMap(c => c.actionList);
  assert.ok(plain.every(a => a.target.name === 'time' && !a.strength));
});
