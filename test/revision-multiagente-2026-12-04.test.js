// Hallazgos de la revisión multi-agente del 2026-12-04 que quedaron corregidos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');

const root = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('cronómetro: llamarlo varias veces por segundo no pierde tiempo (antes a 2 fixes por segundo se perdía la mitad)', () => {
  const app = loadApp();
  app.setCurrentUserId('user-de-prueba');
  const start = Date.now();
  app.setTracker({ startedAt: start, points: [], distanceKm: 0, hrLog: [], lastAnnouncedKm: 0, elapsedSec: 0, lastSavedSec: 0, running: true, autoPaused: false, lastTickAt: start });
  const realNow = Date.now;
  try {
    // 10 s reales con una llamada cada 500 ms
    for (let i = 1; i <= 20; i++) { Date.now = () => start + i * 500; app.tickRunTimer(); }
  } finally { Date.now = realNow; }
  assert.equal(app.getTracker().elapsedSec, 10);
});

test('refreshStateFromServer une el respaldo pendiente con el estado del servidor en vez de pisarlo', () => {
  assert.match(APP, /async function mergePendingIntoServerState\(data\)/);
  assert.match(APP, /hasPendingBackup\(\) && await mergePendingIntoServerState\(data\)/);
});

test('no se ofrece recargar la app por un conflicto remoto con una carrera en curso', () => {
  assert.match(APP, /async function checkForRemoteConflict\(\)\{[\s\S]{0,260}tracker\.running\) return;/);
});

test('Health Connect: la misma actividad escrita por dos apps en una tanda no se importa dos veces', () => {
  assert.match(APP, /arr\.slice\(0, i\)\.some\(o=>isLikelyDuplicateOfExistingRun\(/);
  const app = loadApp();
  const a = new Date().toISOString();
  const dup = app.isLikelyDuplicateOfExistingRun(a, 10, [{ date: a, distanceKm: 10, durationSec: 3000 }], 3010);
  assert.equal(dup, true);
});

test('las páginas legales no aceptan claves heredadas como idioma (?lang=constructor)', () => {
  for (const f of ['legal-privacy.js', 'legal-terms.js']) {
    const src = fs.readFileSync(path.join(root, 'js', f), 'utf8');
    assert.ok(!/ L\[q\]\)/.test(src), f);
    assert.match(src, /hasOwnProperty\.call\(L, q\)/);
  }
});

test('el español de la app no usa voseo ni "acá"', () => {
  const src = fs.readFileSync(path.join(root, 'locales', 'es.js'), 'utf8').split('\n').filter(l => !l.startsWith('//')).join('\n');
  for (const w of ['activalo', 'Medilo', 'Actualizalo', 'elegilo', 'Grabalo', 'Activala', 'salteaste', 'salteé']) assert.ok(!src.includes(w), w);
  assert.ok(!/(^|[^A-Za-zá-ú])[Aa]cá(?![A-Za-zá-ú])/.test(src), 'queda "acá"');
  assert.ok(!fs.readFileSync(path.join(root, 'api', 'chat.js'), 'utf8').includes('Activalo'));
});

test('el aviso de Sincronizar y el botón de quitar deporte usan t() en los seis idiomas', () => {
  for (const lang of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const s = fs.readFileSync(path.join(root, 'locales', lang + '.js'), 'utf8');
    for (const k of ['plan_sync_none_connected', 'plan_sync_error', 'plan_sync_nothing_new', 'sport_remove']) assert.match(s, new RegExp(k + ':"[^"]+"'), lang + ' ' + k);
  }
  assert.ok(!APP.includes("'No encontramos actividades nuevas.'"));
  assert.match(APP, /class="sport-chip-x" role="button" aria-label="\$\{t\('sport_remove'\)\}"/);
});

test('imperial: guardar Metas sin tocar la meta semanal conserva el valor en km (antes 30 km pasaba a 29,93)', () => {
  assert.match(APP, /weeklyGoalInput === fmtDistRaw\(state\.profile\.weeklyGoalKm, 1\)\) \? state\.profile\.weeklyGoalKm : parseDistInput\(weeklyGoalInput\)/);
});

test('las semanas del recap y de la tendencia se arman por calendario local (el cambio de horario de verano no salta una semana)', () => {
  assert.ok(!APP.includes('getMondayISO(new Date(Date.now() - k * 7 * 864e5))'));
  assert.equal((APP.match(/addDaysToIsoLocal\(getMondayISO\(new Date\(\)\), -7 \* k\)/g) || []).length, 2);
});
