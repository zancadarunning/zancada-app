-- ============================================================================
-- strava_sunset: pasa TODAS las carreras que llegaron por la API de Strava a carga manual. La integración con Strava se quitó del código el 2026-12-22.
--
-- Cuándo: es opcional y se corre una sola vez. ANTES de revocar o borrar cualquier cosa del lado de Strava.
-- Qué hace: a cada carrera con source = 'strava' le saca source y stravaId y le pone origin = 'strava' y aiExcluded = true, igual que "Conservar mis carreras" al desconectar un reloj:
-- queda en el Historial como carga manual y NUNCA llega a Zonda (la IA). No toca otras carreras ni otros campos.
-- Cómo correrlo: pegar este archivo en el SQL Editor de Supabase. Primero el SELECT de control (cuántas cuentas y carreras), después el UPDATE.
-- Es seguro volver a correrlo: sin carreras con source = 'strava' no cambia nada.
-- ============================================================================

-- 1) Control: cuántas cuentas y carreras se van a convertir
SELECT count(*) AS cuentas,
       coalesce(sum((SELECT count(*) FROM jsonb_array_elements(data->'runs') r WHERE r->>'source' = 'strava')), 0) AS carreras
FROM public.app_state
WHERE jsonb_typeof(data->'runs') = 'array' AND data->'runs' @> '[{"source":"strava"}]'::jsonb;

-- 2) Conversión
UPDATE public.app_state
SET data = jsonb_set(
      data,
      '{runs}',
      (SELECT jsonb_agg(
                CASE WHEN r->>'source' = 'strava'
                     THEN (r - 'source' - 'stravaId') || '{"origin":"strava","aiExcluded":true}'::jsonb
                     ELSE r END
                ORDER BY ord)
         FROM jsonb_array_elements(data->'runs') WITH ORDINALITY AS t(r, ord))
    ),
    updated_at = now()
WHERE jsonb_typeof(data->'runs') = 'array' AND data->'runs' @> '[{"source":"strava"}]'::jsonb;
