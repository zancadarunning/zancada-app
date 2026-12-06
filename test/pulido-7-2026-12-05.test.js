// Pulido 7: margen bajo el botón de Zonda, texto del plan sin guiones largos, estados vacíos con Zonda, entrada del detalle, grises con contraste y "x de y previstos".
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

function lum(h){ const c = [1,3,5].map(i => parseInt(h.slice(i, i+2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126*c[0] + .7152*c[1] + .0722*c[2]; }
function ratio(a, b){ const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }

test('las pantallas dejan espacio bajo el botón flotante de Zonda', () => {
  assert.match(HTML, /\.view\{padding-bottom:calc\(150px \+ var\(--safe-bottom\)\);\}/);
});

test('el texto del plan guardado se muestra sin guiones largos', () => {
  assert.ok(APP.includes('function stripLongDash(str){'));
  assert.ok(APP.includes('const out = planLabelRaw(d);') && APP.includes('out.desc = stripLongDash(out.desc);'));
});

test('estados vacíos con Zonda (zapatillas y búsqueda del Historial) y entrada animada del detalle', () => {
  assert.ok(APP.includes('function emptyZondaHtml(){'));
  assert.equal((APP.match(/\$\{emptyZondaHtml\(\)\}/g) || []).length, 2);
  assert.match(HTML, /\.empty-zonda\{display:block; width:56px;/);
  assert.match(HTML, /#run-detail-modal\{animation:rdOpen \.24s var\(--ease-out\);\}/);
  assert.match(HTML, /@media \(prefers-reduced-motion:reduce\)\{ #run-detail-modal\{animation:none;\} \}/);
});

test('modo oscuro: los grises de texto llegan a 4,5:1 hasta sobre --asphalt-4', () => {
  const mist = HTML.match(/--mist:(#[0-9A-Fa-f]{6});/)[1], dim = HTML.match(/--mist-dim:(#[0-9A-Fa-f]{6});/)[1];
  for (const bg of ['#0A0A0A', '#18181B', '#202023', '#2C2C30']) {
    assert.ok(ratio(mist, bg) >= 4.5, 'mist sobre ' + bg);
    assert.ok(ratio(dim, bg) >= 4.5, 'mist-dim sobre ' + bg);
  }
});

test('la puntuación compara con el plan completo si corriste más que el tramo principal', () => {
  assert.ok(APP.includes('plannedTotal, actual, byTime, fade, hrHigh, hrOk}'));
  assert.ok(APP.includes('const shownPlan = (sc.actual > sc.planned && sc.plannedTotal > sc.planned) ? sc.plannedTotal : sc.planned;'));
});
