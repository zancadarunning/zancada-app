// Festejo de logros: pantalla con la medalla y Zonda, para distancia, carreras, marcas personales y rachas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('la pantalla de festejo existe con medalla, título, frase de Zonda y botones; textos en 6 idiomas', () => {
  for (const id of ['ach-celebrate', 'ach-cel-medal', 'ach-cel-title', 'ach-cel-sub', 'ach-cel-zonda', 'ach-cel-say']) assert.ok(HTML.includes('id="' + id + '"'), id);
  assert.ok(HTML.includes('data-on-click="closeAchCelebrate()"') && HTML.includes('data-on-click="openAchFromCelebrate()"'));
  for (const id of ['ach-cel-kicker', 'ach-cel-facts']) assert.ok(HTML.includes('id="' + id + '"'), id);
  assert.match(HTML, /\.ach-cel-num\{font-size:128px/);
  for (const l of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const loc = read('locales/' + l + '.js');
    for (const k of ['ach_cel_ok', 'ach_cel_see', 'ach_cel_k_pr', 'ach_cel_say_distance', 'ach_cel_say_runs', 'ach_cel_say_streak', 'ach_cel_say_pr_first', 'ach_cel_say_pr_better']) assert.match(loc, new RegExp(k + ':"[^"]{3,}"'), l + ' ' + k);
  }
});

test('cada logro nuevo (distancia, carreras, racha y marca personal) encola su festejo; los mensajes del chat siguen sin ir a la IA', () => {
  assert.ok(APP.includes('queueAchievementCelebration(a);'));
  assert.ok(APP.includes("streakUnlocked.forEach(n => queueAchievementCelebration({kicker: t('ach_section_streak')"));
  assert.ok(APP.includes("kicker: t('ach_cel_k_pr'), title: prTime"));
  assert.ok(APP.includes("t(a.key, a.vars), ts:Date.now(), noAi:true"));
  assert.ok(APP.includes('try{ checkAchievementUnlocks(); }catch(e){}   // si la racha cruzó un hito'));
});

test('al cruzar un hito de distancia se encola el festejo y se sigue mandando el mensaje de Zonda al chat', () => {
  const app = loadApp();
  app.state.onboarded = true;
  app.state.profile = { name: 'T', units: 'metric' };
  app.state.chat = [];
  app.state.notifiedAchievements = ['streak_seeded'];
  app.state.runs = [{ id: 1, date: new Date().toISOString(), distanceKm: 51, durationSec: 18000 }];
  const antes = app.getAchQueue().length;
  app.checkAchievementUnlocks();
  assert.ok(app.getAchQueue().length > antes, 'se encoló');
  const item = app.getAchQueue()[app.getAchQueue().length - 1];
  assert.match(item.title, /50/);
  assert.ok(item.say && item.say.length > 5);
  assert.equal(item.unit, 'km');
  assert.equal(item.facts.length, 2, 'datos reales: carreras y desde cuándo');
  assert.ok(!/[{}]|\p{Extended_Pictographic}/u.test(item.say), 'sin huecos sin rellenar ni emojis');
  assert.ok(app.state.chat.some(m => m.noAi === true), 'el mensaje de Zonda va marcado para que no llegue a la IA');
  const n = app.getAchQueue().length;
  app.checkAchievementUnlocks();
  assert.equal(app.getAchQueue().length, n, 'el mismo logro no se festeja dos veces');
});

test('la primera vez no se festejan de golpe las rachas viejas (se marcan como vistas en silencio)', () => {
  const app = loadApp();
  app.state.onboarded = true;
  app.state.profile = { name: 'T', units: 'metric' };
  app.state.chat = [];
  app.state.notifiedAchievements = [];
  app.state.bestStreakWeeks = 9;
  app.state.runs = [];
  const antes = app.getAchQueue().length;
  app.checkAchievementUnlocks();
  assert.equal(app.getAchQueue().length, antes);
  assert.ok(app.state.notifiedAchievements.includes('streak_8') && app.state.notifiedAchievements.includes('streak_seeded'));
});

test('una racha que cruza un hito nuevo se festeja una vez', () => {
  const app = loadApp();
  app.state.onboarded = true;
  app.state.profile = { name: 'T', units: 'metric' };
  app.state.chat = [];
  app.state.notifiedAchievements = ['streak_seeded', 'streak_2'];
  app.state.bestStreakWeeks = 4;
  app.state.runs = [];
  const antes = app.getAchQueue().length;
  app.checkAchievementUnlocks();
  assert.equal(app.getAchQueue().length, antes + 1);
  assert.ok(app.state.notifiedAchievements.includes('streak_4'));
  app.checkAchievementUnlocks();
  assert.equal(app.getAchQueue().length, antes + 1);
});

test('el festejo no interrumpe una carrera en marcha y los temporizadores no mantienen vivo el proceso', () => {
  assert.ok(APP.includes('if(typeof tracker !== \'undefined\' && tracker && tracker.running){ achShowing = false; if(++achRetries <= 30) achTimer(showNextAchievement, 8000); return; }'));
  assert.ok(APP.includes('id.unref()'));
});
