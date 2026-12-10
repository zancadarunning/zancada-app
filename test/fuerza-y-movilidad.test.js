// Fuerza y movilidad: dos sesiones cortas por semana, puestas en días libres, con rutinas que cambian cada 4 semanas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');
const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];
const IDS = ['sq1', 'sq2', 'sq3', 'hi1', 'hi2', 'hi3', 'sl1', 'sl2', 'sl3', 'gl1', 'gl2', 'gl3', 'ca1', 'ca2', 'ca3', 'co1', 'co2', 'co3'];
const UI = ['str_title', 'str_intro', 'str_enable', 'str_disable', 'str_session_n', 'str_minutes', 'str_warmup', 'str_after_run', 'str_progress', 'str_per_side', 'str_secs', 'str_drag_hint', 'str_rotation', 'str_drop_no'];

const day = (typeKey, dist) => ({ typeKey, dist: dist == null ? (typeKey === 'rest' ? 0 : 6) : dist });
const WEEK = [day('easy'), day('rest'), day('intervals'), day('rest'), day('easy'), day('rest'), day('long', 12)];

test('cada sesión tiene exactamente 6 ejercicios, uno por patrón, con series que suben y bajan en el bloque', () => {
  const app = loadApp();
  const sets = [0, 1, 2, 3].map(w => {
    const iso = new Date(Date.UTC(2026, 0, 5 + 7 * w)).toISOString().slice(0, 10);
    const s = app.strengthSession(iso, 0, false);
    assert.equal(s.exercises.length, 6);
    return s.exercises[0].sets;
  });
  assert.equal(new Set(sets).size > 1, true, 'las series cambian dentro del bloque');
  assert.ok(sets.every(n => n >= 2 && n <= 3));
});

test('las dos sesiones de la semana son distintas y los ejercicios cambian al pasar al bloque siguiente', () => {
  const app = loadApp();
  const a = app.strengthSession('2026-01-05', 0, false).exercises.map(e => e.id).join();
  const b = app.strengthSession('2026-01-05', 1, false).exercises.map(e => e.id).join();
  assert.notEqual(a, b);
  const sameBlock = app.strengthSession('2026-01-12', 0, false).exercises.map(e => e.id).join();
  assert.equal(a, sameBlock, 'dentro del bloque de 4 semanas la rutina se mantiene');
  const next = app.strengthSession('2026-02-02', 0, false).exercises.map(e => e.id).join();
  assert.notEqual(a, next, 'cada 4 semanas cambian');
  const all = new Set();
  for (let w = 0; w < 12; w++) app.strengthSession(new Date(Date.UTC(2026, 0, 5 + 7 * w)).toISOString().slice(0, 10), 0, false).exercises.forEach(e => all.add(e.id));
  IDS.forEach(id => assert.ok(all.has(id), id + ' aparece en el ciclo de 12 semanas'));
});

test('quien empieza hace como mucho 2 series', () => {
  const app = loadApp();
  for (let w = 0; w < 8; w++) {
    const iso = new Date(Date.UTC(2026, 0, 5 + 7 * w)).toISOString().slice(0, 10);
    assert.ok(app.strengthSession(iso, 0, true).exercises.every(e => e.sets <= 2));
  }
});

test('los días de fuerza van en días libres, no seguidos y nunca el día antes de una sesión dura', () => {
  const app = loadApp();
  const days = app.strengthPickDays(WEEK, 2, []);
  assert.ok(days.length >= 1 && days.length <= 2);
  days.forEach(i => {
    assert.ok(!(WEEK[i].dist > 0) || WEEK[i].typeKey === 'easy');
    assert.ok(!['intervals', 'long', 'tempo', 'hills', 'fartlek', 'progression', 'test'].includes((WEEK[i + 1] || {}).typeKey), 'no el día antes de una sesión dura: ' + i);
  });
  if (days.length === 2) assert.ok(days[1] - days[0] >= 2);
  assert.ok(!days.includes(1), 'el lunes siguiente... el día antes del martes de series no se usa');
});

