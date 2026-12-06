// Gráficos del detalle: marcas de tiempo, línea de promedio y valor al tocar.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('el gráfico trae marcas de inicio, mitad y final, línea de promedio y sonda táctil', () => {
  assert.ok(APP.includes('function buildAreaChartSVG(tArr, valArr, colorHex, invertY, fmt, avgV, zoneFn, zoneExtra, xFmt){'));
  assert.ok(APP.includes('class="rd-tick rd-tick-${i}"'));
  assert.ok(APP.includes('class="rd-avg-line"'));
  assert.ok(APP.includes('function bindChartProbes(panel){'));
  assert.ok(APP.includes('  bindChartProbes(panel);\n}\nfunction renderRDDetalles'));
  assert.ok(APP.includes('v => Math.round(v), avgHr, classifyHR)}') && APP.includes('v => fmtPace(v), paceMin, classifyPaceRelative, paceMin)}'));
});

test('el gráfico deja pasar el scroll vertical y el chat se difumina de forma suave arriba', () => {
  assert.match(HTML, /\.rd-chart-wrap\{touch-action:pan-y;/);
  assert.match(HTML, /#chatLog\{-webkit-mask-image:linear-gradient\(180deg, transparent 0, transparent 6px, #000 30px\)/);
  assert.match(HTML, /\.rd-map-ph\{[^}]*animation:skeletonShine/);
});

test('franjas de zona, punto sobre la curva, contador, selector de rango y avatar de Zonda unificado', () => {
  assert.ok(APP.includes('opacity=".13"/>'));
  assert.ok(APP.includes('class="rd-probe-dot"'));
  assert.ok(APP.includes('function rdCountUp(root){') && APP.includes('rdCountUp(panel);'));
  assert.ok(APP.includes('function computeTrendSeries(range){') && APP.includes("data-on-click=\"setTrendRange('${k}')\""));
  for (const l of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const loc = read('locales/' + l + '.js');
    for (const k of ['14d', '8w', '6m']) assert.match(loc, new RegExp('trend_range_' + k + ':"[^"]{3,}"'), l + ' ' + k);
  }
  const head = HTML.slice(HTML.indexOf('<span class="coach-head-avatar"'), HTML.indexOf('</span>', HTML.indexOf('<span class="coach-head-avatar"')));
  assert.match(head, /viewBox="0 0 64 64"/);
  assert.ok(head.includes('d="M21.5 25.5 a2.5 2.5 0 0 1 5 0 v9 a2.5 2.5 0 0 1 -5 0 z"'), 'mismos ojos que el de Inicio');
  assert.ok(head.includes('class="mascot-body"'));
});

test('Correr en tema claro: la opción elegida es blanca con borde verde oliva (no gris más oscuro)', () => {
  assert.match(HTML, /:root\[data-theme="light"\] \.run-mode-card\.active\{background:var\(--asphalt-2\); border-color:var\(--hivis-line\);\}/);
});

test('Ritmo: las barras llevan al tramo en el mapa; la fase del plan ocupa 2 líneas; el mapa de Correr tiene brillo de carga; las barras del sistema cambian al terminar el fundido', () => {
  assert.ok(APP.includes('function rdPickSegment(i){') && APP.includes('function rdApplyHighlight(idx){') && APP.includes('function rdClearHighlight(){'));
  assert.ok(APP.includes('data-on-click="rdPickSegment(${si})"'));
  assert.ok(APP.includes('splitIdx:i'));
  assert.match(HTML, /\.rd-seg-chip\{position:absolute;/);
  assert.match(HTML, /#plan-phase-note\.plan-fold:not\(\.open\)\{white-space:pre-line; -webkit-line-clamp:2;/);
  assert.match(HTML, /\.idle-map-wrap\{[^}]*animation:skeletonShine/);
  assert.ok(APP.includes('vt.finished.then(done, done)'));
});

test('Segmentos tocables con mejor/peor km, tira de ritmo en el Historial, desgaste de zapatillas por niveles y vibración en la sonda', () => {
  assert.ok(APP.includes('data-on-click="rdPickSegment(${si})"') && APP.includes("' seg-best'") && APP.includes("' seg-worst'"));
  assert.match(HTML, /\.rd-seg-table tr\.seg-best td:first-child\{box-shadow:inset 3px 0 0 var\(--garmin-blue\)/);
  assert.match(HTML, /:root\{--garmin-blue:#007CC3;\}/, 'el km más rápido va en azul de Garmin (en oscuro antes desaparecía: usaba un color que solo existía en claro)');
  assert.match(HTML, /\.seg-sw-best\{background:var\(--garmin-blue\);\}/);
  assert.ok(APP.includes('<div id="rd-plan-score">${renderRunPlanScore(r)}</div>') && APP.includes("(tab === rdCurrent.scoreTab) ? '' : 'none'"), 'la puntuación del entrenamiento solo en la pestaña Ruta');
  assert.ok(APP.includes('function histPaceStripHtml(r, paceMin){') && APP.includes('${histFootHtml(shoe, histPaceStripHtml(r, paceMin))}'));
  assert.match(HTML, /\.hist-pace-strip\{display:flex; align-items:flex-end;/);
  assert.ok(APP.includes("pct>=100?'over':pct>80?'warn':''") && APP.includes('min-width:6px;'));
  assert.match(HTML, /\.wearbar\.warn > div\{background:var\(--clay\);\}/);
  assert.match(HTML, /:root\[data-theme="light"\] \.wearbar\.warn > div\{background:var\(--clay\) !important;\}/);
  assert.ok(APP.includes('if(atExt && !inExtreme) hapticTap();'));
});

test('perfil de elevación, tile final ancho, Zonda en reposo, enfoque sin contorno del sistema, nombres de zapatillas en 2 líneas y celebración del récord', () => {
  assert.ok(APP.includes('function rdElevationSeries(r){') && APP.includes("infoBtnHtml('elevchart')") && APP.includes('if(hasHrSeries || hasPaceSeries || elev) tabs.push(\'graficos\');'));
  assert.ok(APP.includes('rd-stat-tile-wide'));
  assert.match(HTML, /\.rd-stat-tile\.rd-stat-tile-wide\{grid-column:1 \/ -1;\}/);
  assert.ok(APP.includes("fabWrap.classList.add('coach-fab-idle')"));
  assert.match(HTML, /\.coach-fab-wrap\.coach-fab-idle \.coach-fab svg\{transform:scale\(\.62\);/);
  assert.match(HTML, /input:focus, textarea:focus, select:focus\{outline:none;\}/);
  assert.match(HTML, /\.shoe-name\{white-space:normal; display:-webkit-box; -webkit-line-clamp:2;/);
  assert.ok(APP.includes("prCard.classList.add('sum-pr-celebrate')"));
  assert.match(HTML, /\.sum-pr\.sum-pr-celebrate \.sum-pr-medal\{animation:medalPop/);
});

test('comparación en Tendencias, filtros rápidos del Historial, deslizado entre pestañas del detalle y textos en 6 idiomas', () => {
  assert.ok(APP.includes('function trendPeriodKm(range){') && APP.includes('${trendDeltaHtml(trendRange)}'));
  assert.ok(APP.includes('function toggleHistFilter(kind, arg){') && APP.includes('function histFiltersHtml(){') && APP.includes("(query || anyFilter) && !filteredRuns.length"));
  assert.match(HTML, /id="hist-filters"/);
  assert.match(HTML, /\.hist-chip\.on\{/);
  assert.ok(APP.includes("e.target.closest('#rd-map-full, .rd-chart-wrap, .rd-tabs, .rd-seg-table, [data-noswipe]')"));
  assert.ok(APP.includes('switchRDTab(rdCurrent.tabs[next]);'));
  for (const l of ['es', 'en', 'pt', 'fr', 'it', 'de']) {
    const loc = read('locales/' + l + '.js');
    for (const k of ['hist_f_month', 'hist_f_long', 'trend_delta', 'trend_delta_none']) assert.match(loc, new RegExp(k + ':"[^"]{3,}"'), l + ' ' + k);
  }
});

test('accesibilidad: pestañas con roles, barras y filas con nombre, gráficos con resumen, número de zona en las leyendas, zonas de toque y ✓ animado del Plan', () => {
  assert.ok(APP.includes('role="tablist"') && APP.includes('role="tab" aria-selected="false"') && APP.includes('role="tabpanel"'));
  assert.ok(APP.includes("btn.setAttribute('aria-selected', tb===tab ? 'true' : 'false')"));
  assert.ok(APP.includes('function trendColLabel(x){') && APP.includes('aria-label="${escapeHtml(trendColLabel(x))}"'));
  assert.ok(APP.includes('role="img" aria-label="${escapeHtml(chartLabel)}"'));
  assert.equal((APP.match(/aria-hidden="true">\$\{z\}<\/span>/g) || []).length, 2, 'las dos leyendas (pulso y ritmo) llevan el número de zona');
  assert.match(HTML, /\.rd-donut-legend-row \.dot\{width:16px; height:16px;/);
  assert.match(HTML, /\.msg-report::before\{content:''; position:absolute; inset:-10px -8px;\}/);
  assert.match(HTML, /\.hist-chip\{[^}]*min-height:40px;/);
  assert.ok(APP.includes('const planCheckSeen = new Set();') && APP.includes("plan-check-anim"));
  assert.match(HTML, /@keyframes checkDraw\{to\{stroke-dashoffset:0;\}\}/);
});

test('Ritmo: el parcial final usa coma decimal como el resto de la app', () => {
  assert.ok(APP.includes('<div class="pace-bar-label">${decimalText(s.km)}</div>'));
  assert.ok(!APP.includes('<div class="pace-bar-label">${s.km}</div>'));
});

test('tema claro: los botones lima no llevan reborde verde oliva (solo sombra suave) y la foto de perfil conserva su anillo', () => {
  const light = HTML.slice(HTML.indexOf(':root[data-theme="light"]{'));
  assert.match(light, /--neon:inset 0 1px 0 rgba\(255,255,255,\.65\), 0 6px 14px -4px rgba\(96,136,0,\.55\);/, 'relieve: luz interior + sombra verdosa, sin anillo');
  assert.match(light, /--neon-press:inset 0 1px 0 rgba\(255,255,255,\.5\), 0 2px 6px -2px rgba\(96,136,0,\.5\);/);
  assert.match(HTML, /:root\[data-theme="light"\] \.btn-primary, :root\[data-theme="light"\] \.go-circle[^{]*\{background-image:linear-gradient\(180deg, #E4FF74 0%, #D3F93C 100%\);\}/, 'lima con degradado suave');
  assert.match(HTML, /:root\[data-theme="light"\] \.mascot-body\{stroke:none;\}/, 'Zonda sin contorno oliva en claro');
  assert.doesNotMatch(light.slice(0, light.indexOf('}')), /--neon:0 0 0 1\.5px/);
  assert.match(HTML, /\.avatar-big\{box-shadow:var\(--avatar-ring, var\(--neon-press\)\);\}/);
});

test('tema claro: pestaña activa con relieve, aviso de éxito sin borde oliva y anillo de actualizar con contraste', () => {
  assert.match(HTML, /:root\[data-theme="light"\] nav\.tabbar button\.active svg\{background-image:linear-gradient\(180deg, rgba\(228,255,116,\.9\), rgba\(211,249,60,\.7\)\);/);
  assert.match(HTML, /:root\[data-theme="light"\] \.toast\.success\{border-color:transparent;\}/);
  assert.match(HTML, /:root\[data-theme="light"\] #pull-ring \.pr-fill\{stroke:var\(--hivis-line\);\}/);
  assert.match(HTML, /:root:not\(\[data-theme="dark"\]\) nav\.tabbar button\.active svg\{background-image:/, 'también cuando el tema sigue al del sistema');
});
