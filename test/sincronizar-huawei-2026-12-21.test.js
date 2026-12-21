const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('"Sincronizar" también le pide las carreras a Huawei y avisa si falta el permiso', () => {
  const i = APP.indexOf('async function syncTodayNow(){');
  const body = APP.slice(i, APP.indexOf('function computeActualWeeklyKmAvg'));
  assert.match(body, /callSyncEndpoint\('\/api\/huawei-sync-now'/);
  assert.match(body, /warnHuaweiPermission\(huaweiResult\)/);
});

test('las carreras de Huawei se piden solas al abrir la app y al deslizar para actualizar', () => {
  const r = APP.slice(APP.indexOf('async function refreshDeviceConnections(){'), APP.indexOf('async function updateStravaStatusDisplay'));
  assert.match(r, /autoSyncHuawei\(\);/);
  const p = APP.slice(APP.indexOf('async function doPullRefresh(){'), APP.indexOf('function updateCoachFabVisibility'));
  assert.match(p, /await autoSyncHuawei\(true\);/);
});

test('si falta vincular HUAWEI Health, la tarjeta ofrece la página oficial de Huawei', () => {
  assert.match(APP, /client_id=106804381/);
  assert.match(APP, /privacyManage\.html/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="huawei-link-note"[\s\S]{0,300}openHuaweiHealthLink\(\)/);
});

test('recién conectado y sin vincular, la segunda página se abre sola una vez', () => {
  const src = APP.slice(APP.indexOf('function showHuaweiLinkNote'), APP.indexOf('function warnHuaweiPermission'));
  const opened = [];
  const run = new Function('document','setTimeout','openHuaweiHealthLink','autoSyncHuawei', 'let huaweiNeedsLink=false; let huaweiJustConnected=true;' + src + 'return showHuaweiLinkNote;')(
    { getElementById: () => null, addEventListener(){} }, fn => fn(), () => opened.push(1), () => {});
  run({ reason: 'cooldown' });
  assert.equal(opened.length, 0);
  run({ synced: false, reason: 'not_authorized_in_health_app' });
  run({ synced: false, reason: 'not_authorized_in_health_app' });
  assert.equal(opened.length, 1);
});

test('se pide el permiso de historial de un mes, el aprobado por Huawei', () => {
  assert.match(APP, /healthkit\/historydata\.open\.month'\]/);
});

test('borrar una carrera de Huawei queda anotado y el detalle sin mapa muestra la distancia', () => {
  assert.match(APP, /DISMISSED_FIELDS = \{[^}]*huaweiId:'huawei'/);
  assert.match(APP, /!rdCurrent\.hasRoute && r\.distanceKm>0\) tiles\.push\(\[t\('live_distance'\)/);
});

test('del resumen de Huawei salen parciales, cadencia y desnivel', () => {
  const { recordToRun } = require('../api/_lib/huawei-activity-helpers');
  const data = (dataTypeName, value) => ({ dataTypeName, value: Object.entries(value).map(([fieldName, floatValue]) => ({ fieldName, floatValue })) });
  const run = recordToRun({ id: '1', startTime: 1797762760000, endTime: 1797765916000, timeZone: '-0300', activityType: 56, activitySummary: {
    paceSummary: { paceMap: { '1.0': 420, '2.0': 450, '2.170': 480 } },
    dataSummary: [data('com.huawei.continuous.steps.rate.statistics', { avg: 168 }), data('com.huawei.continuous.altitude.statistics', { max: 190, min: 160, ascent_total: 42, descent_total: 40 })]
  } });
  assert.deepEqual(run.splits.map(s => [s.km, s.paceMin]), [[1, 7], [2, 7.5], [0.17, 8]]);
  assert.equal(run.avgCadence, 168);
  assert.equal(run.elevationGain, 42);
  assert.equal(run.elevationLoss, 40);
  const bare = recordToRun({ id: '2', startTime: 1797762760000, endTime: 1797765916000, activitySummary: { dataSummary: [data('com.huawei.continuous.altitude.statistics', { max: 190 })] } });
  assert.equal(bare.elevationGain, null);
  assert.deepEqual(bare.splits, []);
});

test('con las muestras de Huawei la carrera gana mapa, gráficos y datos por parcial', () => {
  const { recordToRun, addDetail } = require('../api/_lib/huawei-activity-helpers');
  const start = 1797762760000;
  const rec = { id: '9', startTime: start, endTime: start + 600000, activityType: 56, activitySummary: {
    dataSummary: [{ dataTypeName: 'com.huawei.continuous.distance.total', value: [{ fieldName: 'distance', floatValue: 2000 }] }],
    paceSummary: { paceMap: { '1.0': 300, '2.0': 300 } } } };
  const each = fn => Array.from({ length: 121 }, (_, i) => ({ at: start + i * 5000, values: fn(i) }));
  const run = addDetail(recordToRun(rec), rec, { samples: {
    location: each(i => ({ latitude: -35.65 + i * 0.00015, longitude: -63.75 })), hr: each(() => ({ bpm: 150 })), speed: each(() => ({ speed: 3.33 })), altitude: each(() => ({ altitude: 140 })) } });
  assert.equal(run.points.length, 121);
  assert.ok(run.series.hr.some(v => v === 150) && run.series.paceMin.some(v => v > 4.9 && v < 5.1));
  assert.deepEqual(run.splits.map(x => [x.km, x.paceMin, x.avgHr]), [[1, 5, 150], [2, 5, 150]]);
  const empty = addDetail(recordToRun(rec), rec, { samples: {} });
  assert.deepEqual([empty.points, empty.series], [[], undefined]);
});

test('se piden ubicación y actividad, y el ritmo sale del GPS si no hay velocidad', () => {
  assert.match(APP, /healthkit\/location\.read'/);
  assert.match(APP, /healthkit\/activity\.read'/);
  const { recordToRun, addDetail } = require('../api/_lib/huawei-activity-helpers');
  const start = 1797762760000;
  const rec = { id: '10', startTime: start, endTime: start + 600000, activityType: 56, activitySummary: { dataSummary: [{ dataTypeName: 'com.huawei.continuous.distance.total', value: [{ fieldName: 'distance', floatValue: 2000 }] }] } };
  const location = Array.from({ length: 121 }, (_, i) => ({ at: start + i * 5000, values: { latitude: -35.65 + i * 0.00015, longitude: -63.75 } }));
  const run = addDetail(recordToRun(rec), rec, { samples: { location } });
  assert.ok(run.series.paceMin.some(v => v > 4.5 && v < 5.5));
  assert.equal(run.points.length, 121);
});

test('la técnica de carrera se guarda solo si el valor es lógico para su unidad', () => {
  const { recordToRun } = require('../api/_lib/huawei-activity-helpers');
  const value = o => Object.entries(o).map(([fieldName, floatValue]) => ({ fieldName, floatValue }));
  const rec = { id: '11', startTime: 1797762760000, endTime: 1797763360000, activityType: 56, activitySummary: { dataSummary: [
    { dataTypeName: 'com.huawei.continuous.run.posture.statistics', value: value({ avg_ground_contact_time: 265, avg_vertical_oscillation: 87, avg_gc_time_balance: 0, fore_foot_strike_pattern: 10, whole_foot_strike_pattern: 30, hind_foot_strike_pattern: 60 }) },
    { dataTypeName: 'com.huawei.continuous.steps.rate.statistics', value: value({ avg: 152, max: 178 }) }] } };
  assert.deepEqual(recordToRun(rec).form, { contactMs: 265, oscillationCm: 8.7, foreFoot: 10, midFoot: 30, rearFoot: 60, maxCadence: 178 });
  assert.equal(recordToRun({ ...rec, activitySummary: {} }).form, null);
});

test('un punto falso de Huawei no dibuja una línea hasta otro país', () => {
  const { recordToRun, addDetail } = require('../api/_lib/huawei-activity-helpers');
  const start = 1797762760000;
  const rec = { id: '12', startTime: start, endTime: start + 600000, activityType: 56, activitySummary: { dataSummary: [{ dataTypeName: 'com.huawei.continuous.distance.total', value: [{ fieldName: 'distance', floatValue: 2000 }] }] } };
  const location = Array.from({ length: 121 }, (_, i) => ({ at: start + i * 5000, values: { latitude: -35.65 + i * 0.00015, longitude: -63.75 } }));
  location[40].values = { latitude: 90, longitude: -80 };
  location[60].values = { latitude: -23.5, longitude: -46.6 };
  location[0].values = { latitude: -23.5, longitude: -46.6 };
  const run = addDetail(recordToRun(rec), rec, { samples: { location } });
  assert.equal(run.points.length, 118);
  assert.ok(run.points.every(p => Math.abs(p.lat + 35.64) < 0.05 && Math.abs(p.lon + 63.75) < 0.01));
});
