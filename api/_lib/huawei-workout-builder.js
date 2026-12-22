// api/_lib/huawei-workout-builder.js
//
// Convierte una sesión del plan (ya armada por la app, ver cleanDay en watch-plan-clean.js) en el "curso de carrera" que recibe HUAWEI Health
// (POST /healthkit/v2/trainingplan/workouts, scope healthplan.write). Formato según la documentación de Huawei:
//   { name, description, actionCombine: [{ actionList: [{ name, describe, target: { name, value }, strength? }], repeatTimes }] }
// Según el modelo de datos oficial (RunAction, Target, Strength): el nombre del tramo solo admite "Warm up", "Run", "Walk", "Have a rest" o "Relax" (el texto traducido va en
// describe); distancia 50-100950 m, tiempo 1-86399 s, pulso "heart rate" 38-213. Si Huawei rechaza algo, se repite con { timeOnly: true }: solo tiempo y sin alerta de pulso.

const MAX_TEXT = 255;          // Huawei rechaza textos más largos (400 "[description]size must be between 0 and 255")
const SEC_PER_METER = 0.36;   // 6:00 por km, solo para pasar metros a tiempo cuando no hay duración de la repetición

function int(n, min, max, fallback) {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

function hrText(zones, zone) {
  const z = zones && zones[zone];
  return z ? `${Math.round(z.min)}-${Math.round(z.max)} bpm` : '';
}

function buildHuaweiWorkout(day, zones, labels, opts) {
  const timeOnly = !!(opts && opts.timeOnly);
  const L = labels || {};
  const noTarget = day.race || day.typeKey === 'test';
  const hr = noTarget ? '' : hrText(zones, int(day.zone, 1, 5, 2));
  // kind = nombre que admite Huawei; label = texto en el idioma de la persona; zone = zona de pulso del tramo (0 = sin alerta)
  const action = (kind, label, seconds, meters, zone) => {
    const z = zone && zones && zones[zone];
    const out = {
      name: kind,
      describe: [label, hrText(zones, zone)].filter(Boolean).join(' · ').slice(0, MAX_TEXT),
      target: meters && !timeOnly ? { name: 'distance', value: int(meters, 50, 100950, 1000) }
        : { name: 'time', value: int(seconds || meters * SEC_PER_METER, 10, 36000, 600) }
    };
    if (z && !timeOnly) out.strength = { name: 'heart rate', valueH: int(z.max, 38, 213, 213), valueL: int(z.min, 38, 213, 38) };
    return out;
  };
  const workZone = noTarget ? 0 : int(day.zone, 1, 5, 2);
  const once = a => ({ actionList: [a], repeatTimes: 1 });
  const combine = [];
  const warm = day.warmupMin != null ? int(day.warmupMin, 0, 30, 0) : 0;
  const cool = day.cooldownMin != null ? int(day.cooldownMin, 0, 30, 0) : 0;
  if (warm) combine.push(once(action('Warm up', L.warmup || 'Warm up', warm * 60, 0, 2)));
  const iv = day.interval && Number(day.interval.reps) > 0 ? day.interval : null;
  if (iv && (['intervals', 'hills', 'fartlek'].includes(day.typeKey) || iv.workMin)) {
    const byTime = day.typeKey === 'fartlek' || (iv.workMin && !iv.repMeters);
    const meters = byTime || Number(day.repSec) > 0 ? 0 : int(iv.repMeters, 20, 20000, 400);
    const workSec = byTime ? (Number(iv.workMin) || 1) * 60 : Number(day.repSec);
    const restSec = byTime ? (Number(iv.restMin) || 1) * 60
      : day.typeKey === 'hills' ? Number(day.restSec) || workSec || (Number(iv.repMeters) || 400) * SEC_PER_METER
      : (Number(iv.recoveryMin) || 1) * 60;
    combine.push({
      actionList: [action('Run', L.work || 'Run', workSec, meters, workZone), action('Have a rest', L.rest || 'Recovery', restSec, 0, 1)],
      repeatTimes: int(iv.reps, 1, 50, 1)
    });
  } else {
    const meters = day.timeBased && Number(day.durMin) > 0 ? 0 : Math.round((Number(day.distKm) || 0) * 1000);
    combine.push(once(action('Run', L.work || 'Run', (Number(day.durMin) || 0) * 60, meters, workZone)));
  }
  if (cool) combine.push(once(action('Relax', L.cooldown || 'Cool down', cool * 60, 0, 0)));
  const date = `${day.date.slice(8, 10)}/${day.date.slice(5, 7)}`;
  const name = `Zancada ${date} ${day.name || ''}`.trim().slice(0, 60);
  // se acorta el texto de la sesión, no el rango de pulso del final
  const room = MAX_TEXT - (hr ? hr.length + 3 : 0);
  const full = String(day.desc || '').trim();
  const desc = full.length > room ? `${full.slice(0, room - 1).trimEnd()}…` : full;
  const description = [desc, hr].filter(Boolean).join(' · ') || name;
  return { name, description, actionCombine: combine };
}

module.exports = { buildHuaweiWorkout };
