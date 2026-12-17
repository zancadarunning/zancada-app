// api/_lib/missing-run-nudge.js
//
// Aviso de la noche "hoy tenías una salida planeada y todavía no aparece cargada": send-reminders.js (cron cada 30 minutos) se lo manda a
// quien tenía una sesión planeada HOY, no la marcó como resuelta y no tiene ninguna carrera guardada hoy, a las 20:00 de su hora local.
// Sirve para dos cosas: acordarse de salir, y darse cuenta de que la carrera ya hecha no llegó (a veces hay que abrir la app del
// reloj para que se sincronice).
//
// El cron solo decide a quién le toca; acá están el momento, la pregunta a la base y el texto (funciones puras, se prueban aparte).
// Mismo registro de enviados que el resumen semanal (sql/sent_notifications.sql): un aviso por persona por día, aunque la corrida se repita.

const { pick } = require('./own');
const { localDateKey, dayNum } = require('./weekly-summary');

const NUDGE_HOUR = 20;           // hora local en que sale (la primera mitad de esa hora: el cron corre en :00 y :30)
const MI_PER_KM = 0.621371;

const TEXTS = {
  es: { title: 'Zancada', body: (what) => `Hoy tenías ${what} y todavía no aparece cargado. Si ya corriste, abre la app de tu reloj para que se sincronice.` },
  en: { title: 'Zancada', body: (what) => `Today you had ${what} planned and it hasn't shown up yet. If you already ran, open your watch app so it syncs.` },
  pt: { title: 'Zancada', body: (what) => `Hoje você tinha ${what} no plano e ainda não apareceu. Se você já correu, abra o app do seu relógio para sincronizar.` },
  fr: { title: 'Zancada', body: (what) => `Aujourd'hui, tu avais prévu ${what} et rien n'apparaît encore. Si tu as déjà couru, ouvre l'appli de ta montre pour synchroniser ta course.` },
  it: { title: 'Zancada', body: (what) => `Oggi avevi in programma ${what} e non risulta ancora caricato. Se hai già corso, apri l'app del tuo orologio per sincronizzare.` },
  de: { title: 'Zancada', body: (what) => `Heute stand ${what} auf dem Plan und es ist noch nicht aufgetaucht. Wenn du schon gelaufen bist, öffne die App deiner Uhr zum Synchronisieren.` }
};

// ¿Le toca el aviso a esta persona ahora? Su plan guardado tiene que ser el de ESTA semana (si no, no sabemos qué tocaba hoy), con sesión
// planeada hoy y sin marcar como resuelta (hecha, saltada...). Devuelve la sesión de hoy o null.
function sessionDueToday(plan, weekStart, mondayKey, dayIdx) {
  if (!Array.isArray(plan) || !weekStart || weekStart !== mondayKey) return null;
  const today = plan[dayIdx];
  if (!today || typeof today !== 'object' || !(Number(today.dist) > 0) || today.status) return null;
  return today;
}

// Plan viejo: el servidor no puede armar la semana nueva (el plan lo genera la app al abrirse), así que quien no abrió la app desde la semana
// pasada no recibía NINGÚN "Hoy toca" (sessionDueToday exige el plan de esta semana). En ese caso sale un solo aviso por semana, a la hora de su
// recordatorio, que invita a abrir la app. Se detiene a las 3 semanas de atraso (quien dejó de usarla no recibe avisos para siempre).
const STALE_MAX_WEEKS = 3;
const STALE_TEXTS = {
  es: { title: 'Zancada', body: 'Empezó una semana nueva. Abre Zancada para ver cuándo te toca correr.' },
  en: { title: 'Zancada', body: 'A new week has started. Open Zancada to see when you run.' },
  pt: { title: 'Zancada', body: 'Começou uma nova semana. Abra o Zancada para ver quando você corre.' },
  fr: { title: 'Zancada', body: 'Une nouvelle semaine commence. Ouvre Zancada pour voir quand tu cours.' },
  it: { title: 'Zancada', body: 'È iniziata una nuova settimana. Apri Zancada per vedere quando corri.' },
  de: { title: 'Zancada', body: 'Eine neue Woche hat begonnen. Öffne Zancada, um zu sehen, wann du läufst.' }
};
// ¿El plan guardado es de una semana anterior (1 a 3 semanas de atraso)? weekStart y mondayKey son YYYY-MM-DD.
function isPlanStale(weekStart, mondayKey) {
  const ok = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
  if (!ok(weekStart) || !ok(mondayKey)) return false;
  const days = dayNum(mondayKey) - dayNum(weekStart);
  return days >= 7 && days <= STALE_MAX_WEEKS * 7;
}
function buildStalePlanNudge(lang) {
  const T = pick(STALE_TEXTS, lang, 'es');
  return { title: T.title, body: T.body };
}

