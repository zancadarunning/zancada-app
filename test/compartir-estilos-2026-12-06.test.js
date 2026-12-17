// Compartir: cuatro estilos transparentes (a, d, f, k) con solo ZANCADA, kilómetros y fecha, para carreras y para Tendencias.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');

test('Tendencias ofrece cuatro estilos y cada uno tiene nombre en los 6 idiomas', () => {
  assert.ok(APP.includes("const SHARE_STYLE_KEYS = ['a', 'd', 'f', 'k'];"));
  assert.ok(APP.includes('openShareSheet(null, {km: fmtDist(tot.km, tot.km < 100 ? 1 : 0), dateText: trendPeriodShareText(range)})'));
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

test('fechas: una carrera ("DOM 6 DIC") y el nombre del período en Tendencias ("ESTA SEMANA", "ESTE MES", "6 MESES")', () => {
  const app = loadApp();
  assert.match(app.runShareDateText({ date: '2026-12-06T12:00:00' }), /^[A-ZÁÉÍÓÚ]{2,4},? 6 [A-ZÁÉÍÓÚ]{3,4}$/);
  assert.equal(app.trendPeriodShareText('1w'), 'ESTA SEMANA');
  assert.equal(app.trendPeriodShareText('1m'), 'ESTE MES');
  assert.equal(app.trendPeriodShareText('6m'), '6 MESES');
  for (const l of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const loc = read('locales/' + l + '.js');
    for (const k of ['1w', '1m', '6m']) assert.match(loc, new RegExp('share_period_' + k + ':"[^"]{3,}"'), l + ' ' + k);
  }
});

test('el cartel vertical (k) deja la línea base a 330 px del borde y ajusta el largo, para que la marca girada no se corte', () => {
  assert.ok(APP.includes('ctx.translate(330, 1650); ctx.rotate(-Math.PI / 2);'));
  assert.ok(APP.includes("shareFitFont(ctx, 'ZANCADA', BEBAS, '400', 300, 1300);"));
  // con un contexto de canvas falso: la letra más alta (330 * 0,9) a la izquierda de la línea base no pasa del borde
  const app = loadApp();
  const calls = [];
  const ctx = { font: '', fillStyle: '', textAlign: '', shadowColor: '', shadowBlur: 0, save(){}, restore(){}, translate(x, y){ calls.push(['t', x, y]); }, rotate(){}, measureText(t){ return { width: String(t).length * 100 }; }, fillText(t){ calls.push(['f', t, ctx.font]); } };
  app.drawShareStyle(ctx, 1080, 1920, 'k', '50,3', 'KM', 'ESTE MES');
  const tr = calls.find(c => c[0] === 't');
  const marca = calls.find(c => c[0] === 'f' && c[1] === 'ZANCADA');
  const size = Number(/(\d+)px/.exec(marca[2])[1]);
  assert.ok(tr[1] - size * 0.9 >= 0, 'la parte de arriba de las letras queda dentro de la imagen (x = ' + (tr[1] - size * 0.9) + ')');
  assert.ok(tr[2] - 7 * 100 >= 0 || size < 300, 'el largo cabe de abajo hacia arriba');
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

test('una carrera vuelve a usar las plantillas de siempre (sticker, tarjeta, ruta, franja) y Tendencias los cuatro estilos nuevos', () => {
  const fs = require('node:fs'), path = require('node:path');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /\['sticker', 'card', 'route', 'strip'\]/);
  assert.match(app, /if\(!r\) return SHARE_STYLE_KEYS\.slice\(\)/);
  assert.match(app, /function buildShareImageBlob\(r\)/);
  for (const k of ['sticker', 'card', 'route', 'strip']) {
    for (const l of ['es', 'en', 'pt', 'fr', 'de', 'it']) assert.ok(fs.readFileSync(path.join(__dirname, '..', 'locales', l + '.js'), 'utf8').includes('share_tpl_' + k), l + ' ' + k);
  }
});
