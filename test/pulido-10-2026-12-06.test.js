// Pulido 10: rótulo de "Casi lo logras", comparación corta en "Cómo vienes", filtros del Historial con borde difuminado, cabecera del Plan alineada y días de descanso más bajos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const HTML = read('index.html');

test('el rótulo de "Casi lo logras" gana a la regla de .sum-pr (lima oscuro, no gris)', () => {
  assert.match(HTML, /\.sum-pr\.near-ach span\.near-ach-kicker\{display:block;[^}]*color:var\(--hivis-text\);/);
});

test('"Cómo vienes": la comparación cabe en una línea en español y portugués', () => {
  assert.match(read('locales/es.js'), /ins_vs7:"\{d\} vs\. antes"/);
  assert.match(read('locales/pt.js'), /ins_vs7:"\{d\} vs\. antes"/);
});

test('filtros del Historial con borde derecho difuminado y espacio para que el último chip no quede tapado', () => {
  assert.match(HTML, /\.hist-filters\{[^}]*padding:0 24px 2px 0; -webkit-mask-image:linear-gradient\(90deg, #000 0, #000 calc\(100% - 28px\), transparent 100%\)/);
});

test('Plan: el chevron del texto de la fase y el ⓘ quedan centrados juntos; los días de descanso ocupan menos', () => {
  assert.match(HTML, /#plan-phase-row\{align-items:center !important;\}/);
  assert.match(HTML, /\.day-row\.day-row-rest\{min-height:34px; padding-top:4px; padding-bottom:4px;\}/);
});
