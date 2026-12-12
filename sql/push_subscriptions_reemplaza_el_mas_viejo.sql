-- ============================================================================
-- push_subscriptions: al llegar al tope de 10 dispositivos por cuenta, el dispositivo nuevo REEMPLAZA al mas viejo en vez de ser rechazado.
--
-- Problema (visto en los registros de Supabase el 2026-12-12): cada instalacion de la app crea una fila nueva (un device_id nuevo). Al reinstalar varias veces o cambiar de
-- telefono, las filas viejas se acumulan hasta 10 y el dispositivo NUEVO recibia el error "demasiados dispositivos con notificaciones en esta cuenta": no se registraba y
-- la persona dejaba de recibir avisos sin enterarse. Hoy hay una cuenta en 10/10.
--
-- Arreglo: se mantiene el tope de 10 (protege al cron de recordatorios de cuentas con miles de destinos falsos, ver push_subscriptions_limit.sql), pero cuando se llega
-- al tope se borran las filas mas viejas (por created_at) de ESA misma cuenta para dejar lugar. Solo toca filas de la propia cuenta: el trigger corre con los permisos de
-- quien inserta, igual que antes, y el cliente ya puede borrar sus propias filas.
-- Se conservan la validacion de tamanos y el lock por usuario de limits_app_state_and_push.sql.
--
-- Es seguro volver a correrlo.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.limit_push_subscriptions()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  IF octet_length(NEW.subscription::text) > 4096 OR length(NEW.device_id) > 64 OR length(coalesce(NEW.platform, '')) > 20 THEN
    RAISE EXCEPTION 'suscripcion invalida' USING ERRCODE = '22023';
  END IF;
  IF TG_OP = 'INSERT' THEN
    -- un solo insert por usuario a la vez: sin este lock, inserts en paralelo veian todos "menos de 10" y se saltaban el tope
    PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text));
    IF EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = NEW.user_id AND device_id = NEW.device_id) THEN
      RETURN NEW;   -- ya registrado: es una actualizacion disfrazada de insert (upsert)
    END IF;
    SELECT count(*) INTO v_count FROM public.push_subscriptions WHERE user_id = NEW.user_id;
    IF v_count >= 10 THEN
      -- deja 9 (mas la nueva = 10): borra las mas viejas de esta cuenta
      DELETE FROM public.push_subscriptions
       WHERE user_id = NEW.user_id
         AND device_id IN (
           SELECT device_id FROM public.push_subscriptions
            WHERE user_id = NEW.user_id
            ORDER BY created_at ASC
            LIMIT v_count - 9
         );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.limit_push_subscriptions() FROM PUBLIC, anon, authenticated;

-- El trigger ya existe (BEFORE INSERT OR UPDATE, ver limits_app_state_and_push.sql); se recrea igual por si falta.
DROP TRIGGER IF EXISTS push_subscriptions_limit ON public.push_subscriptions;
CREATE TRIGGER push_subscriptions_limit
  BEFORE INSERT OR UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.limit_push_subscriptions();
