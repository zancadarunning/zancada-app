// api/_lib/elevation.js
//
// Subida y bajada acumuladas a partir de una serie de altitudes. MISMO cálculo que elevationGainLoss() de app.js (las carreras grabadas en la app):
//  1) se alisa la altura con un promedio móvil de 5 puntos (±2), que quita el ruido de punto a punto del GPS o del barómetro;
//  2) solo cuenta un cambio cuando se aleja 3 m o más del último punto de referencia (histéresis): las oscilaciones menores no suman ni a la subida ni a la bajada.
// Antes los servidores sumaban cada diferencia cruda entre dos puntos consecutivos, y el ruido inflaba la subida y la bajada por igual (un recorrido plano de 15 km marcaba decenas de metros).
// Devuelve {gain, loss} sin redondear, o null si no hay al menos dos alturas numéricas.
function elevationGainLoss(alts) {
  const a = (Array.isArray(alts) ? alts : []).filter(v => typeof v === 'number' && Number.isFinite(v));
  if (a.length < 2) return null;
  const sm = a.map((_, i) => {
    let sum = 0, n = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(a.length - 1, i + 2); j++) { sum += a[j]; n++; }
    return sum / n;
  });
  let anchor = sm[0], gain = 0, loss = 0;
  for (let i = 1; i < sm.length; i++) {
    const d = sm[i] - anchor;
    if (d >= 3) { gain += d; anchor = sm[i]; }
    else if (d <= -3) { loss += -d; anchor = sm[i]; }
  }
  return { gain, loss };
}

module.exports = { elevationGainLoss };
