// test/motor-plan-revision-2026-12-07.test.js
//
// Fallos del motor del plan encontrados en la revisión del 2026-12-07.

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./support/load-app');

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const rest = day => ({ day, typeKey: 'rest', dist: 0 });
const week = byDay => DAYS.map(day => byDay[day] ? { day, ...byDay[day] } : rest(day));

function setup(profile, plan) {
  const app = loadApp();
  app.state.onboarded = true;
  app.state.profile = { name: 'Prueba', units: 'metric', trainBy: 'distance', goal: '10k', runnerType: 'active', currentWeeklyKm: 30, weeklyKm: 30, trainingDays: ['tue', 'thu', 'sun'], createdAt: '2020-01-01', terrain: 'asfalto', ...profile };
  app.state.weekStart = app.getMondayISO(new Date());
  app.state.plan = plan || week({});
  app.state.chat = [];
  return app;
}

test('subir el volumen un 10 % no convierte 1,4 km en 2 km', () => {
  const app = setup({}, week({ sun: { typeKey: 'easy', dist: 1.4, zone: 2 } }));
  app.applyVolumeAdjust({ porcentaje: 10 });
  assert.equal(app.state.plan[6].dist, 1.5);
});

test('subir el volumen de la semana que viene respeta el decimal', () => {
  const app = setup({}, week({}));
  const before = app.getNextWeekPlan().plan.filter(d => d.dist > 0);
  app.applyVolumeAdjust({ porcentaje: 10, semana: 'siguiente' });
  const after = app.getNextWeekPlan().plan;
  const plain = before.filter(d => !['intervals', 'hills', 'fartlek'].includes(d.typeKey));
  assert.ok(plain.length > 0);
  for (const d of plain) assert.equal(after.find(x => x.day === d.day).dist, Math.round(d.dist * 1.1 * 10) / 10, d.day);
});

for (const extra of [{ duracion_min: 40 }, { distancia_km: 5 }]) {
  test('plan por tiempo: una sesión agregada en un día de descanso va al reloj por tiempo (' + Object.keys(extra)[0] + ')', () => {
    const app = setup({ trainBy: 'time' });
    app.applyPlanChange({ dia: 'sun', tipo: 'Rodaje', tipo_categoria: 'easy', descripcion: 'Suave', ...extra });
    assert.equal(app.watchDayPayload(app.state.plan[6], '2030-01-06').timeBased, true);
  });
}

test('plan por tiempo: una sesión agregada la semana que viene va al reloj por tiempo', () => {
  const app = setup({ trainBy: 'time', trainingDays: ['tue', 'thu'] });
  app.applyPlanChange({ semana: 'siguiente', dia: 'sun', tipo: 'Rodaje', tipo_categoria: 'easy', descripcion: 'Suave', duracion_min: 40 });
  const d = app.getNextWeekPlan().plan.find(x => x.day === 'sun');
  assert.equal(app.watchDayPayload(d, '2030-01-06').timeBased, true);
});

const DAY_MS = 864e5;
function withBreak(app) {
  const last = Date.now() - 21 * DAY_MS;
  app.state.runs = [0, 3, 6, 9, 12].map((n, i) => ({ id: 'r' + i, date: new Date(last - n * DAY_MS).toISOString(), distanceKm: 8, durationSec: 2880 }));
  app.state.breakAdjLastRunMs = last - 100 * DAY_MS;   // de una pausa anterior
  app.state.breakAdjFactor = 0.8;
}

test('el plan de regreso borra el descuento de una pausa anterior (si no, se descuenta dos veces)', () => {
  const app = setup({});
  withBreak(app);
  assert.ok(app.returnCardInfo(), 'la tarjeta de regreso tiene que estar disponible');
  app.applyReturnPlan();
  assert.equal(app.state.breakAdjFactor, null);
});

test('el regreso después de una molestia también lo borra', () => {
  const app = setup({});
  withBreak(app);
  app.applyPainReturn({}, 20);
  assert.equal(app.state.breakAdjFactor, null);
});

const START = '2030-03-04';   // lunes
const neighbours = (raceDate, byDay) => {
  const app = setup({});
  app.state.event = { name: 'Carrera', date: raceDate, distanceKm: 10 };
  return app.applyEventRaceNeighbors(week(byDay), app.state.profile, START);
};

test('carrera un lunes: el sábado de tirada larga y el domingo de series anteriores se suavizan', () => {
  const out = neighbours('2030-03-11', { sat: { typeKey: 'long', dist: 16 }, sun: { typeKey: 'intervals', dist: 7 } });
  assert.equal(out[5].typeKey, 'easy');
  assert.equal(out[6].typeKey, 'easy');
});

test('carrera un martes: la tirada larga del domingo anterior se suaviza; las series se quedan', () => {
  assert.equal(neighbours('2030-03-12', { sun: { typeKey: 'long', dist: 16 } })[6].typeKey, 'easy');
  assert.equal(neighbours('2030-03-12', { sun: { typeKey: 'intervals', dist: 7 } })[6].typeKey, 'intervals');
});

test('una carrera más lejana no toca la semana', () => {
  assert.equal(neighbours('2030-03-13', { sun: { typeKey: 'long', dist: 16 } })[6].typeKey, 'long');
});

test('series por tiempo: al escalar, los minutos salen de las repeticiones que quedan', () => {
  const app = setup({ trainBy: 'time' });
  const d = { day: 'tue', typeKey: 'intervals', dist: 3.5, durMin: 21, timeBased: true, interval: { reps: 6, repSec: 120, recSec: 90, timeBased: true, recoveryMin: 1.5, repMeters: 350 } };
  app.scaleDayAmount(d, 1.1, true);
  assert.equal(d.interval.reps, 7);
  assert.equal(d.durMin, Math.round(7 * 210 / 60));
});

test('fartlek por tiempo: lo mismo', () => {
  const app = setup({ trainBy: 'time' });
  const d = { day: 'tue', typeKey: 'fartlek', dist: 4, durMin: 27, timeBased: true, interval: { reps: 6, workMin: 3, restMin: 1.5 } };
  app.scaleDayAmount(d, 1.1, true);
  assert.equal(d.interval.reps, 7);
  assert.equal(d.durMin, Math.round(7 * 4.5));
});

test('hacer las series como están indicadas (con calentamiento y trotes de recuperación) no resta puntos por pasarse', () => {
  const app = setup({});
  const d = { day: 'tue', typeKey: 'intervals', dist: 2.4, zone: 4, interval: { reps: 12, repMeters: 200, recoveryMin: 1 } };
  const easyPace = app.estimateBasePaceMinPerKm(app.state.profile) * 1.1;
  const km = 2.4 + (15 + 12) / easyPace;
  const sc = app.scoreRunAgainstPlan({ distanceKm: km, durationSec: km * 360 }, d, null);
  assert.equal(sc.score, 100);
});
