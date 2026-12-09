// Textos de avisos y errores: lo que ve la persona cuando algo falla no debe traer mensajes técnicos crudos ni jerga.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];
function load(lang) {
  const w = { I18N: {} }; w.window = w; vm.createContext(w);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'locales', lang + '.js'), 'utf8'), w);
  return w.I18N[lang];
}
const dict = Object.fromEntries(LANGS.map(l => [l, load(l)]));

test('el aviso de sincronización fallida no muestra el mensaje técnico del navegador, en ningún idioma', () => {
  // callSyncEndpoint devuelve e.message ("Failed to fetch", "Load failed"...): en inglés y sin sentido para quien usa la app en otro idioma.
  for (const l of LANGS) {
    const s = dict[l].plan_sync_error;
    assert.ok(s && s.length > 20, l + ' tiene texto');
    assert.ok(!s.includes('{e}'), l + ' no debe mostrar el error crudo: ' + s);
  }
});

test('el texto del correo de confirmación en español no usa jerga', () => {
  assert.ok(!/te metemos/i.test(dict.es.confirm_email_lead), dict.es.confirm_email_lead);
  assert.match(dict.es.confirm_email_lead, /te damos acceso a la app en cuanto lo confirmes/);
});

test('los avisos de error en español terminan en punto y usan "intentarlo"', () => {
  assert.match(dict.es.load_error_text, /vuelve a intentarlo\.$/);
  for (const k of ['rd_video_save_error', 'share_copy_error', 'share_save_error', 'rd_video_error']) assert.match(dict.es[k], /\.$/, k);
});
