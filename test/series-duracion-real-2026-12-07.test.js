// test/series-duracion-real-2026-12-07.test.js
//
// Series por distancia: la duración cuenta los trotes de recuperación y, con un límite de minutos por sesión, se quitan repeticiones hasta que entre.

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./support/load-app');

function setup(profile) {
  const app = loadApp();
  app.state.onboarded = true;
  app.state.profile = { name: 'Prueba', units: 'metric', trainBy: 'distance', goal: '10k', runnerType: 'active', currentWeeklyKm: 25, weeklyKm: 25, trainingDays: ['tue', 'thu', 'sat', 'sun'], createdAt: '2020-01-01', terrain: 'asfalto', ...profile };
  app.state.weekStart = app.getMondayISO(new Date());
  app.state.plan = [];
  return app;
}
function intervalDays(app) {
  const out = [];
  for (let w = 1; w <= 16; w++) for (const d of app.generatePlan(app.state.profile, w)) if (d.typeKey === 'intervals' && d.interval) out.push(d);
  assert.ok(out.length > 0, 'tiene que haber series');
  return out;
}
const mainMin = (app, d) => d.interval.reps * (d.interval.repMeters / 1000 * app.estimateBasePaceMinPerKm(app.state.profile) + d.interval.recoveryMin);

test('la duración de las series incluye las recuperaciones', () => {
  const app = setup({});
  const d = { typeKey: 'intervals', dist: 4.8, interval: { reps: 12, repMeters: 400, recoveryMin: 2 } };
  const expected = Math.round((4.8 * app.estimateBasePaceMinPerKm(app.state.profile) + 24) / 5) * 5;
  assert.equal(app.planDurationMin(d), expected);
});

test('también cuando la sesión ya quedó con el texto fijo (suavizada o cambiada)', () => {
  const app = setup({});
  const d = { typeKey: 'intervals', dist: 4.8, interval: { reps: 12, repMeters: 400, recoveryMin: 2 } };
  const before = app.planDurationMin(d);
  app.freezeDayText(d);
  assert.equal(d.interval, undefined);
  assert.equal(app.planDurationMin(d), before);
});

test('un rodaje y las cuestas siguen calculando como antes', () => {
  const app = setup({});
  const pace = app.estimateBasePaceMinPerKm(app.state.profile);
  for (const typeKey of ['easy', 'hills']) {
    const d = { typeKey, dist: 5, interval: typeKey === 'hills' ? { reps: 8, repMeters: 300 } : undefined };
    assert.equal(app.planDurationMin(d), Math.round(5 * pace / 5) * 5, typeKey);
  }
});

for (const min of [40, 45, 60]) {
  test(`con ${min} minutos por sesión las series entran (o quedan en 4 repeticiones)`, () => {
    const app = setup({ availableMinPerSession: min });
    for (const d of intervalDays(app)) {
      assert.ok(d.interval.reps === 4 || 15 + mainMin(app, d) <= min + 0.01, `${d.interval.reps} x ${d.interval.repMeters} no entra`);
      assert.equal(d.dist, app.intervalActualKm(d.interval));
    }
  });
}

test('con muy poco tiempo no baja de 4 repeticiones', () => {
  const app = setup({ availableMinPerSession: 20 });
  for (const d of intervalDays(app)) assert.equal(d.interval.reps, 4);
});

test('sin límite de minutos las repeticiones no cambian', () => {
  const free = intervalDays(setup({})).map(d => d.interval.reps);
  const wide = intervalDays(setup({ availableMinPerSession: 300 })).map(d => d.interval.reps);
  assert.deepEqual(wide, free);
});

test('cambiar la meta semanal no vuelve a pasarse del límite', () => {
  const app = setup({ availableMinPerSession: 45 });
  const days = [{ day: 'sun', typeKey: 'intervals', dist: 2.4, interval: { reps: 6, repMeters: 400, recoveryMin: 2 } }];
  app.scaleDayAmount(days[0], 2, true);
  const out = app.fitIntervalsToTime(days, app.state.profile);
  assert.equal(out[0].interval.reps, 6);
});
