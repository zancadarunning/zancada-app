// Textos legales (js/legal-privacy.js y js/legal-terms.js): misma estructura en los 6 idiomas, hablan solo de la app móvil (Android e iOS) y reflejan lo que
// la app hace de verdad. Si agregás un dato nuevo o un proveedor nuevo, hay que sumarlo acá Y a la política (ver docs/checklist-cambios-seguros.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const load = f => new Function(fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split('\n')[0].replace(/^const L =/, 'return ') + ';')();
const P = load('js/legal-privacy.js'), T = load('js/legal-terms.js');
const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];
const flat = v => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(flat) : v && typeof v === 'object' ? Object.values(v).flatMap(flat) : [];
const text = (doc, l) => flat(doc[l]).join('\n').replace(/<[^>]+>/g, '');
const shape = d => d.sections.map(s => Object.keys(s).filter(k => k !== 'h').map(k => k + (Array.isArray(s[k]) ? s[k].length : '')).join(','));

test('los 6 idiomas tienen exactamente la misma estructura (secciones, listas y párrafos)', () => {
  for (const doc of [P, T]) for (const l of LANGS) assert.deepEqual(shape(doc[l]), shape(doc.es), l);
});

test('hablan solo de la aplicación móvil: ninguna mención a versión web, sitio, navegador ni PWA', () => {
  const bad = /(versión web|version web|versão web|web version|webversion|aplicación web|aplicativo web|application web|applicazione web|webanwendung|sitio web|site web|sito web|website|webseite|navegador|navigateur|\bbrowser\b|\bPWA\b|google fonts|cdnjs)/i;
  for (const doc of [P, T]) for (const l of LANGS) {
    const m = text(doc, l).match(bad);
    assert.equal(m, null, `${l}: menciona "${m && m[0]}"`);
  }
});

test('dicen que la app está disponible para Android e iOS', () => {
  for (const doc of [P, T]) for (const l of LANGS) assert.match(doc[l].sections[0].p[0], /Android/); 
  for (const doc of [P, T]) for (const l of LANGS) assert.match(doc[l].sections[0].p[0], /iOS/);
});

test('la política declara los datos de seguridad de la cuenta (dispositivo, país aproximado, sin IP, máximo 20) y a Resend como proveedor de correos', () => {
  for (const l of LANGS) {
    const datos = P[l].sections[1].ul.join('\n');
    assert.match(datos, /20/, l); assert.match(datos, /Android · (app|App)/, l);
    assert.ok(/IP/.test(P[l].sections[1].ul[9]), l + ': tiene que aclarar que no se guarda la IP');
    assert.match(P[l].sections[5].ul.join('\n'), /Resend/, l);
    assert.doesNotMatch(P[l].sections[5].ul.join('\n'), /Google Fonts/, l);
  }
});

test('la política describe la seguridad real: tokens cifrados, aviso de dispositivo nuevo y copias cifradas con plazo de 90 días', () => {
  for (const l of LANGS) {
    const seg = P[l].sections[7].p[0], cons = P[l].sections[8].p.join('\n');
    assert.match(seg, /HTTPS\/TLS/); assert.doesNotMatch(seg, /Strava/);
    assert.match(cons, /90/, l + ': plazo de las copias de seguridad');
  }
});

test('las dos fechas de "última actualización" coinciden entre idiomas y entre documentos', () => {
  const nums = s => s.match(/\d+/g).join('-');
  const ref = nums(P.es.updated);
  for (const doc of [P, T]) for (const l of LANGS) assert.equal(nums(doc[l].updated), ref, l);
});

test('la política y los términos se publican sin marcadores de "a completar": identifican al titular (nombre, CUIT, domicilio, contacto) en los 6 idiomas', () => {
  for (const doc of [P, T]) for (const l of LANGS) {
    assert.ok(!doc[l].sections.some(s => s.ph), l + ': sin recuadros de datos a completar');
    assert.doesNotMatch(text(doc, l), /(A completar|To be completed|À compléter|Da completare|zu ergänzen|A completar antes|Vor der Veröffentlichung)/i, l);
    const id = doc[l].sections[0].id;
    assert.ok(id && /Manuel Fernandez/.test(id) && /20-44633187-7/.test(id) && /General Pico/.test(id) && /6360/.test(id) && /info@zancada\.org/.test(id), l + ': identificación del titular');
  }
  for (const l of LANGS) assert.match(T[l].sections[0].id, /Vercel/, l + ': alojamiento del servicio');
});

test('los términos fijan la jurisdicción en General Pico (La Pampa) en los 6 idiomas, sin Buenos Aires', () => {
  for (const l of LANGS) {
    const t = text(T, l);
    assert.match(t, /General Pico/, l);
    assert.doesNotMatch(t, /Buenos Aires/, l);
  }
});

test('el respaldo semanal cumple lo que promete la política: nada con más de 90 días (en la carpeta local y en el segundo disco)', () => {
  const sh = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'respaldo-semanal.sh'), 'utf8');
  assert.match(sh, /date -v-90d/);
  assert.match(sh, /remove_old "\$EXTRA"/);
  assert.match(sh, /remove_old "\$DEST"/);
  assert.match(sh, /tail -n \+3/, 'siempre quedan las 2 más nuevas');
  assert.match(sh, /tail -n \+13/, 'se conservan los últimos 12');
});

test('no mencionan la verificación en dos pasos (se quitó de la app; el ingreso biométrico se agregará al lanzar)', () => {
  const bad = /(dos pasos|two-step|duas etapas|deux étapes|due passaggi|zwei Schritten|2FA)/i;
  for (const doc of [P, T]) for (const l of LANGS) assert.doesNotMatch(text(doc, l), bad, l);
});

test('edad mínima: 16 años en la política y en los Términos, igual que la pantalla de consentimiento; los Términos suman la declaración de autorización de padres para suscribirse de 16 a 17 (2026-12-12)', () => {
  for (const l of LANGS) {
    assert.match(P[l].sections[12].p[0], /16/, l); assert.match(T[l].sections[2].p[0], /16/, l);
    assert.doesNotMatch(P[l].sections[12].p[0] + T[l].sections[2].p[0], /17/, l + ': la autorización de 16 a 17 va en un párrafo aparte de los Términos');
    assert.match(T[l].sections[2].p[1], /16/, l); assert.match(T[l].sections[2].p[1], /17/, l);
  }
  const app = fs.readFileSync(path.join(__dirname, '..', 'locales', 'es.js'), 'utf8');
  assert.match(app, /16/, 'la pantalla de consentimiento exige 16+');
});

test('Strava ya no se nombra en la política, los términos ni la página de borrado (se saca al lanzar)', () => {
  for (const f of ['js/legal-privacy.js', 'js/legal-terms.js', 'eliminar-cuenta.html']) {
    assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8'), /Strava/, f);
  }
});

test('Huawei figura en la política y los términos en los 6 idiomas, y sus carreras no van a la IA', () => {
  for (const l of LANGS) {
    const pol = JSON.stringify(P[l]), ter = JSON.stringify(T[l]);
    assert.match(pol, /Huawei Health/, l + ': la política nombra Huawei Health');
    assert.match(ter, /Huawei/, l + ': los términos nombran Huawei');
    assert.match(P[l].sections[4].p[1], /Polar[^;]*Huawei/, l + ': las carreras de Huawei no se mandan a Zonda');
    assert.ok(P[l].sections[5].ul.some(x => /^<strong>Huawei Health/.test(x)), l + ': hay un apartado de Huawei en destinatarios');
  }
});