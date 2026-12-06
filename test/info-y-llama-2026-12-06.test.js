// Botón ⓘ alineado con el texto del título y llama de racha de dos tonos con colores por tema.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('el botón ⓘ de un título con margen inferior sube 5 px para quedar centrado con el texto', () => {
  assert.match(HTML, /\.card \.info-row > h3:not\(\[style\]\) \+ \.info-btn\{position:relative; top:-5px;\}/);
  assert.match(HTML, /\.card h3\{[^}]*margin-bottom:10px;/);   // si ese margen cambia, hay que cambiar el desplazamiento
});

test('llama de racha: dos tonos (contorno y núcleo) con colores que cambian con el tema', () => {
  const m = APP.match(/  flame: '<svg[^\n]*\n/)[0];
  assert.ok(m.includes('class="flame-out"') && m.includes('class="flame-in"') && !m.includes('stroke='));
  assert.match(HTML, /\.flame-out\{fill:var\(--flame-out\);\} \.flame-in\{fill:var\(--flame-in\);\}/);
  assert.match(HTML, /--flame-out:#D6FF3F; --flame-in:rgba\(255,255,255,\.88\);/);
  assert.equal((HTML.match(/--flame-out:#6A9400; --flame-in:#D3F93C;/g) || []).length, 2, 'tema claro, también cuando sigue al del sistema');
});
