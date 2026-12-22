// api/_lib/huawei-activity-helpers.js
//
// Conexión con Huawei Health Kit (API REST en la nube, "Server-to-Server"). Equivalente a
// wahoo-activity-helpers.js / polar-activity-helpers.js. Va por el servidor: sirve para cualquier
// celular (Android, iPhone o la web), porque Zancada le pide los datos a la nube de Huawei con el
// permiso que dio la persona con su cuenta de Huawei.
//
// FUENTES (documentación oficial de Huawei, leída el 2026-11-18):
//  - Autorización y renovación del token:
//      https://developer.huawei.com/consumer/en/doc/HMSCore-Guides/auth-example-0000001054581058
//  - Listar carreras:  GET /healthkit/v2/activityRecords?startTime=&endTime=  (ms, máximo 31 días)
//      https://developer.huawei.com/consumer/en/doc/HMSCore-References/activityrecords_list-0000001050114862
//  - Tipos de ejercicio: correr = 56, cinta = 57, running en interior = 128, trail = 130
//      https://developer.huawei.com/consumer/en/doc/HMSCore-Guides/introduction-fitness-record-data-0000001131831088
//  - Cancelar la autorización: DELETE /healthkit/v2/consents/{appId}
//      https://developer.huawei.com/consumer/en/doc/HMSCore-References/cancel-scopes-0000001059462192
//
// SIN VERIFICAR TODAVÍA (se confirma con la primera cuenta de prueba cuando Huawei apruebe la solicitud):
//  - Los nombres de campo de la frecuencia cardíaca y de las calorías dentro de "dataSummary": se leen de
//    forma defensiva (ver pick()) y, si no aparecen, la carrera se importa igual sin ese dato.
//  - La ruta GPS y los parciales: esta primera versión NO los trae (solo el resumen de cada carrera).
//
// PRIVACIDAD: las carreras de Huawei NO se mandan a Zonda ni a ninguna IA (ver AI_RESTRICTED_SOURCES en
// app.js, RESTRICTED_SOURCES en notify-new-run.js y la sección 4 de la política de privacidad).

const { encToken } = require('./token-crypto');
const { safeId } = require('./safe-id');
const { sanitizeActivityNumbers } = require('./activity-sanity.js');
const { fetchWithTimeout } = require('./fetch-with-timeout');
const { buildSplitsAndSeriesFromFitRecords } = require('./fit-activity-helpers');

const OAUTH_TOKEN_URL = 'https://oauth-login.cloud.huawei.com/oauth2/v3/token';
const HEALTH_API = 'https://health-api.cloud.huawei.com/healthkit/v2';
const RUNNING_ACTIVITY_TYPES = new Set([56, 57, 128, 130]);
const MAX_RANGE_MS = 31 * 24 * 3600 * 1000;   // Huawei no acepta rangos de más de 31 días

const T = {
  distance: 'com.huawei.continuous.distance.total',
  hr: 'com.huawei.continuous.exercise_heart_rate.statistics',
  calories: 'com.huawei.continuous.calories.burnt.total',
  cadence: 'com.huawei.continuous.steps.rate.statistics',
  altitude: 'com.huawei.continuous.altitude.statistics'
};

function isRunningActivityType(t) { return RUNNING_ACTIVITY_TYPES.has(Number(t)); }

// "+0800" o "-0300" -> minutos de diferencia con UTC (0 si no se entiende)
function tzOffsetMinutes(tz) {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(String(tz || '').trim());
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (parseInt(m[2], 10) * 60 + parseInt(m[3], 10));
}

