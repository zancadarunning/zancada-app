-- sql/zonda_costs.sql
--
-- Una fila por cada respuesta de Claude (Zonda y el traductor de sesiones): modelo, tokens y costo estimado en USD.
-- Sirve para saber cuánto se gastó del saldo de Claude sin entrar a la consola de Anthropic.
-- La escribe api/chat.js (api/_lib/chat-cost.js) con la clave de servicio. NO guarda quién habló ni qué dijo,
-- así que no tiene datos personales y no hace falta borrarla al eliminar una cuenta.
--
-- Cómo correrlo: pegar este archivo entero en el SQL Editor de Supabase y ejecutar. Se puede correr más de una vez.
--
-- Cuánto se gastó desde una fecha (hora de Buenos Aires):
--   select round(sum(cost_usd), 4) as gastado_usd, count(*) as respuestas
--   from public.zonda_costs where created_at >= '2026-12-17 00:00:00-03';
-- Costo promedio por respuesta de Zonda en los últimos 30 días:
--   select round(avg(cost_usd), 6) as promedio_usd from public.zonda_costs
--   where kind = 'chat' and created_at >= now() - interval '30 days';

CREATE TABLE IF NOT EXISTS public.zonda_costs (
  id bigserial PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL DEFAULT 'chat' CHECK (kind IN ('chat', 'translate')),
  model text NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  cache_read_tokens integer NOT NULL DEFAULT 0,
  cache_write_tokens integer NOT NULL DEFAULT 0,
  cost_usd numeric(12, 8)            -- vacío si el modelo no está en la tabla de precios de api/_lib/chat-cost.js
);

CREATE INDEX IF NOT EXISTS zonda_costs_created_at_idx ON public.zonda_costs (created_at);

ALTER TABLE public.zonda_costs ENABLE ROW LEVEL SECURITY;   -- sin políticas: nadie con la clave pública la ve ni la escribe
REVOKE ALL ON public.zonda_costs FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.zonda_costs_id_seq FROM anon, authenticated;
