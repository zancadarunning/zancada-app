// Encabezado de Plan compacto: las instrucciones van detrás de un icono de información y los avisos se pliegan a una línea,
// para que la lista de días se vea sin deslizar. Estas pruebas cuidan que las piezas sigan conectadas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('las instrucciones del plan están plegadas por defecto y las abre el icono de información', () => {
  assert.match(HTML, /id="plan-lead" style="display:none;[^"]*" data-i18n="plan_lead"/);
  assert.match(HTML, /id="plan-lead-btn"[^>]*aria-controls="plan-lead"[^>]*data-on-click="togglePlanLead\(\)"[^>]*data-i18n-aria="plan_lead_info"/);
  assert.ok(APP.includes('function togglePlanLead('));
  assert.ok(APP.includes("viewingWeekOffset = 0; renderPlan(); initPlanLeadOnce();"), 'se abren solas solo la primera vez que se entra a Plan');
  assert.ok(APP.includes("if(seen){ togglePlanLead(false); return; }"), 'después de la primera vez arrancan plegadas en cada entrada');
});

test('los avisos del plan se pliegan a una línea y se abren al tocar (sin código en el HTML)', () => {
  for (const id of ['plan-phase-note', 'plan-taper-note', 'plan-event-week-note', 'plan-cutback-note', 'plan-recovery-note']) {
    const re = new RegExp('<p class="muted plan-fold" id="' + id + '" role="button" tabindex="0" data-on-click="this\\.classList\\.toggle\\(\'open\'\\)"');
    assert.match(HTML, re, id);
  }
  assert.match(HTML, /\.plan-fold\{[^}]*white-space:nowrap;[^}]*text-overflow:ellipsis;/);
  assert.match(HTML, /\.plan-fold\.open\{white-space:pre-line;/);
});

test('la etiqueta del icono de información existe en los seis idiomas', () => {
  for (const lang of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const src = fs.readFileSync(path.join(root, 'locales', lang + '.js'), 'utf8');
    assert.match(src, /plan_lead_info:"[^"]{6,}"/, lang);
  }
});
