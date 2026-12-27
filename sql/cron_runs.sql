-- cron_runs: cuándo terminó bien por última vez cada tarea automática (cron de Vercel). La escribe el servidor (api/_lib/cron-health.js) y la revisa
-- send-reminders cada 30 minutos: si una tarea está atrasada, manda un error a Sentry. No guarda datos de ninguna persona.
-- Solo el servidor la toca: RLS encendido y sin políticas, y sin permisos para anon/authenticated. Se puede correr más de una vez.
create table if not exists public.cron_runs (
  name text primary key,
  last_ok_at timestamptz not null default now(),
  alerted_at timestamptz
);

alter table public.cron_runs enable row level security;
revoke all on public.cron_runs from anon, authenticated;

-- Un día de gracia al crearla: cada tarea pisa esta fecha con la real en su primera corrida.
insert into public.cron_runs (name, last_ok_at)
select n, now() + interval '1 day'
from unnest(array[
  'send-reminders', 'usage-alert', 'coros-sync', 'wahoo-sync', 'polar-sync', 'suunto-sync',
  'suunto-guides-cron', 'wahoo-plans-cron', 'coros-plans-cron', 'huawei-plans-cron', 'watch-cleanup-cron'
]) as n
on conflict (name) do nothing;