test('con una semana llena solo se usan días libres y con la semana de carrera no se pone nada', () => {
  const app = loadApp();
  const full = [day('easy'), day('easy'), day('rest'), day('easy'), day('tempo'), day('rest'), day('long', 14)];
  assert.ok(app.strengthPickDays(full, 2, []).length >= 1);
  assert.equal(app.strengthPickDays(WEEK, 0, []).length, 0);
  const hard = [day('intervals'), day('tempo'), day('long'), day('hills'), day('fartlek'), day('progression'), day('long')];
  assert.equal(app.strengthPickDays(hard, 2, []).length, 0);
  assert.ok(!app.strengthPickDays(WEEK, 2, [3, 5]).some(i => [3, 5].includes(i)), 'respeta los días bloqueados (carrera cargada)');
});

test('todo está en la pantalla del Plan con manejadores sin código en línea y la lista se arma sola', () => {
  assert.ok(APP.includes("buildDayListHtml(wd) + buildStrengthSectionHtml(wd)"));
  ['enableStrength', 'disableStrength', 'toggleStrengthExercise', 'toggleStrengthDay', 'moveStrengthDayTo', 'initStrengthDrag', 'strengthCanDrop'].forEach(f => assert.ok(APP.includes('function ' + f + '('), f));
  assert.ok(/\.str-card\{/.test(HTML));
  assert.ok(APP.includes('state.strengthLog'));
});

test('el registro se guarda en el estado y se normaliza al cargar', () => {
  assert.ok(APP.includes("'readinessLog','strengthLog'") || /\['plan','runs','shoes','chat','painLog','readinessLog',\s*'strengthLog'\]/.test(APP));
});

test('los textos de la pantalla y de los 18 ejercicios existen en los 6 idiomas', () => {
  for (const l of LANGS) {
    const s = read('locales/' + l + '.js');
    UI.forEach(k => assert.ok(s.includes(k + ':"'), l + ' ' + k));
    IDS.forEach(id => { assert.ok(s.includes('ex_' + id + ':"'), l + ' ex_' + id); assert.ok(s.includes('exh_' + id + ':"'), l + ' exh_' + id); });
  }
});

test('la fuerza aparece dentro de la semana: mancuerna en el día y, al tocarlo, "Ver ejercicios" que despliega la lista', () => {
  assert.ok(APP.includes('strengthDayMap(wd)') && APP.includes('str-icon'), 'la fila del día lleva la mancuerna');
  assert.ok(APP.includes('buildStrengthSheetCardHtml(wd, strE)'), 'la hoja del día lleva la tarjeta');
  assert.ok(!APP.includes("buildDayListHtml(wd) + buildStrengthSectionHtml(wd)") || APP.includes('buildStrengthSectionHtml(wd)'));
  for (const l of LANGS) {
    const s = read('locales/' + l + '.js');
    assert.ok(s.includes('str_view:"') && s.includes('str_hide:"'), l);
  }
  assert.ok(/\.str-icon\{/.test(HTML));
});

test('Inicio muestra una fila "Hoy: fuerza y movilidad" solo si hoy toca, y lleva a los ejercicios del día', () => {
  assert.ok(HTML.includes('id="home-strength-card"'));
  assert.ok(APP.includes('function renderHomeStrength(') && APP.includes('renderHomeStrength();'));
  assert.ok(APP.includes('function openTodayStrength(') && APP.includes('openSessionSheet(todayIdx)'));
  assert.ok(!/onclick=/i.test(APP.slice(APP.indexOf('function renderHomeStrength('), APP.indexOf('function openTodayStrength('))), 'sin manejadores en línea');
  for (const l of LANGS) assert.ok(read('locales/' + l + '.js').includes('str_today:"'), l);
});

test('los días de fuerza guardados se limitan a las últimas 12 semanas', () => {
  assert.ok(APP.includes('ks.length > 12') && APP.includes('delete state.strengthDays[k]'));
});

test('la fuerza NUNCA cae en un día con carrera: solo en días libres', () => {
  const app = loadApp();
  const weeks = [WEEK,
    [day('easy'), day('easy'), day('rest'), day('easy'), day('easy'), day('rest'), day('rest')],
    [day('rest'), day('easy'), day('rest'), day('runwalk'), day('rest'), day('continuous'), day('rest')],
    [day('easy'), day('easy'), day('easy'), day('easy'), day('easy'), day('easy'), day('easy')]];
  weeks.forEach(w => [1, 2].forEach(n => app.strengthPickDays(w, n, []).forEach(i => assert.ok(!(w[i].dist > 0), 'cayó en un día con carrera: ' + i))));
  assert.equal(app.strengthPickDays(weeks[3], 2, []).length, 0, 'sin días libres no hay fuerza');
  // un plan por tiempo (sin km pero con minutos) tampoco cuenta como día libre
  const byTime = [{ typeKey: 'easy', dist: 0, durMin: 40 }, day('rest'), { typeKey: 'easy', dist: 0, durMin: 40 }, day('rest'), { typeKey: 'rest', dist: 0 }, { typeKey: 'rest', dist: 0 }, { typeKey: 'rest', dist: 0 }];
  assert.ok(!app.strengthPickDays(byTime, 2, []).some(i => i === 0 || i === 2));
});

test('arrastrar la mancuerna: solo a un día libre, no pegado a la otra sesión, y se quita el botón "Cambiar de día"', () => {
  const app = loadApp();
  const st = app.getState();
  const ws = '2026-01-05';
  const rests = Array.from({ length: 7 }, () => day('rest'));
  const wd = { exists: true, mode: 'current', weekStart: ws, plan: rests };
  st.strengthDays = { [ws]: [0] };
  assert.equal(app.strengthCanDrop(wd, 0, 6), true, 'a un día libre lejano sí');
  assert.equal(app.strengthCanDrop(wd, 0, 0), false, 'sobre sí misma no');
  const withRun = rests.slice(); withRun[6] = day('easy');
  assert.equal(app.strengthCanDrop(Object.assign({}, wd, { plan: withRun }), 0, 6), false, 'a un día con carrera no');
  st.strengthDays = { [ws]: [0, 4] };
  assert.equal(app.strengthCanDrop(wd, 0, 5), false, 'pegada a la otra sesión de fuerza no');
  assert.equal(app.strengthCanDrop(Object.assign({}, wd, { mode: 'future' }), 0, 6), false, 'solo en la semana actual');
  assert.ok(!APP.includes('str_move_day') && !APP.includes('moveStrengthDay('), 'el botón y su función ya no existen');
  for (const l of LANGS) assert.ok(!read('locales/' + l + '.js').includes('str_move_day'), l);
  assert.ok(APP.includes('data-str-from') && APP.includes('function initStrengthDrag('));
});

test('al mover una carrera sobre el día de fuerza, la fuerza se re-elige de hoy en adelante (no en un día que ya pasó) y puede ser hoy', () => {
  const app = loadApp();
  // jueves (3) = hoy, ya libre; viernes (4) = la carrera movida (sesión dura); miércoles (2) ya pasó
  const w = [day('rest'), day('rest'), day('rest'), day('rest'), day('tempo'), day('rest'), day('rest')];
  const old = app.strengthPickDays(w, 1, [0, 1, 2]);
  assert.ok(!old.includes(3), 'la regla estricta no deja hoy (el día antes de una sesión dura)');
  assert.equal(JSON.stringify(app.strengthPickDays(w, 1, [0, 1, 2], true)), "[3]", 'relajada, hoy es el elegido');
  assert.ok(/pastIdx/.test(APP) && /strengthPickDays\(wd\.plan, maxDays, blk, true\)/.test(APP), 'strengthDaysFor bloquea días pasados y afloja la regla');
});
