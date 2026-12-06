// Pulido 11: la fecha del resumen de la carrera va en minúscula, igual que en el encabezado y en el Historial.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').split(String.fromCharCode(13)).join('');

test('resumen de la carrera: la fecha no se pone en mayúscula inicial (antes decía "Dom, 6 Dic")', () => {
  assert.match(HTML, /\.sum-date\{font-size:12px; color:var\(--mist\);\}/);
  assert.ok(!/\.sum-date\{[^}]*text-transform:capitalize/.test(HTML));
});