// Lunes (YYYY-MM-DD) de la semana en curso, en el huso de la persona, a partir del día de la semana local (0 = lunes ... 6 = domingo).
// (mondayKeyFor de weekly-summary.js solo vale en domingo: acá el aviso sale cualquier día.)
function mondayOf(now, tz, dayIdx) {
  return new Date((dayNum(localDateKey(now, tz)) - dayIdx) * 86400000).toISOString().slice(0, 10);
}

function isNudgeTime(localHour, localMinute) {
  return localHour === NUDGE_HOUR && localMinute < 30;
}

// Qué decía la sesión, para el texto: "Rodaje suave · 8.0 km" (o minutos si el plan es por tiempo). Todo sale de números y de la lista fija de
// nombres de tipo; un tipo propio de la persona (custom) se recorta y se limpia.
// Minutos de calentamiento + vuelta a la calma de una sesión: mismas reglas que warmCoolMinutes() de la app (10 de calentamiento en calidad, 5 en el resto, 5 de vuelta a la calma; nada en descanso ni carrera).
const QUALITY_TYPES = new Set(['intervals', 'tempo', 'fartlek', 'hills', 'progression', 'test']);
function warmCoolTotalMin(d) {
  if (!d || !(Number(d.dist) > 0) || d.raceDay || d.typeKey === 'rest') return 0;
  return (QUALITY_TYPES.has(d.typeKey) ? 10 : 5) + 5;
}
// Minutos que la persona ve en el plan por tiempo: el tramo principal MÁS el calentamiento y la vuelta a la calma (antes el aviso decía solo el principal: "25 min" cuando el plan mostraba 35).
function timePlanMinutes(d) {
  const main = d.typeKey === 'test' ? 12 : Math.round(Number(d.durMin));
  return main + warmCoolTotalMin(d);
}

function describeSession(today, typeLabel, imperial, timeMode) {
  let label = String(typeLabel || '').replace(/[\r\n\u0000-\u001f]/g, ' ').slice(0, 40).trim();
  let amount;
  if (timeMode && Number(today.durMin) > 0) amount = timePlanMinutes(today) + ' min';
  else {
    const km = Number(today.dist);
    amount = (imperial ? km * MI_PER_KM : km).toFixed(1) + (imperial ? ' mi' : ' km');
  }
  return label ? `${label} · ${amount}` : amount;
}

function buildNudge(lang, what) {
  const T = pick(TEXTS, lang, 'es');
  return { title: T.title, body: T.body(what) };
}

// Desde la medianoche local de hoy hasta una hora a futuro, en ISO UTC, más la fecha local (para las carreras cargadas a mano con fecha sola).
function localDayWindow(tz, now) {
  const dayKey = localDateKey(now, tz);
  let offsetMs = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(now);
    const g = t => Number((parts.find(p => p.type === t) || {}).value);
    offsetMs = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - Math.floor(now / 1000) * 1000;
  } catch (e) { offsetMs = 0; }
  const midnightUtc = dayNum(dayKey) * 86400000 - offsetMs;
  return { dayKey, fromIso: new Date(midnightUtc).toISOString(), toIso: new Date(now + 3600000).toISOString() };
}

// true = ya hay una carrera hoy, false = no hay, null = no se pudo saber (la función de la base no existe o falló: NO se manda nada).
async function hasRunToday(base, headers, userId, win) {
  try {
    const res = await fetch(`${base}/rest/v1/rpc/has_run_between`, {
      method: 'POST', headers,
      body: JSON.stringify({ p_user_id: userId, p_from: win.fromIso, p_to: win.toIso, p_day: win.dayKey })
    });
    if (!res.ok) return null;
    const v = await res.json();
    return typeof v === 'boolean' ? v : null;
  } catch (e) { return null; }
}

module.exports = { STALE_MAX_WEEKS, isPlanStale, buildStalePlanNudge, NUDGE_HOUR, mondayOf, isNudgeTime, sessionDueToday, describeSession, timePlanMinutes, buildNudge, localDayWindow, hasRunToday };