// ISO con el desfase real (2026-11-18T10:30:00+08:00): los primeros 10 caracteres son la fecha LOCAL de la carrera
// (igual que Polar) y, al mismo tiempo, el instante sigue siendo correcto para detectar duplicados contra otras fuentes.
function localIsoWithOffset(startMs, tz) {
  const off = tzOffsetMinutes(tz);
  const wall = new Date(startMs + off * 60000).toISOString().slice(0, 19);
  const sign = off < 0 ? '-' : '+', abs = Math.abs(off);
  return `${wall}${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

function getMondayISO(dateStr) {
  const dt = new Date(dateStr + 'T00:00:00Z');
  const day = dt.getUTCDay();
  dt.setUTCDate(dt.getUTCDate() + (day === 0 ? -6 : 1 - day));
  return dt.toISOString().slice(0, 10);
}

// Busca en activitySummary.dataSummary el dato de un tipo y devuelve el valor numérico del campo pedido
// (o del primero si el campo no aparece). Devuelve null si no hay nada utilizable.
function pickExact(record, typeName, fieldName) {
  const list = record && record.activitySummary && Array.isArray(record.activitySummary.dataSummary) ? record.activitySummary.dataSummary : [];
  const item = list.find(d => d && d.dataTypeName === typeName);
  const f = item && Array.isArray(item.value) ? item.value.find(v => v && v.fieldName === fieldName) : null;
  if (!f) return null;
  const raw = f.floatValue ?? f.intValue ?? f.doubleValue;
  return raw != null && Number.isFinite(Number(raw)) ? Number(raw) : null;
}

function pick(record, typeName, fieldName) {
  const list = record && record.activitySummary && Array.isArray(record.activitySummary.dataSummary) ? record.activitySummary.dataSummary : [];
  const item = list.find(d => d && d.dataTypeName === typeName);
  if (!item || !Array.isArray(item.value)) return null;
  const f = item.value.find(v => v && v.fieldName === fieldName) || item.value[0];
  if (!f) return null;
  for (const k of ['floatValue', 'intValue', 'doubleValue']) {
    const n = Number(f[k]);
    if (f[k] != null && Number.isFinite(n)) return n;
  }
  return null;
}

// ¿Es una carrera que se hizo de verdad? (tipo de correr, con duración o distancia reales)
function isImportableRecord(r) {
  if (!r || !isRunningActivityType(r.activityType)) return false;
  const start = Number(r.startTime), end = Number(r.endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return false;
  const dist = pick(r, T.distance, 'distance');
  return (dist != null && dist > 0) || (Number(r.activeTime) > 0);
}

// Técnica de carrera y otros totales del resumen. Huawei no publica las unidades: cada valor solo se guarda si cae en el rango
// lógico de la suya (un 0 suele ser "el reloj no lo mide"). La pisada se guarda como porcentaje, así la unidad no importa.
const POSTURE = 'com.huawei.continuous.run.posture.statistics';
function formFromSummary(r) {
  const out = {};
  const put = (key, v, min, max, decimals) => { if (v != null && v >= min && v <= max) out[key] = Number(v.toFixed(decimals || 0)); };
  const p = name => pickExact(r, POSTURE, name);
  put('contactMs', p('avg_ground_contact_time'), 100, 600);
  put('flightMs', p('avg_hang_time'), 20, 600);
  put('flightRatio', p('avg_ground_hang_time_rate'), 0.05, 100, 2);
  const osc = p('avg_vertical_oscillation');
  put('oscillationCm', osc != null && osc > 30 ? osc / 10 : osc, 2, 25, 1);   // algunos relojes la mandan en milímetros
  put('verticalRatio', p('avg_vertical_ratio'), 2, 30, 1);
  put('balance', p('avg_gc_time_balance'), 30, 70, 1);
  put('swingDeg', p('avg_swing_angle'), 5, 180);
  put('eversionDeg', p('avg_eversion_excursion'), 0.5, 45, 1);
  put('impactG', p('avg_ground_impact_acceleration'), 0.5, 40, 1);
  const strike = ['fore_foot_strike_pattern', 'whole_foot_strike_pattern', 'hind_foot_strike_pattern'].map(n => Math.max(0, p(n) || 0));
  const total = strike[0] + strike[1] + strike[2];
  if (total > 0) [out.foreFoot, out.midFoot, out.rearFoot] = strike.map(v => Math.round(v * 100 / total));
  put('maxCadence', pickExact(r, T.cadence, 'max'), 100, 300);
  put('steps', pickExact(r, 'com.huawei.continuous.steps.total', 'steps'), 1, 200000);
  put('maxAltitude', pickExact(r, T.altitude, 'max'), -500, 9000);
  put('minAltitude', pickExact(r, T.altitude, 'min'), -500, 9000);
  return Object.keys(out).length ? out : null;
}

function recordToRun(r) {
  const startMs = Number(r.startTime), endMs = Number(r.endTime);
  const iso = localIsoWithOffset(startMs, r.timeZone);
  const localDate = iso.slice(0, 10);
  const distM = pick(r, T.distance, 'distance');
  const activeMs = Number(r.activeTime) > 0 ? Number(r.activeTime) : (endMs - startMs);
  const avgHr = pick(r, T.hr, 'avg'), maxHr = pick(r, T.hr, 'max');
  const cal = pick(r, T.calories, 'calories_total');
  const cad = pick(r, T.cadence, 'avg');
  // pick() cae al primer valor si no está el campo: para el desnivel eso daría la altura máxima, así que se busca exacto
  const up = pickExact(r, T.altitude, 'ascent_total'), down = pickExact(r, T.altitude, 'descent_total');
  return sanitizeActivityNumbers({
    id: 'huawei_' + safeId(r.id),
    huaweiId: String(r.id),
    date: iso,
    name: r.name ? String(r.name).slice(0, 80) : null,
    distanceKm: (distM || 0) / 1000,
    durationSec: Math.round(activeMs / 1000),
    elevationGain: up != null && up >= 0 ? Math.round(up) : null,
    elevationLoss: down != null ? Math.round(Math.abs(down)) : null,
    avgHr: avgHr ? Math.round(avgHr) : null,
    maxHr: maxHr ? Math.round(maxHr) : null,
    avgCadence: cad >= 100 && cad <= 260 ? Math.round(cad) : null,   // pasos por minuto
    calories: cal ? Math.round(cal) : null,
    form: formFromSummary(r),
    hrLog: [],
    points: [],
    splits: splitsFromPaceMap(r),
    shoeId: null,
    source: 'huawei',
    planMonday: getMondayISO(localDate),
    planDayIndex: (new Date(localDate + 'T00:00:00Z').getUTCDay() + 6) % 7
  });
}

// ---- Muestras de una carrera (mapa y gráficos) ----
// La lista de carreras trae solo el resumen; con detailDataType agrega details[].samplePoints (tiempos en nanosegundos).
// Se pide un tipo por vez: si falta el permiso de uno, los demás llegan igual.
const DETAIL_TYPES = {
  location: 'com.huawei.instantaneous.location.sample',
  hr: 'com.huawei.instantaneous.exercise_heart_rate',
  speed: 'com.huawei.instantaneous.speed',
  cadence: 'com.huawei.instantaneous.steps.rate',
  altitude: 'com.huawei.instantaneous.altitude'
};
const MAX_MAP_POINTS = 500;

async function fetchRunDetail(accessToken, record) {
  const out = { samples: {}, status: {}, fields: {} };
  await Promise.all(Object.keys(DETAIL_TYPES).map(async key => {
    const url = `${HEALTH_API}/activityRecords?startTime=${Number(record.startTime)}&endTime=${Number(record.endTime)}&detailDataType=${DETAIL_TYPES[key]}`;
    try {
      const res = await fetchWithTimeout(url, { headers: healthHeaders(accessToken) }, 6000);
      out.status[key] = res.status;
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      const found = ((data && data.activityRecord) || []).find(a => a && String(a.id) === String(record.id));
      const points = [];
      for (const d of (found && found.details) || []) for (const p of (d && d.samplePoints) || []) {
        const at = Number(p && p.startTime) / 1e6;   // ns -> ms
        const values = {};
        for (const v of (p && p.value) || []) {
          const n = Number(v && (v.floatValue ?? v.intValue ?? v.doubleValue));
          if (v && Number.isFinite(n)) values[String(v.fieldName)] = n;
        }
        if (Number.isFinite(at) && Object.keys(values).length) points.push({ at, values });
      }
      out.samples[key] = points.sort((a, b) => a.at - b.at);
      if (points.length) out.fields[key] = Object.keys(points[0].values);
    } catch (e) { out.status[key] = 'error'; }
  }));
  return out;
}

function meters(a, b) {
  const rad = x => x * Math.PI / 180, dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

// Saca las posiciones falsas. Huawei mete puntos como latitud 90 (marca de pausa o sin señal), que dibujaban una línea
// hasta otro país; y se descarta todo salto suelto imposible corriendo (más de 200 m ida y vuelta a más de 20 m/s).
function cleanLocations(list) {
  const ok = (list || []).filter(p => {
    const lat = p.values.latitude, lon = p.values.longitude;
    return Math.abs(lat) < 89 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
  });
  const jump = (a, b) => {
    const d = meters({ lat: a.values.latitude, lon: a.values.longitude }, { lat: b.values.latitude, lon: b.values.longitude });
    return d > 200 && d / Math.max((b.at - a.at) / 1000, 1) > 20;
  };
  return ok.filter((p, i) => {
    const prev = ok[i - 1], next = ok[i + 1];
    if (prev && next) return !(jump(prev, p) && jump(p, next));
    const near = prev || next, after = prev ? ok[i - 2] : ok[i + 2];   // extremos: solo si el vecino sí concuerda con el siguiente
    return !(near && after && jump(prev ? near : p, prev ? p : near) && !jump(prev ? after : near, prev ? near : after));
  });
}

// Completa una carrera (la de recordToRun) con mapa, series y datos por parcial a partir de las muestras. No inventa nada:
// sin muestras de un tipo, ese dato queda como estaba.
function addDetail(run, record, detail) {
  const s = detail.samples || {}, t0 = Number(record.startTime);
  const bySec = new Map();
  const at = ms => { const k = Math.round((ms - t0) / 1000); if (!bySec.has(k)) bySec.set(k, { sec: k }); return bySec.get(k); };
  const first = v => Object.values(v)[0];
  for (const p of cleanLocations(s.location)) Object.assign(at(p.at), { lat: p.values.latitude, lon: p.values.longitude });
  for (const p of s.hr || []) { const v = p.values.bpm ?? first(p.values); if (v >= 30 && v <= 250) at(p.at).heartRate = v; }
  for (const p of s.speed || []) { const v = p.values.speed ?? first(p.values); if (v >= 0 && v < 15) at(p.at).speed = v; }
  for (const p of s.cadence || []) { const v = first(p.values); if (v >= 0 && v <= 260) at(p.at).cadence = v; }
  for (const p of s.altitude || []) { const v = p.values.altitude ?? first(p.values); if (v > -500 && v < 9000) at(p.at).altitude = v; }
  const rows = [...bySec.values()].sort((a, b) => a.sec - b.sec);
  if (rows.length < 2) return run;

  // sin permiso de velocidad, sale de las posiciones (tramos de al menos 10 s, para que el ruido del GPS no la dispare)
  if (!rows.some(r => r.speed != null)) {
    let from = null;
    for (const r of rows) {
      if (r.lat == null) continue;
      if (!from) { from = r; continue; }
      const dt = r.sec - from.sec;
      if (dt < 10) continue;
      const v = meters(from, r) / dt;
      if (v < 15) r.speed = v;
      from = r;
    }
  }
  // distancia acumulada: por las posiciones; sin ellas, por la velocidad. Se ajusta al total que informa el reloj.
  const useGps = rows.filter(r => r.lat != null).length > 1;
  const hasSpeed = rows.some(r => r.speed != null);
  let dist = 0, prevGps = null, prevSec = rows[0].sec, prevSpeed = 0;
  for (const r of rows) {
    if (useGps) { if (r.lat != null) { if (prevGps) dist += meters(prevGps, r); prevGps = r; } }
    else if (hasSpeed) { if (r.speed != null) prevSpeed = r.speed; dist += prevSpeed * Math.min(r.sec - prevSec, 30); }
    else dist = r.sec;   // sin posición ni velocidad solo sirve para repartir las muestras de pulso en el tiempo
    prevSec = r.sec; r.distance = dist;
  }
  const total = run.distanceKm * 1000, k = dist > 0 && total > 0 ? total / dist : 0;
  let alt = null;
  const fitRecords = rows.map(r => {
    if (r.altitude != null) alt = r.altitude;
    return { timestamp: new Date(t0 + r.sec * 1000), distance: r.distance * k, heartRate: r.heartRate, speed: r.speed, cadence: r.cadence, altitude: alt == null ? undefined : alt };
  });
  const built = buildSplitsAndSeriesFromFitRecords(fitRecords);
  if (built.series && ((built.series.hr || []).some(v => v != null) || (built.series.paceMin || []).some(v => v != null))) run.series = built.series;

  if (useGps) {
    let lastAlt = null;
    const pts = [];
    for (const r of rows) {
      if (r.altitude != null) lastAlt = r.altitude;
      if (r.lat != null) pts.push({ lat: Math.round(r.lat * 1e6) / 1e6, lon: Math.round(r.lon * 1e6) / 1e6, t: r.sec, alt: lastAlt == null ? null : Math.round(lastAlt * 10) / 10 });
    }
    run.points = pts.length <= MAX_MAP_POINTS ? pts : Array.from({ length: MAX_MAP_POINTS }, (_, i) => pts[Math.round(i * (pts.length - 1) / (MAX_MAP_POINTS - 1))]);
  }

  // los parciales oficiales del reloj mandan; las muestras solo les agregan pulso, cadencia y desnivel
  const measured = useGps || hasSpeed ? built.splits : [];
  if (!run.splits.length) run.splits = measured;
  else if (measured.length === run.splits.length) run.splits = run.splits.map((x, i) => ({ ...x, avgHr: measured[i].avgHr, avgCadence: measured[i].avgCadence, elevGain: measured[i].elevGain }));
  return run;
}

function healthHeaders(accessToken) {
  const h = { 'Content-Type': 'application/json; charset=UTF-8', Authorization: `Bearer ${accessToken}` };
  if (process.env.HUAWEI_CLIENT_ID) h['x-client-id'] = process.env.HUAWEI_CLIENT_ID;
  return h;
}

// Parciales por km a partir de paceSummary.paceMap ({"1.0": seg/km, "2.0": ..., "2.170": seg/km del último tramo incompleto}).
// El tramo incompleto se rotula con su fracción (0.17), igual que en las otras marcas.
function splitsFromPaceMap(r) {
  const map = r && r.activitySummary && r.activitySummary.paceSummary && r.activitySummary.paceSummary.paceMap;
  if (!map || typeof map !== 'object') return [];
  const rows = Object.keys(map).map(k => ({ at: Number(k), sec: Number(map[k]) }))
    .filter(x => x.at > 0 && x.at < 500 && x.sec >= 100 && x.sec <= 3600).sort((a, b) => a.at - b.at);
  return rows.map((x, i) => {
    const len = x.at - (i ? rows[i - 1].at : 0);
    const km = len > 0.999 ? i + 1 : Math.min(Math.round(len * 100) / 100, 0.99);
    return { km, paceMin: Math.round(x.sec / 60 * 100) / 100, avgHr: null, avgCadence: null };
  }).filter(x => x.km > 0);
}

// Carreras entre dos instantes (ms). Sigue el cursor si hay más datos (tope de páginas para no colgar la función).
// Devuelve { ok, status, privacy, records } -- privacy viene del encabezado x-health-app-privacy
// (1 = autorizado, 2 = sin autorizar en Huawei Health, 3 = no es usuario de Huawei Health).
async function fetchRunRecords(accessToken, startMs, endMs) {
  const start = Math.max(startMs, endMs - MAX_RANGE_MS);
  const records = [];
  let privacy = null;
  let url = `${HEALTH_API}/activityRecords?startTime=${Math.floor(start)}&endTime=${Math.floor(endMs)}`;   // sin filtrar por tipo en el pedido (la doc no aclara cómo se manda una lista): se filtra acá, con isImportableRecord
  for (let page = 0; page < 5 && url; page++) {
    const res = await fetchWithTimeout(url, { headers: healthHeaders(accessToken) });
    if (page === 0) privacy = Number(res.headers && res.headers.get && res.headers.get('x-health-app-privacy')) || null;
    if (!res.ok) return { ok: false, status: res.status, privacy, records };
    const data = await res.json().catch(() => ({}));
    for (const r of (data && data.activityRecord) || []) records.push(r);
    url = (data && data.hasMoreData && data.cursor) ? `${HEALTH_API}/activityRecords?cursor=${encodeURIComponent(data.cursor)}` : null;
  }
  return { ok: true, status: 200, privacy, records };
}

async function mergeHuaweiRuns(base, headers, userId, newRuns, mode) {
  if (!newRuns || !newRuns.length) return { merged: false };
  const res = await fetch(`${base}/rest/v1/rpc/merge_huawei_runs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ p_user_id: userId, p_new_runs: newRuns, p_mode: mode || 'skip' })
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`merge_huawei_runs rpc failed: ${res.status} ${text}`);
  }
  return { merged: true };
}

