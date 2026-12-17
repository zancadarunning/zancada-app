// mobile/ios-setup/aplicar-info-plist.js
//
// `npx cap add ios` genera un Info.plist SIN los textos de permisos ni los modos en segundo plano. Sin ellos iOS no muestra nunca el aviso de ubicación (la app
// dice "sin permiso" sin preguntar) ni deja guardar el video de la carrera en Fotos. Este script los agrega al Info.plist del proyecto iOS. Es idempotente: se puede
// correr las veces que haga falta (después de cada `npx cap add ios`) y no duplica nada.
//
// Uso, desde la carpeta mobile/:   node ios-setup/aplicar-info-plist.js
// (o con otra ruta:                 node ios-setup/aplicar-info-plist.js /ruta/a/Info.plist)
const fs = require('fs');
const path = require('path');

const STRINGS = {
  NSLocationWhenInUseUsageDescription: 'Zancada usa tu ubicación para medir la distancia, el ritmo y el recorrido de tus carreras y mostrarlos en el mapa.',
  NSLocationAlwaysAndWhenInUseUsageDescription: 'Zancada sigue tu ubicación con la pantalla apagada para no perder el recorrido de tu carrera mientras corres.',
  NSPhotoLibraryAddUsageDescription: 'Zancada guarda en tus Fotos el video de tu recorrido cuando tocas Descargar.',
  // La foto de perfil usa un selector de archivos (<input type=file accept=image/*>) que en iPhone ofrece "Tomar foto": sin este texto, tocar esa opcion cierra la app de golpe.
  // Cadencia en vivo (CMPedometer): ver ios-setup/live-activity/ZancadaCadencePlugin.swift
  NSMotionUsageDescription: 'Zancada usa el sensor de movimiento para contar tus pasos y mostrar la cadencia mientras corres.',
  NSCameraUsageDescription: 'Zancada usa la cámara solo si eliges tomar una foto para tu perfil.'
};
// La app esta pensada para ir en vertical (la barra de abajo tapa media pantalla en horizontal). Solo iPhone: el iPad conserva todas las orientaciones (Apple lo exige si no es pantalla completa).
const IPHONE_ORIENTATIONS = ['UIInterfaceOrientationPortrait'];
// Live Activity de la carrera (pantalla bloqueada / Dynamic Island): ver ios-setup/live-activity/. FrequentUpdates deja actualizar distancia y ritmo cada pocos segundos.
const LIVE_ACTIVITY_KEYS = ['NSSupportsLiveActivities', 'NSSupportsLiveActivitiesFrequentUpdates'];
const BACKGROUND_MODES = ['location', 'audio'];   // location: el GPS sigue con la pantalla apagada; audio: la voz del entrenador durante la carrera

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function patchInfoPlist(xml) {
  let out = xml;
  const add = [];
  for (const [key, value] of Object.entries(STRINGS)) {
    if (!out.includes('<key>' + key + '</key>')) add.push('\t<key>' + key + '</key>\n\t<string>' + esc(value) + '</string>');
  }
  for (const key of LIVE_ACTIVITY_KEYS) {
    if (!out.includes('<key>' + key + '</key>')) add.push('\t<key>' + key + '</key>\n\t<true/>');
  }
  if (!out.includes('<key>UIBackgroundModes</key>')) {
    add.push('\t<key>UIBackgroundModes</key>\n\t<array>\n' + BACKGROUND_MODES.map(m => '\t\t<string>' + m + '</string>').join('\n') + '\n\t</array>');
  } else {
    // ya existe la lista: se agregan solo los modos que falten
    out = out.replace(/(<key>UIBackgroundModes<\/key>\s*<array>)([\s\S]*?)(<\/array>)/, (all, open, body, close) => {
      const missing = BACKGROUND_MODES.filter(m => !body.includes('<string>' + m + '</string>'));
      return open + body + missing.map(m => '\n\t\t<string>' + m + '</string>').join('') + (missing.length ? '\n\t' : '') + close;
    });
  }
  // Cifrado: la app solo usa conexiones seguras estandar (HTTPS/TLS del sistema), que Apple considera exentas: evita la pregunta de cumplimiento en cada subida a TestFlight/App Store.
  // Apple revisa que cada modo en segundo plano se use de verdad (2.5.4): "external-accessory" (accesorios MFi) no lo usamos, asi que si el proyecto lo trae se saca.
  out = out.replace(/\n\t\t<string>external-accessory<\/string>/g, '');
  if (!out.includes('<key>ITSAppUsesNonExemptEncryption</key>')) add.push('\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>');
  // Orientacion del iPhone: solo vertical (la clave "~ipad" no se toca).
  const orient = '<key>UISupportedInterfaceOrientations</key>\n\t<array>\n' + IPHONE_ORIENTATIONS.map(o => '\t\t<string>' + o + '</string>').join('\n') + '\n\t</array>';
  if (/<key>UISupportedInterfaceOrientations<\/key>\s*<array>/.test(out)) {
    out = out.replace(/<key>UISupportedInterfaceOrientations<\/key>\s*<array>[\s\S]*?<\/array>/, orient);
  } else {
    add.push('\t' + orient);
  }
  if (!add.length) return out;
  const i = out.lastIndexOf('</dict>');
  if (i < 0) throw new Error('Info.plist inesperado: no se encontró </dict>');
  return out.slice(0, i) + add.join('\n') + '\n' + out.slice(i);
}

module.exports = { patchInfoPlist, STRINGS, BACKGROUND_MODES, IPHONE_ORIENTATIONS, LIVE_ACTIVITY_KEYS };

if (require.main === module) {
  const file = process.argv[2] || path.join(__dirname, '..', 'ios', 'App', 'App', 'Info.plist');
  // Se lee directo y se atiende el error (sin "existsSync" antes: el archivo podria cambiar entre la comprobacion y la lectura)
  let before;
  try { before = fs.readFileSync(file, 'utf8'); } catch (e) { console.error('No se pudo leer ' + file + ' (' + e.code + '). Corre antes `npx cap add ios`.'); process.exit(1); }
  const after = patchInfoPlist(before);
  if (after === before) console.log('Info.plist ya tenía todo: sin cambios.');
  else { fs.writeFileSync(file, after); console.log('Info.plist actualizado: permisos de ubicación y Fotos, y modos en segundo plano (location, audio).'); }
}
