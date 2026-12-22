// El texto de las sesiones por tiempo redondeaba a minutos enteros ("2 min") cuando el reloj contaba 1:30. Texto, reloj y guía de la app deben decir lo mismo.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./support/load-app');

const zones = { 1:{min:130,max:143}, 2:{min:144,max:157}, 3:{min:158,max:170}, 4:{min:171,max:184}, 5:{min:185,max:197} };
function app(){
  const a = loadApp(); a.setLangValue('es');
  a.state.profile = { trainBy:'time', units:'metric', name:'T', runnerType:'some', weeklyKm:25, currentWeeklyKm:25, age:30, weight:70, height:175, hrZones:zones, goal:'10k', terrain:'road' };
  return a;
}
const day = (typeKey, interval) => ({ day:'wed', typeKey, zone:4, dist:5, durMin:45, timeBased:true, interval });

test('fartlek: la recuperación de 1 min 30 se escribe así y es la que recibe el reloj', () => {
  const a = app();
  const d = day('fartlek', { reps:7, workMin:3, restMin:1.5 });
  assert.match(a.planLabel(d).desc, /7 repeticiones de 3 min fuerte.*con 1 min 30 seg de trote/);
});

test('pasadas y cuestas: el texto y el reloj dan los mismos segundos, en múltiplos de 15', () => {
  const a = app();
  for (const [typeKey, interval] of [['intervals', { reps:12, repMeters:400, recoveryMin:2 }], ['hills', { reps:10, repMeters:250 }]]) {
    const pay = a.watchDayPayload(day(typeKey, interval), '2027-01-06');
    assert.equal(pay.repSec % 15, 0, typeKey);
    const m = Math.floor(pay.repSec / 60), s = pay.repSec % 60;
    const esperado = s ? `${m} min ${s} seg` : `${m} min`;
    assert.ok(pay.desc.includes(`de ${esperado} fuerte`) || pay.desc.includes(`unos ${esperado} fuerte`), `${typeKey}: ${esperado} / ${pay.desc}`);
  }
});
