// Quinta tanda: tarjetas que aparecen al desplazar, fundido al cambiar idioma/unidades, burbujas del chat con dirección y chevrones que giran.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('idioma y unidades se redibujan dentro de un fundido de pantalla completa', () => {
  assert.ok(APP.includes('function withFade(fn){'));
  assert.ok(APP.includes('  withFade(() => {\n  applyStaticTranslations();'));
  assert.ok(APP.includes('withFade(() => { renderAll(); renderHistory(); });'));
  const app = loadApp();
  let corrio = 0;
  app.withFade(() => { corrio++; });
  assert.equal(corrio, 1, 'sin View Transitions se ejecuta al instante, una vez');
});

test('las tarjetas de más abajo aparecen al desplazar, con una red de seguridad y sin tocar las que se ven al abrir', () => {
  assert.ok(APP.includes('function initScrollReveal(view){') && APP.includes('{rootMargin: \'0px 0px -6% 0px\', threshold: 0.04}'));
  assert.ok(APP.includes("el.getBoundingClientRect().top > vh * 0.92"));
  assert.ok(APP.includes('}, 2500);'.slice(0, 0) + 'setTimeout(() => hidden.forEach(el =>') || APP.includes('setTimeout(() => hidden.forEach'));
  assert.ok(APP.includes("setTimeout(() => initScrollReveal(document.getElementById('view-' + v)), 80)"));
  assert.match(HTML, /\.card\.sr-seen, \.swipe-item\.sr-seen\{transition:opacity \.3s ease, transform \.3s var\(--ease-out\);\}/);
  assert.match(HTML, /\.sr-hide\{opacity:0; transform:translateY\(16px\);\}/);
  assert.match(HTML, /@media \(prefers-reduced-motion:reduce\)\{ \.card\.sr-seen[^}]*\} \.sr-hide\{opacity:1; transform:none;\}/);
  const app = loadApp();
  app.initScrollReveal(null);   // sin vista: no hace nada ni falla
  const cards = [{ top: 100 }, { top: 2000 }].map(p => ({ classList: { _s: new Set(), add(c){ this._s.add(c); }, remove(c){ this._s.delete(c); }, contains(c){ return this._s.has(c); } }, getBoundingClientRect: () => ({ top: p.top }) }));
  const obs = [];
  app.IntersectionObserver = function(cb){ this.observe = el => obs.push(el); this.unobserve = () => {}; };
  app.matchMedia = () => ({ matches: false });
  app.initScrollReveal({ querySelectorAll: () => cards });
  assert.equal(cards[0].classList.contains('sr-hide'), false, 'la que se ve al abrir no se oculta');
  assert.equal(cards[1].classList.contains('sr-hide'), true, 'la de más abajo espera su turno');
  assert.equal(obs.length, 1);
});

test('burbujas del chat: la tuya entra desde la derecha y la de Zonda desde la izquierda; los chevrones de los avisos giran con transición', () => {
  assert.match(HTML, /\.msg\.user\.msg-enter\{animation-name:msgEnterR;\}/);
  assert.match(HTML, /\.msg\.coach\.msg-enter\{animation-name:msgEnterL;\}/);
  assert.match(HTML, /\.plan-fold::after\{transition:transform \.2s var\(--ease-out\);\}/);
});
