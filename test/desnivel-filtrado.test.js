// Desnivel de las carreras que llegan de los relojes y de Strava: mismo filtro que las carreras grabadas en la app (alisado de 5 puntos + umbral de 3 m).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { elevationGainLoss } = require('../api/_lib/elevation');
const { loadApp } = require('./support/load-app');

test('un recorrido plano con ruido de GPS (±1 m) ya no suma decenas de metros de subida y de bajada', () => {
  const alts = [];
  for (let i = 0; i < 3000; i++) alts.push(20 + (i % 2 === 0 ? 1 : -1) * (1 + (i % 7) * 0.1));   // oscila ~±1-1,6 m alrededor de 20 m
  const raw = alts.reduce((acc, v, i) => (i && v > alts[i - 1] ? acc + (v - alts[i - 1]) : acc), 0);
  const f = elevationGainLoss(alts);
  assert.ok(raw > 1000, 'la suma cruda del ruido era enorme: ' + Math.round(raw));
  assert.equal(Math.round(f.gain), 0);
  assert.equal(Math.round(f.loss), 0);
});

test('una subida real de 30 m con ruido encima se mide cerca de 30 m, y la bajada simétrica también', () => {
  const alts = [];
  for (let i = 0; i <= 300; i++) alts.push(10 + Math.min(i, 150) * 0.2 - Math.max(0, i - 150) * 0.2 + ((i * 7) % 5 - 2) * 0.4);
  const f = elevationGainLoss(alts);
  assert.ok(f.gain > 25 && f.gain < 36, 'subida ' + f.gain);
  assert.ok(f.loss > 25 && f.loss < 36, 'bajada ' + f.loss);
});

test('mismo resultado que el cálculo de las carreras grabadas en la app, y entradas raras no rompen', () => {
  const app = loadApp();
  const alts = [];
  for (let i = 0; i < 400; i++) alts.push(50 + 12 * Math.sin(i / 25) + ((i * 13) % 7 - 3) * 0.5);
  const a = app.elevationGainLoss(alts), b = elevationGainLoss(alts);
  assert.ok(Math.abs(a.gain - b.gain) < 1e-9 && Math.abs(a.loss - b.loss) < 1e-9);
  assert.equal(elevationGainLoss(null), null);
  assert.equal(elevationGainLoss([5]), null);
  assert.deepEqual(elevationGainLoss([null, 'x', NaN, 10, 10]), { gain: 0, loss: 0 });
});

test('Strava y los archivos FIT usan ese filtro para los totales y para cada parcial', () => {
  for (const f of ['api/_lib/strava-activity-helpers.js', 'api/_lib/fit-activity-helpers.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(src.includes("require('./elevation')"), f + ' importa el filtro');
    assert.ok(src.includes('elevationGainLoss(altArr.slice(fromIdx, toIdx + 1))'), f + ' filtra cada parcial');
    assert.ok(src.includes('const eg = elevationGainLoss(altArr);'), f + ' filtra el total');
    assert.ok(!/if \(d > 0\) elevationGain \+= d/.test(src), f + ' ya no suma diferencias crudas');
  }
});
