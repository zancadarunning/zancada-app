// Zonda: el contexto incluye los días de fuerza y movilidad (opcional) y no lleva voseo en el texto que se le manda a la IA.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').split(String.fromCharCode(13)).join('');

function ready(app, o) {
  app.state.profile = Object.assign({
    name: 'Prueba', weeklyKm: 30, weeklyGoalKm: 0, goal: '10k', runnerType: 'active', trainingDays: ['tue', 'thu', 'sat'],
    terrain: 'asfalto', units: 'metric', trainBy: 'distance', birth: null, weight: null, height: null, hrKnown: false, hrMax: 190, hrZones: app.computeZones(190),
  }, o || {});
  app.state.weekNumber = 3;
  app.state.weekStart = app.getMondayISO(new Date());
  app.state.runs = []; app.state.shoes = []; app.state.painLog = []; app.state.event = null; app.state.chat = [];
  app.state.plan = app.generatePlan(app.state.profile, 3);
}

test('con fuerza activada, Zonda sabe los días de fuerza y que no son descanso total', () => {
  const app = loadApp();
  ready(app, { strengthOn: true });
  const ctx = app.buildContext();
  assert.match(ctx, /Fuerza y movilidad \(opcional, aparte del plan de carrera/);
  assert.match(ctx, /no es de descanso total/);
});

test('sin fuerza activada, el contexto no menciona fuerza', () => {
  const app = loadApp();
  ready(app, { strengthOn: false });
  assert.ok(!app.buildContext().includes('Fuerza y movilidad (opcional'));
});

test('el texto que se le manda a Zonda no trae voseo', () => {
  assert.ok(!SRC.includes('Tenelas en cuenta'));
  assert.ok(!SRC.includes('ofrecele ajustar'));
  assert.ok(SRC.includes('Tenlas en cuenta al sugerir ejercicios'));
});
