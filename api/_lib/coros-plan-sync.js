// api/_lib/coros-plan-sync.js
//
// Crea o actualiza en el calendario de COROS las sesiones de un plan. Lo comparten el endpoint que llama la app (coros-push-plan.js) y el cron de la semana nueva (coros-plans-cron.js).
// Qué entrenamiento de COROS corresponde a cada fecha lo recuerda el servidor (sent_notifications, tipo 'coros_id', período 'fecha|idInPlan').

const { callCorosMcpTool } = require('./coros-activity-helpers');
const { buildCorosCourse, corosDate, extractIdInPlan } = require('./coros-workout-builder');

const KIND = 'coros_id';
const NOT_FOUND_RE = /not\s*found|does not exist|no longer exists|doesn'?t exist|不存在/i;
const NOT_EDITABLE_RE = /not\s+editable|cannot be (edited|modified|updated)|completed|already (done|finished)|past date|read[- ]only/i;
const errText = e => String((e && e.message) || e).slice(0, 400);
const rawOf = r => String(typeof r === 'string' ? r : JSON.stringify(r)).slice(0, 600);

async function corosPlanMemory(base, headers, userId, today) {
  // qué entrenamiento de COROS corresponde a cada fecha (la memoria vive en el servidor)
  const idByDate = {}, tombByDate = {};   // tombByDate: la sesión de esa fecha ya se reescribió como "movida"
  try {
    const fromDate = today || '0000-00-00';
    const r = await fetch(`${base}/rest/v1/sent_notifications?user_id=eq.${userId}&kind=eq.coros_id&period=gte.${encodeURIComponent(fromDate)}&select=period&limit=60`, { headers });
    const rows = r.ok ? await r.json() : [];
    for (const row of Array.isArray(rows) ? rows : []) {
      const m = String(row.period).match(/^(\d{4}-\d{2}-\d{2})\|(\d{1,30})(\|x)?$/);
      if (m) { idByDate[m[1]] = m[2]; if (m[3]) tombByDate[m[1]] = true; }
    }
  } catch (e) { /* sin memoria: se crean de nuevo (peor caso: un entrenamiento repetido) */ }

  const forgetId = async date => {
    try { await fetch(`${base}/rest/v1/sent_notifications?user_id=eq.${userId}&kind=eq.coros_id&period=like.${encodeURIComponent(date + '|')}*`, { method: 'DELETE', headers }); } catch (e) { /* no es crítico */ }
  };
  const saveId = async (date, id, tomb) => {
    try {
      await fetch(`${base}/rest/v1/sent_notifications?user_id=eq.${userId}&kind=eq.coros_id&period=like.${encodeURIComponent(date + '|')}*`, { method: 'DELETE', headers });
      await fetch(`${base}/rest/v1/sent_notifications`, { method: 'POST', headers: { ...headers, Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ user_id: userId, kind: KIND, period: `${date}|${id}${tomb ? '|x' : ''}` }) });
    } catch (e) { /* no es crítico */ }
  };

  return { idByDate, tombByDate, forgetId, saveId };
}

async function sendCorosDays(accessToken, { days, zones, labels, memory }) {
  const { idByDate, saveId } = memory;
  let created = 0, updated = 0, skipped = 0, failed = 0, noId = 0, firstError = null;
  const raws = [];   // respuesta cruda de COROS (solo se devuelve al admin): una herramienta puede rechazar el entrenamiento con un texto normal, sin marcarlo como error
  const pushedDates = [];
  const fail = (date, e) => { failed++; if (!firstError) firstError = { date, message: errText(e) }; };

  for (const day of days) {
    const course = buildCorosCourse(day, zones, labels);
    const date8 = corosDate(day.date);
    let done = false;
    const knownId = idByDate[day.date];
    if (knownId) {
      try {
        const r = await callCorosMcpTool(accessToken, 'updateScheduledWorkout', { date: date8, idInPlan: String(knownId), course });
        if (raws.length < 8) raws.push({ date: day.date, tool: 'update', raw: rawOf(r) });
        // Una actualización exitosa SIEMPRE devuelve el idInPlan. Sin él COROS no la confirmó (el entrenamiento ya no existe, o la rechazó con un texto normal): antes se daba por buena igual y el día quedaba vacío.
        const upId = extractIdInPlan(r);
        if (!upId) { const err = new Error('COROS no confirmó la actualización (sin idInPlan): ' + rawOf(r)); err.notConfirmed = true; throw err; }
        if (upId !== knownId) await saveId(day.date, upId);
        updated++; pushedDates.push(day.date); done = true;
      } catch (e) {
        const msg = errText(e);
        if (NOT_EDITABLE_RE.test(msg)) { skipped++; pushedDates.push(day.date); done = true; }   // hecha o pasada: no se toca (y no se crea otra encima)
        else if (NOT_FOUND_RE.test(msg) || e.notConfirmed) { /* ya no existe en COROS (lo borraron, o el registro quedó viejo): se vuelve a crear */ }
        else { fail(day.date, e); done = true; }
      }
    }
    if (!done) {
      try {
        const r = await callCorosMcpTool(accessToken, 'createScheduledWorkout', { date: date8, course });
        if (raws.length < 8) raws.push({ date: day.date, tool: 'create', raw: rawOf(r), sent: { date: date8, sections: course.sections.length, name: course.courseName } });
        const newId = extractIdInPlan(r);
        // sin idInPlan COROS no confirmó que lo guardó (o lo rechazó con un texto normal): NO se cuenta como enviado
        if (!newId) { noId++; throw new Error('COROS no confirmó el entrenamiento (sin idInPlan): ' + rawOf(r)); }
        await saveId(day.date, newId);
        created++; pushedDates.push(day.date);
      } catch (e) { fail(day.date, e); }
    }
  }

  return { created, updated, skipped, failed, noId, firstError, raws, pushedDates };
}

module.exports = { corosPlanMemory, sendCorosDays, rawOf, NOT_EDITABLE_RE };
