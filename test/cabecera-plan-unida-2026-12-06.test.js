// Cabecera del Plan en una sola tarjeta: etiqueta de semana, fase y avisos, con la tarjeta solo si hay algo visible.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('el HTML envuelve la etiqueta/fase y los avisos en #plan-head y deja el aviso de fin de carrera fuera', () => {
  const head = HTML.slice(HTML.indexOf('<div class="plan-head" id="plan-head">'), HTML.indexOf('<div class="card" id="plan-list">'));
  for (const id of ['plan-meta', 'plan-week-tags', 'plan-phase-row', 'plan-phase-note', 'plan-taper-note', 'plan-event-week-note', 'plan-cutback-note', 'plan-pain-note', 'plan-recovery-note']) {
    assert.ok(head.includes('id="' + id + '"'), id + ' dentro de la tarjeta');
  }
  assert.ok(head.indexOf('id="plan-post-race"') > head.indexOf('id="plan-recovery-note"'));
  assert.match(HTML, /\.plan-head\.has-content\{background:var\(--asphalt-2\);/);
  assert.match(HTML, /\.plan-head\.has-content > \.plan-head-sep\{border-top:1px solid var\(--overlay-hairline\) !important;\}/);
});

test('updatePlanHeadCard: la tarjeta aparece solo con filas visibles y la línea fina va entre filas, no antes de la primera', () => {
  assert.ok(APP.includes('function updatePlanHeadCard(){') && APP.includes('  updatePlanHeadCard();\n\n  if(!wd.exists){'));
  const app = loadApp();
  const mk = display => ({ style: { display }, classList: { _s: new Set(), toggle(c, on){ on ? this._s.add(c) : this._s.delete(c); }, contains(c){ return this._s.has(c); } } });
  const ids = ['plan-head', 'plan-meta', 'plan-week-tags', 'plan-phase-row', 'plan-taper-note', 'plan-event-week-note', 'plan-pain-note', 'plan-cutback-note', 'plan-recovery-note'];
  const els = {}; ids.forEach(id => { els[id] = mk('none'); });
  app.document.getElementById = id => els[id] || mk('none');
  app.updatePlanHeadCard();
  assert.equal(els['plan-head'].classList.contains('has-content'), false, 'sin nada visible no hay tarjeta');
  els['plan-week-tags'].style.display = 'flex'; els['plan-cutback-note'].style.display = 'block';
  app.updatePlanHeadCard();
  assert.equal(els['plan-head'].classList.contains('has-content'), true);
  assert.equal(els['plan-meta'].classList.contains('plan-head-sep'), false, 'la primera fila no lleva línea arriba');
  assert.equal(els['plan-cutback-note'].classList.contains('plan-head-sep'), true);
  assert.equal(els['plan-taper-note'].classList.contains('plan-head-sep'), false, 'una fila oculta no lleva línea');
  els['plan-week-tags'].style.display = 'none';
  app.updatePlanHeadCard();
  assert.equal(els['plan-cutback-note'].classList.contains('plan-head-sep'), false, 'si pasa a ser la primera, sin línea');
});
