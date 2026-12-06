// Inspección general: sin restos de guiones largos en Correr, transiciones nuevas con "reducir movimiento" y auditoría del plan por tiempo e híbrido (trote y caminata).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('Correr: la tarjeta de la sesión limpia los guiones largos y el punto de la lista de GPS no es un guion', () => {
  assert.ok(APP.includes('function planLabelBody(d){\n  const out = planLabelBodyRaw(d);'));
  assert.ok(HTML.includes('.gps-status-bullet::before{content:"\u2022";'));
});

test('transiciones nuevas: hojas, pliegues, tarjetas de Historial/Perfil/Plan/Logros y barra de "Casi lo logras", todas apagadas con reducir movimiento', () => {
  assert.match(HTML, /\.overlay\{animation:ovIn \.22s var\(--ease-out\);\}/);
  assert.match(HTML, /\.fold\[open\] > \.fold-body\{animation:foldIn/);
  assert.match(HTML, /#view-history\.active > \.card, #view-perfil\.active > \.card/);
  assert.match(HTML, /@media \(prefers-reduced-motion:reduce\)\{ \.overlay, \.fold\[open\] > \.fold-body[^}]*animation:none !important;/);
});

// Auditoría: en cada día con sesión, lo que se muestra y lo que se manda al reloj tienen que contar la misma historia.
const base = o => Object.assign({ weeklyKm: 30, currentWeeklyKm: 30, weeklyGoalKm: 0, goal: '10k', runnerType: 'active', trainingDays: ['tue', 'thu', 'sat', 'sun'], terrain: 'asfalto', units: 'metric', trainBy: 'distance' }, o || {});
const perfiles = {
  'activo-distancia': base({}),
  'activo-tiempo': base({ trainBy: 'time' }),
  'principiante-tiempo': base({ runnerType: 'new', weeklyKm: 0, currentWeeklyKm: 0, goal: 'start', trainBy: 'time', trainingDays: ['tue', 'thu', 'sun'] }),
  'media-tiempo': base({ goal: '21k', trainBy: 'time', raceDate: '2027-03-14' }),
};
const lunes = n => { const d = new Date('2026-09-07T00:00:00Z'); d.setUTCDate(d.getUTCDate() + (n - 1) * 7); return d.toISOString().slice(0, 10); };
const dia = (ws, i) => { const d = new Date(ws + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); };

test('plan por tiempo (incluye trote y caminata): el total que ve la persona coincide con los pasos del reloj, y las repeticiones también', () => {
  let revisados = 0;
  for (const [nombre, prof] of Object.entries(perfiles)) {
    for (const wk of [1, 2, 3, 5, 8, 12]) {
      const app = loadApp();
      app.state.profile = JSON.parse(JSON.stringify(prof));
      app.state.event = null; app.state.lastEventDate = null;
      const plan = app.generatePlan(app.state.profile, wk, lunes(wk));
      plan.forEach((d, i) => {
        if (!d || !(d.dist > 0) || d.typeKey === 'test') return;
        const pay = app.watchDayPayload(d, dia(lunes(wk), i));
        const st = app.planStepsFromPayload(pay);
        assert.ok(st, nombre + ' s' + wk + ' ' + d.typeKey + ': sin pasos');
        revisados++;
        const works = st.steps.filter(s => s.kind === 'work').length;
        if (d.interval && works) assert.equal(works, d.interval.reps, nombre + ' repeticiones');
        if (d.runWalk && works) assert.equal(works, d.runWalk.reps, nombre + ' trote y caminata');
        if (app.isTimeMode()) {
          assert.ok(!st.steps.some(s => s.meters != null), nombre + ' s' + wk + ' ' + d.typeKey + ': por tiempo no debe haber pasos en metros');
          const total = st.steps.reduce((a, s) => a + (s.sec || 0), 0) / 60;
          assert.ok(Math.abs(total - app.planTotalMinutes(d)) <= 2.6, nombre + ' s' + wk + ' ' + d.typeKey + ': ' + total + ' vs ' + app.planTotalMinutes(d));
        }
        assert.ok(!/undefined|NaN|\[object/.test(String(pay.desc)) && String(pay.desc).trim(), nombre + ' descripción');
      });
    }
  }
  assert.ok(revisados > 60, 'se revisaron pocos días: ' + revisados);
});

test('una carrera hecha justo como el plan puntúa alto y media sesión no pasa de 80', () => {
  for (const prof of [perfiles['activo-distancia'], perfiles['principiante-tiempo']]) {
    for (const wk of [1, 3, 6]) {
      const app = loadApp();
      app.state.profile = JSON.parse(JSON.stringify(prof));
      app.state.event = null;
      const plan = app.generatePlan(app.state.profile, wk, lunes(wk));
      plan.forEach((d, i) => {
        if (!d || !(d.dist > 0) || d.typeKey === 'test' || d.raceDay) return;
        const date = dia(lunes(wk), i), tm = app.isTimeMode(), tot = app.planTotalMinutes(d);
        const full = tm ? { id: 'a', date, distanceKm: tot / 6, durationSec: tot * 60 } : { id: 'a', date, distanceKm: d.dist, durationSec: Math.round(d.dist * 360) };
        const half = tm ? { id: 'b', date, distanceKm: tot / 12, durationSec: tot * 30 } : { id: 'b', date, distanceKm: d.dist / 2, durationSec: Math.round(d.dist * 180) };
        const a = app.scoreRunAgainstPlan(full, d, date), b = app.scoreRunAgainstPlan(half, d, date);
        assert.ok(a && a.score >= 85, d.typeKey + ' completa: ' + (a && a.score));
        assert.ok(b && b.score <= 80, d.typeKey + ' a la mitad: ' + (b && b.score));
      });
    }
  }
});
