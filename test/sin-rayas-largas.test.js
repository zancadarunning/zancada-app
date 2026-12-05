// Los textos que ve el usuario no llevan raya larga (—) como separador: se usan coma, punto o "·".
// En el resumen de salida, el día de una carrera el título es el nombre de la carrera.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('ningún idioma usa la raya larga en sus textos', () => {
  for (const lang of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const src = fs.readFileSync(path.join(root, 'locales', lang + '.js'), 'utf8')
      .split('\n').filter(l => !l.startsWith('//')).join('\n');
    assert.ok(!src.includes('—'), lang + ' todavía tiene "—"');
  }
});

test('el resumen de salida usa el nombre de la carrera como título cuando es el día de una carrera', () => {
  const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(APP, /#runSummary \.sum-kicker[\s\S]{0,260}raceNameForRun\([\s\S]{0,200}t\('run_summary_title'\)/);
});
