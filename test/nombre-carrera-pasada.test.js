// El nombre de una carrera (evento) se conserva cuando pasa el día: el Plan de esa semana y el Historial siguen diciendo "Under Armour 15K"
// en vez de "Carrera extra" / el nombre genérico del reloj ("Carrera (exterior)").
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./support/load-app');

const iso = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fresh = () => { const app = loadApp(); app.state.profile = { units: 'metric' }; app.state.event = null; app.state.events = []; app.state.pastEvents = []; app.state.lastEventDate = null; app.state.runs = []; return app; };
const run = (n, km, extra) => Object.assign({ id: 'r' + n + km, date: iso(n) + 'T10:30:00', distanceKm: km, durationSec: Math.round(km * 400), name: 'Carrera (exterior)' }, extra || {});

test('autoClearPastEvent archiva la carrera que pasó (nombre, fecha y distancia) y no duplica', () => {
  const app = fresh();
  app.state.events = [{ name: 'Under Armour 15K', date: iso(-5), type: 'ruta', distanceKm: 15 }, { name: 'Próxima', date: iso(20), type: 'ruta', distanceKm: 10 }];
  app.syncPrimaryEvent();
  app.autoClearPastEvent();
  assert.equal(app.state.pastEvents.length, 1);
  assert.equal(app.state.pastEvents[0].name, 'Under Armour 15K');
  assert.equal(app.state.pastEvents[0].distanceKm, 15);
  app.archivePastEvents([{ name: 'Under Armour 15K', date: iso(-5), type: 'ruta', distanceKm: 15 }]);
  assert.equal(app.state.pastEvents.length, 1, 'misma fecha y nombre: no se repite');
  assert.equal(app.eventForDate(iso(-5)).name, 'Under Armour 15K');
  assert.equal(app.eventForDate(iso(-4)), null);
});

test('el archivo guarda solo las últimas 40 carreras', () => {
  const app = fresh();
  const many = Array.from({ length: 50 }, (_, i) => ({ name: 'C' + i, date: iso(-100 + i), type: 'ruta', distanceKm: 10 }));
  app.archivePastEvents(many);
  assert.equal(app.state.pastEvents.length, 40);
  assert.equal(app.state.pastEvents[39].name, 'C49', 'quedan las más recientes');
});

test('raceNameForRun: la salida de ese día con distancia parecida lleva el nombre de la carrera', () => {
  const app = fresh();
  app.state.pastEvents = [{ name: 'Under Armour 15K', date: iso(-5), type: 'ruta', distanceKm: 15 }];
  assert.equal(app.raceNameForRun(run(-5, 15.1)), 'Under Armour 15K');
  assert.equal(app.raceNameForRun(run(-5, 5)), '', 'un trote corto el mismo día no es la carrera');
  assert.equal(app.raceNameForRun(run(-6, 15.1)), '', 'otro día');
});

test('runTitle: el nombre puesto por el corredor manda; si no, el de la carrera; si no, el del reloj', () => {
  const app = fresh();
  app.state.pastEvents = [{ name: 'Under Armour 15K', date: iso(-5), type: 'ruta', distanceKm: 15 }];
  assert.equal(app.runTitle(run(-5, 15.1)), 'Under Armour 15K');
  assert.equal(app.runTitle(run(-5, 15.1, { name: 'Mi 15K', nameCustom: true })), 'Mi 15K');
  assert.equal(app.runTitle(run(-9, 8)), 'Carrera (exterior)');
  assert.equal(app.runTitle({}), '');
});

test('runHeadlineName: título de la tarjeta del Historial (nombre propio o de la carrera; el del reloj no)', () => {
  const app = fresh();
  app.state.pastEvents = [{ name: 'Under Armour 15K', date: iso(-5), type: 'ruta', distanceKm: 15 }];
  assert.equal(app.runHeadlineName(run(-5, 15.1)), 'Under Armour 15K');
  assert.equal(app.runHeadlineName(run(-9, 8, { name: 'Salida larga', nameCustom: true })), 'Salida larga');
  assert.ok(!app.runHeadlineName(run(-9, 8)), 'sin carrera ni nombre propio no hay título');
});
