// Pulido 9: zona delicada en Perfil, racha en cero, Zapatillas con resumen y alta plegable, Compartir secundario y medalla más grande.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');
const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];

test('Perfil: borrar datos y eliminar cuenta van en su propia zona, en rojo, y Cerrar sesión queda fuera', () => {
  const dz = HTML.indexOf('class="card danger-zone"');
  assert.ok(dz > 0);
  const zone = HTML.slice(dz, HTML.indexOf('</section>', dz));
  assert.ok(zone.includes('data-on-click="resetApp()"') && zone.includes('data-on-click="deleteAccount()"'));
  const about = HTML.slice(HTML.indexOf('data-i18n="perfil_about"'), dz);
  assert.ok(!about.includes('resetApp()') && !about.includes('deleteAccount()'));
  assert.ok(HTML.lastIndexOf('data-on-click="confirmLogout()"') > dz);
  assert.match(HTML, /\.set-row\.set-row-danger, \.set-row\.set-row-danger \.set-chev\{color:var\(--danger-text\);\}/);
});

test('racha en cero: "Empieza tu racha" en vez de "0 semanas"', () => {
  assert.ok(APP.includes("cell(ICONS.flame, t('perfil_stat_streak_start'))"));
});

test('Zapatillas: resumen (km totales y la más usada) y formulario de alta plegado, abierto solo si no hay ninguna', () => {
  assert.match(HTML, /id="shoe-summary"/);
  assert.match(HTML, /id="shoe-add-toggle"[^>]*data-on-click="toggleAddShoe\(true\)"/);
  assert.match(HTML, /<div id="shoe-add-form" style="display:none;">/);
  assert.ok(APP.includes('function toggleAddShoe(open){'));
  assert.ok(APP.includes('if(tg && fm && !state.shoes.length){ tg.style.display = \'none\'; fm.style.display = \'block\'; }'));
  assert.ok(APP.includes('  toggleAddShoe(false);\n  renderPerfil(); persist();'));
});

test('Inicio: Compartir de "Tu semana en números" es secundario; la medalla de "Casi lo logras" es más grande', () => {
  assert.ok(APP.includes('<button class="btn btn-outline" data-on-click="shareWeeklyRecapImage()">'));
  assert.match(HTML, /\.near-ach \.sum-pr-medal\{width:40px; height:48px;/);
});

test('textos nuevos en 6 idiomas', () => {
  for (const l of LANGS) {
    const loc = read('locales/' + l + '.js');
    for (const k of ['perfil_danger_zone', 'perfil_stat_streak_start', 'shoes_total_lbl', 'shoes_top_lbl']) assert.match(loc, new RegExp(k + ':"[^"]{3,}"'), l + ' ' + k);
  }
});
