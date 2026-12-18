// api/app-version.js
//
// Versión mínima de la app nativa. La app (Android e iPhone) lo consulta al abrirse: si su versión es menor que la mínima
// de su plataforma, muestra el aviso "Actualiza para seguir" sin botón de cerrar. Si no, el aviso es opcional y lo decide
// la tienda (Google Play / App Store). Para volver una actualización obligatoria se sube `min` acá y se despliega.
//
// Reglas para tocar estos números:
//  - NUNCA poner `min` más alto que la versión que Google o Apple están revisando: bloquearía al revisor.
//  - Android: `min` es el versionCode (número entero de android/app/build.gradle). iPhone: `min` es la versión (1.0.34).
//  - `min` en 0 / '0' = nada es obligatorio (valor normal).
//  - `appId` de iPhone: el ID numérico de la ficha en la App Store (se conoce al publicar); vacío = el aviso de iPhone no abre la tienda.
// Público, sin datos de nadie ni base de datos.
const { applyCors, isPreflight } = require('./_lib/cors');

const CONFIG = {
  android: { min: 0, latestName: '1.0.34' },
  ios: { min: '0', appId: '' }
};

module.exports = (req, res) => {
  applyCors(req, res);
  if (isPreflight(req, res)) return;
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.status(405).json({ error: 'Method not allowed' }); return; }
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=300');
  res.status(200).json(CONFIG);
};
module.exports.CONFIG = CONFIG;
