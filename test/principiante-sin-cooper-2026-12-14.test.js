// Quien es nuevo corriendo no hace el test de Cooper obligatorio; quien ya corre, sí.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('finishOnboard: runnerType new => test opcional; el resto => obligatorio', () => {
  const i = APP.indexOf('async function finishOnboard(){');
  const body = APP.slice(i, i + 6000);
  assert.ok(body.includes("(state.profile.runnerType === 'new' && !run10) ? {required:false, done:false, optional:true} : {required:true, done:false}"));
  assert.ok(body.includes("#ob-run10 .choice.active"));
});

test('primeros pasos: sin el paso del test cuando es opcional y no se hizo', () => {
  assert.ok(APP.includes('p.levelTest.optional && !p.levelTest.done) ? [] : [{ key: \'test\''));
});
