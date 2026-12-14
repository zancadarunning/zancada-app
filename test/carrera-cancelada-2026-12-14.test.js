// Al parar una carrera demasiado corta (se descarta), la pantalla de carrera en curso debe ocultarse: si no, volvía a aparecer abajo de Correr como pausada.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('closeSummary: la rama de carrera demasiado corta oculta runActive y la guía antes de mostrar runIdle', () => {
  const i = APP.indexOf('async function closeSummary(){');
  const branch = APP.slice(i, APP.indexOf('const shoeId', i));
  const a = branch.indexOf("document.getElementById('runActive').style.display='none'");
  const b = branch.indexOf("document.getElementById('runIdle').style.display='block'");
  assert.ok(a > 0 && b > a, 'runActive se oculta antes de mostrar runIdle');
  assert.ok(branch.includes("workout-guide-card"));
});

test('la tira semanal del Plan ya no existe', () => {
  const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(!APP.includes('renderPlanWeekStrip') && !HTML.includes('plan-week-strip'));
});
