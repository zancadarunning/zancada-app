// Principiante por distancia con trote y caminata: los minutos que se mandan al reloj y que usa la guía en vivo son los de los tramos, no una estimación por ritmo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').split(String.fromCharCode(13)).join('');

const perfil = { weeklyKm: 0, currentWeeklyKm: 0, weeklyGoalKm: 0, goal: 'start', runnerType: 'new', trainingDays: ['tue', 'thu', 'sun'], terrain: 'asfalto', units: 'metric', trainBy: 'distance' };
const lunes = n => { const d = new Date('2026-09-07T00:00:00Z'); d.setUTCDate(d.getUTCDate() + (n - 1) * 7); return d.toISOString().slice(0, 10); };

test('por distancia: planDurationMin y la duración que va al reloj son los minutos de los tramos de trote y caminata', () => {
  let vistos = 0;
  for (const wk of [1, 2, 3]) {
    const app = loadApp();
    app.state.profile = JSON.parse(JSON.stringify(perfil));
    app.state.event = null; app.state.lastEventDate = null;
    const plan = app.generatePlan(app.state.profile, wk, lunes(wk));
    plan.forEach((d, i) => {
      if (!d || !d.runWalk) return;
      vistos++;
      const esperado = Math.round(d.runWalk.reps * (d.runWalk.runSec + d.runWalk.walkSec) / 60);
      assert.equal(app.planDurationMin(d), esperado, 'semana ' + wk + ' ' + d.typeKey);
      const dt = new Date(lunes(wk) + 'T00:00:00Z'); dt.setUTCDate(dt.getUTCDate() + i);
      assert.equal(app.watchDayPayload(d, dt.toISOString().slice(0, 10)).durMin, esperado);
    });
  }
  assert.ok(vistos >= 3, 'no se encontraron sesiones de trote y caminata: ' + vistos);
});

test('la guía en vivo recibe los minutos del trote y caminata cuando el plan no trae durMin', () => {
  assert.ok(APP.includes('targetDurMin:today.durMin || runWalkMinutes(today.runWalk) || undefined'));
  const app = loadApp();
  assert.equal(app.runWalkMinutes(null), 0);
  assert.equal(app.runWalkMinutes({ reps: 7, runSec: 60, walkSec: 120 }), 21);
});

test('una sesión sin trote y caminata sigue estimando los minutos por ritmo', () => {
  const app = loadApp();
  app.state.profile = JSON.parse(JSON.stringify(Object.assign({}, perfil, { runnerType: 'active', currentWeeklyKm: 30, weeklyKm: 30 })));
  assert.equal(app.planDurationMin({ dist: 5, typeKey: 'easy' }, app.state.profile), app.planDurationMin({ dist: 5, typeKey: 'easy', runWalk: null }, app.state.profile));
  assert.ok(app.planDurationMin({ dist: 5, typeKey: 'easy' }, app.state.profile) >= 5);
});
