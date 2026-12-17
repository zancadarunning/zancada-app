// El Info.plist que genera `npx cap add ios` no trae los textos de permisos: sin ellos iOS no pregunta nunca por la ubicación. El script de mobile/ios-setup los agrega.
const test = require('node:test');
const assert = require('node:assert/strict');
const { patchInfoPlist, STRINGS } = require('../mobile/ios-setup/aplicar-info-plist');

const BASE = '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0">\n<dict>\n\t<key>CFBundleName</key>\n\t<string>App</string>\n</dict>\n</plist>\n';

test('agrega los textos de permisos y los modos en segundo plano', () => {
  const out = patchInfoPlist(BASE);
  for (const k of Object.keys(STRINGS)) assert.ok(out.includes('<key>' + k + '</key>'), k);
  assert.ok(/<key>UIBackgroundModes<\/key>\s*<array>\s*<string>location<\/string>\s*<string>audio<\/string>\s*<\/array>/.test(out));
  assert.ok(out.includes('<key>CFBundleName</key>'), 'no pierde lo que ya había');
});

test('es idempotente: correrlo dos veces no duplica nada', () => {
  const once = patchInfoPlist(BASE);
  assert.equal(patchInfoPlist(once), once);
});

test('si ya había modos en segundo plano, solo agrega los que faltan', () => {
  const withModes = BASE.replace('</dict>', '\t<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>remote-notification</string>\n\t</array>\n</dict>');
  const out = patchInfoPlist(withModes);
  assert.equal((out.match(/<key>UIBackgroundModes<\/key>/g) || []).length, 1);
  for (const m of ['remote-notification', 'location', 'audio']) assert.ok(out.includes('<string>' + m + '</string>'), m);
});

test('incluye el texto de permiso de la cámara (la foto de perfil ofrece "Tomar foto" y sin él la app se cierra)', () => {
  assert.ok(STRINGS.NSCameraUsageDescription && STRINGS.NSCameraUsageDescription.length > 10);
  assert.ok(patchInfoPlist(BASE).includes('<key>NSCameraUsageDescription</key>'));
});

test('declara el cifrado exento (solo HTTPS estándar) y deja el iPhone solo en vertical', () => {
  const out = patchInfoPlist(BASE);
  assert.ok(/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(out));
  assert.ok(/<key>UISupportedInterfaceOrientations<\/key>\s*<array>\s*<string>UIInterfaceOrientationPortrait<\/string>\s*<\/array>/.test(out));
});

test('si ya había orientaciones del iPhone las reemplaza por solo vertical y no toca las del iPad; es idempotente', () => {
  const con = BASE.replace('</dict>', '\t<key>UISupportedInterfaceOrientations</key>\n\t<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t\t<string>UIInterfaceOrientationLandscapeLeft</string>\n\t</array>\n\t<key>UISupportedInterfaceOrientations~ipad</key>\n\t<array>\n\t\t<string>UIInterfaceOrientationLandscapeRight</string>\n\t</array>\n</dict>');
  const out = patchInfoPlist(con);
  assert.ok(!/UIInterfaceOrientationLandscapeLeft/.test(out), 'el iPhone ya no gira');
  assert.ok(/UISupportedInterfaceOrientations~ipad<\/key>\s*<array>\s*<string>UIInterfaceOrientationLandscapeRight/.test(out), 'el iPad queda igual');
  assert.equal(patchInfoPlist(out), out);
});

test('Android también queda en vertical', () => {
  const fs = require('node:fs'), path = require('node:path');
  const m = fs.readFileSync(path.join(__dirname, '..', 'mobile', 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
  assert.match(m, /android:name="\.MainActivity"\s+android:screenOrientation="portrait"/);
});

test('saca el modo "external-accessory" si el proyecto lo trae (Apple pide que cada modo en segundo plano se use de verdad)', () => {
  const con = BASE.replace('</dict>', '\t<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>location</string>\n\t\t<string>audio</string>\n\t\t<string>external-accessory</string>\n\t</array>\n</dict>');
  const out = patchInfoPlist(con);
  assert.ok(!out.includes('external-accessory'));
  assert.ok(out.includes('<string>location</string>') && out.includes('<string>audio</string>'));
});

test('declara la Live Activity de la carrera (NSSupportsLiveActivities) y es idempotente', () => {
  const base = '<?xml version="1.0"?><plist version="1.0"><dict>\n\t<key>CFBundleName</key>\n\t<string>x</string>\n</dict></plist>';
  const once = patchInfoPlist(base);
  for (const k of ['NSSupportsLiveActivities', 'NSSupportsLiveActivitiesFrequentUpdates']) {
    assert.ok(new RegExp('<key>' + k + '</key>\\s*<true/>').test(once), k);
  }
  assert.equal(patchInfoPlist(once), once, 'correrlo de nuevo no cambia nada');
});
