const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const leer = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('la pregunta del resumen sale solo en las tres primeras carreras', () => {
  const app = loadApp();
  for (const n of [0, 1, 2]) assert.equal(app.summaryFeedbackDue(new Array(n).fill({})), true, n + ' guardadas');
  for (const n of [3, 10]) assert.equal(app.summaryFeedbackDue(new Array(n).fill({})), false, n + ' guardadas');
  assert.equal(app.summaryFeedbackDue(undefined), true);
});

test('el resumen tiene la tarjeta, oculta hasta que app.js la muestra, con textos en los seis idiomas', () => {
  assert.match(leer('index.html'), /id="sum-feedback-card" style="display:none;"/);
  for (const lang of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const s = leer('locales/' + lang + '.js');
    assert.ok(s.includes('sum_feedback_title:') && s.includes('sum_feedback_hint:'), lang);
  }
});