async function purgeHuaweiRunsForUser(base, headers, userId) {
  const res = await fetch(`${base}/rest/v1/rpc/purge_provider_runs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ p_user_id: userId, p_source: 'huawei' })
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`purge_provider_runs rpc failed: ${res.status} ${text}`);
  }
}

// El access_token de Huawei dura 1 hora (expires_in = 3600); el refresh_token, 180 días por defecto. La renovación NO devuelve un
// refresh_token nuevo: se sigue usando el que ya se tiene. Devuelve { accessToken, expiresAt } o null si el permiso ya no vale
// (cambió la contraseña, la persona quitó el acceso, etc.: hay que volver a conectar).
async function refreshHuaweiToken(base, headers, userId, refreshToken) {
  const tokenRes = await fetchWithTimeout(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: process.env.HUAWEI_CLIENT_ID,
      client_secret: process.env.HUAWEI_CLIENT_SECRET
    })
  });
  if (tokenRes.status >= 500 || tokenRes.status === 429) throw new Error('huawei token refresh unavailable: ' + tokenRes.status);
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenData.access_token) return null;
  // diagnóstico sin datos personales: qué permisos concedió Huawei de verdad (los no aprobados los quita sin avisar)
  console.log('huawei token scopes', String(tokenData.scope || '(sin dato)').replace(/https:\/\/www\.huawei\.com\/healthkit\//g, '').slice(0, 300));
  const expiresAt = Math.floor(Date.now() / 1000) + (Number(tokenData.expires_in) || 3600);
  await fetch(`${base}/rest/v1/huawei_connections?user_id=eq.${userId}`, {
    method: 'PATCH', headers,
    body: JSON.stringify({ access_token: encToken(tokenData.access_token), expires_at: expiresAt })
  });
  return { accessToken: tokenData.access_token, expiresAt };
}

// Revoca el permiso del lado de Huawei (best-effort). Sin deleteData: lo que Zancada creó en Huawei Health, si algo, lo borra Huawei a los 3 días.
async function cancelHuaweiConsent(accessToken) {
  const appId = process.env.HUAWEI_CLIENT_ID;
  if (!appId || !accessToken) return false;
  const res = await fetchWithTimeout(`${HEALTH_API}/consents/${encodeURIComponent(appId)}?deleteData=false`, { method: 'DELETE', headers: healthHeaders(accessToken) });
  return res.ok;
}

module.exports = {
  fetchRunDetail, addDetail,
  OAUTH_TOKEN_URL, HEALTH_API, RUNNING_ACTIVITY_TYPES, MAX_RANGE_MS,
  isRunningActivityType, isImportableRecord, recordToRun, tzOffsetMinutes, localIsoWithOffset,
  fetchRunRecords, mergeHuaweiRuns, purgeHuaweiRunsForUser, refreshHuaweiToken, cancelHuaweiConsent
};
