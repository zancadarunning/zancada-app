// Pulido 8: cifras en la cabecera de Perfil, "Casi lo logras" en Logros, aviso de riesgo en arcilla, Zonda agrupado, feedback plegable, detalles de texto e iconos y trato de tú en francés.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');
const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];

test('cabecera de Perfil: carreras, distancia total y semanas de racha (con plural) y sin la etiqueta de racha repetida', () => {
  assert.match(HTML, /<div class="perfil-stats" id="perfil-stats" style="display:none;"><\/div>/);
  assert.ok(!HTML.includes('id="perfil-streak"'));
  assert.ok(APP.includes("t('perfil_stat_runs', {n: runs})") && APP.includes("t('perfil_stat_dist', {u: distUnit()})") && APP.includes("t('perfil_stat_streak', {n: wk})"));
  for (const l of LANGS) {
    const loc = read('locales/' + l + '.js');
    for (const k of ['perfil_stat_runs', 'perfil_stat_dist', 'perfil_stat_streak', 'ach_near_title']) assert.match(loc, new RegExp(k + ':"[^"]{3,}"'), l + ' ' + k);
  }
});

test('Logros: la medalla bloqueada más cercana (80 % o más) va arriba; sin ninguna, no aparece nada', () => {
  assert.ok(APP.includes('function renderNearAchievementCard(sections){'));
  assert.ok(APP.includes('b.frac >= 0.8 && b.frac < 1') && APP.includes("if(!locked.length) return '';"));
  assert.ok(APP.includes('${renderNearAchievementCard({distanceBadges, runBadges, streakBadges})}\n    ${renderRacePredictionsCard()}'));
  assert.equal((APP.match(/frac: (totalKm \/ km|totalRuns \/ n|bestStreak \/ n)/g) || []).length, 3);
});

test('aviso de carga en riesgo: arcilla llena con texto oscuro, no rosado', () => {
  assert.match(HTML, /\.tag-load-risk\{background:var\(--clay\); color:var\(--ink\); font-weight:800;\}/);
  assert.match(HTML, /\.tag-load-risk\{color:var\(--ink\);\}/);
  assert.ok(!/\.tag-load-risk\{[^}]*danger/.test(HTML));
});

test('Perfil: Zonda y sus notas en un solo bloque, feedback plegable (ids intactos) y orden Zonda < notas < feedback', () => {
  assert.match(HTML, /<div class="fold-group">\s*<details class="card fold" id="perfil-zonda-fold">/);
  assert.match(HTML, /<details class="card fold" id="feedback-card">\s*<summary>/);
  const z = HTML.indexOf('id="perfil-zonda-fold"'), n = HTML.indexOf('id="coach-notes-card"'), f = HTML.indexOf('id="feedback-message"');
  assert.ok(z < n && n < f);
  assert.ok(HTML.indexOf('id="feedback-send-btn"') > f);
  assert.match(HTML, /\.fold-group > \.fold:not\(:last-child\)\{border-bottom-left-radius:0;/);
});

test('detalles: icono de zapatillas en línea, días en minúscula (es/pt/fr/it) y eventos en plural', () => {
  assert.match(HTML, /openShoesOverlay\(\)"[^>]*>\s*<span class="icon-sq"[^>]*><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1\.7"/);
  assert.ok(APP.includes("['es','pt','fr','it'].includes(lang) ? t('day_'+d).toLocaleLowerCase(lang)"));
  assert.match(read('locales/es.js'), /perfil_no_event:"Sin eventos cargados todavía\."/);
});

test('francés: todo de tú, sin "vous" mezclado', () => {
  const fr = read('locales/fr.js');
  assert.equal((fr.match(/\b(vous|Vous|votre|Votre|vos|Vos)\b|-vous\b/g) || []).length, 0);
  assert.ok(!/\b(Réessayez|Connectez|Saisissez|Vérifiez|activez-la)\b/.test(fr));
});
