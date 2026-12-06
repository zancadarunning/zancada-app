// Tendencias: 1 semana, 1 mes y 6 meses; los totales y la imagen para compartir son los del período elegido. Imágenes sin la pista de atletismo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').split(String.fromCharCode(13)).join('');

const iso = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const diasAtras = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d.toISOString(); };

test('rangos: 1 semana (7 barras), 1 mes (30 barras) y 6 meses (6 barras); solo se aceptan esos tres', () => {
  const app = loadApp();
  app.state.runs = [];
  assert.equal(app.computeTrendSeries('1w').length, 7);
  assert.equal(app.computeTrendSeries('1m').length, 30);
  assert.equal(app.computeTrendSeries('6m').length, 6);
  assert.ok(APP.includes("['1w','1m','6m'].map(k=>"));
  assert.ok(APP.includes("if(r !== '1w' && r !== '1m' && r !== '6m') return;"));
  assert.ok(!/'14d'|'8w'/.test(APP));
});

test('totales del período: kilómetros, carreras y tiempo de lo que cae dentro del rango', () => {
  const app = loadApp();
  app.state.runs = [
    { id: 1, date: diasAtras(2), distanceKm: 5, durationSec: 1800 },
    { id: 2, date: diasAtras(10), distanceKm: 10, durationSec: 3600 },
    { id: 3, date: diasAtras(60), distanceKm: 20, durationSec: 7200 },
  ];
  const w = app.trendTotals('1w'), m = app.trendTotals('1m'), s6 = app.trendTotals('6m');
  assert.deepEqual([w.km, w.runs, w.sec], [5, 1, 1800]);
  assert.deepEqual([m.km, m.runs, m.sec], [15, 2, 5400]);
  assert.ok(s6.km >= 15 && s6.runs >= 2);
  // el período anterior de la misma longitud (para la comparación)
  const p = app.trendPeriodKm('1w');
  assert.equal(p.cur, 5);
});

test('Compartir de Tendencias crea la imagen del rango elegido (no la de la semana actual) y las imágenes ya no dibujan la pista', () => {
  assert.ok(APP.includes('data-on-click="shareTrendImage()"'));
  assert.ok(APP.includes('async function shareTrendImage(){') && APP.includes('buildTrendShareImageBlob(trendRange)'));
  assert.ok(APP.includes("t('trend_range_' + range).toUpperCase()"));
  assert.ok(!APP.includes('drawTrackEmblem'));
});

test('con 1 mes solo se rotula una de cada 5 barras', () => {
  assert.ok(APP.includes("(trendRange === '1m' && i % 5 !== 4) ? '' : x.day"));
});

test('la imagen de Tendencias lleva solo el período, los kilómetros y el tiempo (sin barras ni número de carreras)', () => {
  const i = APP.indexOf('function buildTrendShareImageBlob(range){');
  const cuerpo = APP.slice(i, APP.indexOf('async function shareWeeklyRecapImage(){'));
  assert.ok(cuerpo.includes('fmtDist(tot.km') && cuerpo.includes('fmtTime(tot.sec)') && cuerpo.includes("t('run_time')"));
  assert.ok(!cuerpo.includes('computeTrendSeries') && !cuerpo.includes('tot.runs') && !cuerpo.includes('hist_total_runs'));
});
