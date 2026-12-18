-- ============================================================================
-- withdrawal_requests: pedidos del "Botón de arrepentimiento" y del "Botón de baja de servicio" (Disposición 954/2025, Defensa del Consumidor).
--
-- Cada pedido recibe un código (ARR-2026-XXXXXX / BAJA-2026-XXXXXX) que el servidor devuelve en el acto y manda por correo, dentro de las 24 h que exige la norma.
-- Solo guarda lo mínimo para poder atenderlo: código, tipo, correo, plataforma, idioma, estado y fechas. Sin datos de salud ni de entrenamiento.
--
-- account_id NO es clave foránea a propósito: es un registro del reclamo del consumidor y se conserva aunque la persona borre su cuenta ("Borrar mis datos"
-- y "Eliminar cuenta" no lo tocan; ver la Política de Privacidad). Por eso tampoco se llama user_id.
--
-- Solo la escribe y la lee el servidor (clave de servicio): RLS activada SIN políticas y sin permisos para anon ni authenticated.
--
-- Cómo correrlo: pegar este archivo entero en el SQL Editor de Supabase y ejecutarlo una sola vez. Es seguro volver a correrlo.
-- Para atender un pedido: update public.withdrawal_requests set status = 'resuelto', handled_at = now() where code = 'ARR-2026-XXXXXX';
-- ============================================================================

create table if not exists public.withdrawal_requests (
  code text primary key,
  kind text not null check (kind in ('arrepentimiento', 'baja')),
  account_id uuid,
  email text not null,
  platform text not null default 'web' check (platform in ('android', 'ios', 'web')),
  lang text not null default 'es',
  status text not null default 'pendiente' check (status in ('pendiente', 'resuelto')),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

alter table public.withdrawal_requests enable row level security;
revoke all on public.withdrawal_requests from anon, authenticated;

create index if not exists withdrawal_requests_created_idx on public.withdrawal_requests (created_at desc);
