// Compartir: cuatro estilos transparentes (a, d, f, k) con solo ZANCADA, kilómetros y fecha, para carreras y para Tendencias.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');

test('la hoja ofrece los mismos cuatro estilos para una carrera y para Tendencias, y cada uno tiene nombre en los 6 idiomas', () => {
  assert.ok(APP.includes("const SHARE_STYLE_KEYS = ['a', 'd', 'f', 'k'];"));
  assert.ok(APP.includes('openShareSheet(null, {km: fmtDist(tot.km, tot.km < 100 ? 1 : 0), dateText: trendDateRangeText(range)})'));
  assert.ok(APP.includes('? (k => buildShareStyleBlob(k, trend.km, distUnit().toUpperCase(), trend.dateText, \'\'))'));
  for (const l of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const loc = read('locales/' + l + '.js');
    for (const k of ['a', 'd', 'f', 'k']) assert.match(loc, new RegExp('share_tpl_' + k + ':"[^"]{3,}"'), l + ' ' + k);
    assert.match(loc, /share_sheet_title:"[^"]{4,}"/);
  }
});

test('el resumen al terminar una carrera abre la misma hoja de estilos', () => {
  const i = APP.indexOf('async function shareSummaryRun(){');
  const cuerpo = APP.slice(i, APP.indexOf('// Opciones de zapatilla para los selectores de carrera'));
  assert.ok(cuerpo.includes('openShareSheet(r);') && !cuerpo.includes('buildShareImageBlob'));
});

test('fechas: una carrera ("DOM 6 DIC") y el período de Tendencias (días para 1 semana y 1 mes, meses con año para 6 meses)', () => {
  const app = loadApp();
  assert.match(app.runShareDateText({ date: '2026-12-06T12:00:00' }), /^[A-ZÁÉÍÓÚ]{2,4},? 6 [A-ZÁÉÍÓÚ]{3,4}$/);
  app.state.runs = [];
  assert.match(app.trendDateRangeText('1w'), /^\d{1,2} [A-ZÁÉÍÓÚ]{3,4} \u2013 \d{1,2} [A-ZÁÉÍÓÚ]{3,4}$/);
  assert.match(app.trendDateRangeText('6m'), /^[A-ZÁÉÍÓÚ]{3,4} \d{4} \u2013 [A-ZÁÉÍÓÚ]{3,4} \d{4}$/);
});

test('cada estilo dibuja solo ZANCADA, los kilómetros, la unidad y la fecha (sin tiempo, ritmo, recorrido ni pista)', () => {
  const i = APP.indexOf('function drawShareStyle(ctx, W, H, style, km, unit, date){');
  const cuerpo = APP.slice(i, APP.indexOf('function buildRunShareBlob') > i ? APP.length : i + 4000);
  const dibujo = cuerpo.slice(0, cuerpo.indexOf('\n}\n') + 3);
  assert.ok(dibujo.includes("style === 'd'") && dibujo.includes("style === 'f'") && dibujo.includes("style === 'k'"));
  assert.ok(!/fmtTime|fmtPace|drawRouteSilhouette|drawTrackEmblem|run_time/.test(dibujo));
  assert.equal((dibujo.match(/ZANCADA|drawBrandWord/g) || []).length >= 4, true, 'los cuatro estilos llevan la marca');
});

test('el dibujo se ejecuta con un contexto de canvas falso y escribe la marca, los km y la fecha', () => {
  const app = loadApp();
  for (const estilo of ['a', 'd', 'f', 'k']) {
    const textos = [];
    const ctx = {
      font: '', fillStyle: '', textAlign: '', shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
      save(){}, restore(){}, translate(){}, rotate(){}, measureText(t){ return { width: String(t).length * 20 }; },
      fillText(t){ textos.push(String(t)); },
    };
    app.drawShareStyle(ctx, 1080, 1920, estilo, '50,3', 'KM', '6 NOV \u2013 6 DIC');
    const todo = textos.join('|');
    assert.ok(/ZANCADA/.test(todo), estilo + ' lleva la marca');
    assert.ok(/50,3|50/.test(todo), estilo + ' lleva los km');
    assert.ok(/6 NOV/.test(todo), estilo + ' lleva la fecha');
  }
});
