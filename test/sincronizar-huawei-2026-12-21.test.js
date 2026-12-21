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
