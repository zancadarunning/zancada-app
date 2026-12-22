// api/_lib/huawei-plan-sync.js
//
// Deja en HUAWEI Health las sesiones de la semana, como hace coros-plan-sync.js. Lo comparten el endpoint que llama la app (huawei-push-plan.js) y el cron de la semana nueva.
//
// Diferencias con COROS: Huawei no tiene calendario (son "cursos" de una lista, por eso el nombre lleva la fecha), deja CREAR y ACTUALIZAR pero NO borrar. Entonces cada curso
// creado es un "casillero" que se REUTILIZA: los de días pasados o los de una sesión que se movió se reescriben con la sesión nueva, así la lista no crece semana a semana
// (Huawei admite hasta 500). El servidor recuerda cada uno en sent_notifications (tipo 'huawei_slot', período 'fecha|id|huella'; huella 'x' = reescrito como "sesión movida").

const crypto = require('crypto');
const { fetchWithTimeout } = require('./fetch-with-timeout');
const { buildHuaweiWorkout } = require('./huawei-workout-builder');

const WORKOUTS_URL = 'https://health-api.cloud.huawei.com/healthkit/v2/trainingplan/workouts';
const ROW_RE = /^(\d{4}-\d{2}-\d{2})\|([A-Za-z0-9_-]{1,64})\|([0-9a-f]{1,32}|x)$/;

const hashOf = w => crypto.createHash('sha256').update(JSON.stringify(w)).digest('hex').slice(0, 16);

async function call(accessToken, method, id, body) {
  const h = { 'Content-Type': 'application/json; charset=UTF-8', Authorization: `Bearer ${accessToken}` };
  if (process.env.HUAWEI_CLIENT_ID) h['x-client-id'] = process.env.HUAWEI_CLIENT_ID;
  const url = id ? `${WORKOUTS_URL}/${encodeURIComponent(id)}` : WORKOUTS_URL;
  try {
    const res = await fetchWithTimeout(url, { method, headers: h, body: JSON.stringify(id ? { workoutId: id, ...body } : body) }, 8000);
    const text = await res.text().catch(() => '');
    let newId = null;
    try { newId = JSON.parse(text).workoutId || null; } catch (e) { /* respuesta sin JSON */ }
    // al actualizar alcanza con el 2xx; al crear hace falta el id para poder actualizarlo después
    const ok = res.ok && !!(id || newId);
    // diagnóstico sin datos personales: el código y el mensaje de error de Huawei
    if (!ok) console.log('huawei plan: rejected', method, res.status, text.slice(0, 300));
    return { ok, status: res.status, id: String(newId || id || '') };
  } catch (e) {
    console.log('huawei plan: no response', method, e && e.message);
    return { ok: false, status: 0, id: '' };
  }
}

// Si Huawei rechaza el objetivo por distancia (400), se repite todo por tiempo.
async function send(accessToken, method, id, day, zones, labels) {
  const out = await call(accessToken, method, id, buildHuaweiWorkout(day, zones, labels));
  if (out.status !== 400) return out;
  return call(accessToken, method, id, buildHuaweiWorkout(day, zones, labels, { timeOnly: true }));
}

async function syncHuaweiPlan({ base, headers, userId, accessToken, days, zones, labels, keepDates, today, moved, force, todayFree }) {
  const filter = `${base}/rest/v1/sent_notifications?user_id=eq.${userId}&kind=eq.huawei_slot`;
  const res = await fetch(`${filter}&select=period&limit=200`, { headers });
  // sin saber qué hay en HUAWEI Health no se envía: se duplicaría todo (y no se puede borrar)
  if (!res.ok) throw new Error('huawei plan: no se pudo leer lo ya enviado');
  const slots = (await res.json()).map(r => String(r.period).match(ROW_RE)).filter(Boolean).map(m => ({ date: m[1], id: m[2], hash: m[3] }));

  const forget = id => fetch(`${filter}&period=like.*|${encodeURIComponent(id)}|*`, { method: 'DELETE', headers });
  const save = async (date, id, hash) => {
    await forget(id);
    await fetch(`${base}/rest/v1/sent_notifications`, { method: 'POST', headers: { ...headers, Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ user_id: userId, kind: 'huawei_slot', period: `${date}|${id}|${hash}` }) });
  };

  const wanted = new Set(days.map(d => d.date));
  const byDate = new Map();
  const free = [];
  // una sesión de HOY que ya no está suele ser una hecha: solo se toca si la app avisa que hoy no se corrió ni se salteó (todayFree: se movió o se canceló)
  const gone = s => (s.date > today ? keepDates.size > 0 || !!todayFree : s.date === today && !!todayFree) && !keepDates.has(s.date) && !wanted.has(s.date);
  for (const s of slots.sort((a, b) => a.date.localeCompare(b.date))) {
    if (wanted.has(s.date) && !byDate.has(s.date)) byDate.set(s.date, s);
    else if (s.date < today || gone(s)) free.push(s);
  }
  // primero se reutilizan las que hoy se ven mal (quitadas del plan), después las viejas
  free.sort((a, b) => Number(gone(b)) - Number(gone(a)));

  const out = { created: 0, updated: 0, skipped: 0, failed: 0, marked: 0, pushedDates: [], authError: false };
  const denied = r => r.status === 401 || r.status === 403;
  for (const day of days) {
    const slot = byDate.get(day.date) || free.shift();
    const hash = hashOf(buildHuaweiWorkout(day, zones, labels));
    if (slot && !force && slot.date === day.date && slot.hash === hash) { out.skipped++; out.pushedDates.push(day.date); continue; }
    let r = slot ? await send(accessToken, 'PUT', slot.id, day, zones, labels) : null;
    if (r && r.ok) { await save(day.date, slot.id, hash); out.updated++; out.pushedDates.push(day.date); continue; }
    if (r && denied(r)) { out.authError = true; break; }
    if (r && r.status !== 404 && r.status !== 400) { out.failed++; continue; }   // Huawei caído o saturado: se reintenta, sin crear otro
    if (r && r.status === 404) await forget(slot.id);   // ya no existe (lo borraron en HUAWEI Health)
    const lost = r && r.status !== 404 ? slot.id : null;
    r = await send(accessToken, 'POST', null, day, zones, labels);
    // con un 400 el curso viejo solo se olvida si el nuevo sí entró: si fallan los dos, el problema era el contenido y no el curso
    if (r.ok && lost) await forget(lost);
    if (r.ok) { await save(day.date, r.id, hash); out.created++; out.pushedDates.push(day.date); continue; }
    if (denied(r)) { out.authError = true; break; }
    out.failed++;
  }

  if (!out.authError) {
    for (const s of free.filter(x => gone(x) && x.hash !== 'x').slice(0, 7)) {
      const name = String(moved || 'Zancada').slice(0, 60);
      const r = await call(accessToken, 'PUT', s.id, { name, description: name, actionCombine: [{ actionList: [{ name: 'Run', describe: name, target: { name: 'time', value: 600 } }], repeatTimes: 1 }] });
      if (r.ok) { await save(s.date, s.id, 'x'); out.marked++; }
      else if (r.status === 404) await forget(s.id);
      else if (denied(r)) { out.authError = true; break; }
    }
  }
  return out;
}

module.exports = { syncHuaweiPlan };
