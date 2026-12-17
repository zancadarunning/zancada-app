// Live Activity de la carrera en el iPhone (mobile/ios-setup/live-activity/): el plugin Swift tiene que hablar el mismo idioma que app.js
// (pushRunNotification / clearRunNotification) y el script tiene que dejar el target armado.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'mobile', 'ios-setup', 'live-activity');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('el plugin de iOS se llama igual que el de app.js y trae update y clear', () => {
  const swift = read('ZancadaRunNotificationPlugin.swift');
  assert.match(swift, /jsName = "ZancadaRunNotification"/);
  assert.match(app, /Capacitor\.Plugins\.ZancadaRunNotification/);
  assert.match(swift, /CAPPluginMethod\(name: "update"/);
  assert.match(swift, /CAPPluginMethod\(name: "clear"/);
  assert.match(swift, /iOS 16\.2/, "solo desde iOS 16.2; antes no hace nada");
});

test('el plugin lee las mismas claves que manda pushRunNotification', () => {
  const swift = read('ZancadaRunNotificationPlugin.swift');
  const sent = app.slice(app.indexOf('p.update({'), app.indexOf('}).catch', app.indexOf('p.update({')));
  for (const k of ['title', 'dist', 'distLabel', 'timeLabel', 'pace', 'paceLabel', 'elapsedSec', 'running']) {
    assert.match(sent, new RegExp('\\b' + k + '\\b'), 'app.js manda ' + k);
    assert.match(swift, new RegExp('"' + k + '"'), 'el plugin lee ' + k);
  }
});

test('ViewController registra el plugin y la extensión es un widget (Live Activity) con la misma estructura de datos', () => {
  assert.match(read('ViewController.swift'), /registerPluginInstance\(ZancadaRunNotificationPlugin\(\)\)/);
  assert.match(read('Info.plist'), /com\.apple\.widgetkit-extension/);
  assert.match(read('RunLiveActivity.swift'), /ActivityConfiguration\(for: ZancadaRunAttributes\.self\)/);
  assert.match(read('RunLiveActivity.swift'), /DynamicIsland/);
  assert.match(read('ZancadaRunAttributes.swift'), /struct ZancadaRunAttributes: ActivityAttributes/);
});

test('el script agrega la extensión, la incrusta en la app y comparte ZancadaRunAttributes con los dos targets', () => {
  const rb = read('agregar-live-activity.rb');
  assert.match(rb, /new_target\(:app_extension, 'RunLiveActivity'/);
  assert.match(rb, /org\.zancada\.app\.RunLiveActivity/);
  assert.match(rb, /plug_ins/);
  assert.match(rb, /app\.add_file_references\(\[plugin, cadence, vc, attrs, intent\]\)/);
  assert.match(rb, /ext\.add_file_references\(\[attrs, intent, widget\]\)/);
});

test('el botón de pausa de la carrera en vivo avisa al plugin, que manda "toggle" a app.js', () => {
  const intent = read('TogglePauseIntent.swift');
  assert.match(intent, /struct TogglePauseIntent: LiveActivityIntent/);
  assert.match(intent, /zancadaTogglePause/);
  assert.match(read('ZancadaRunNotificationPlugin.swift'), /notifyListeners\("toggle"/);
  assert.match(read('RunLiveActivity.swift'), /Button\(intent: TogglePauseIntent\(\)\)/);
  assert.match(app, /addListener\('toggle'/);
});
