// El tope de dispositivos con avisos no debe rechazar al dispositivo nuevo: borra los mas viejos de la misma cuenta (ver el encabezado del .sql).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const raw = fs.readFileSync(path.join(__dirname, '..', 'sql', 'push_subscriptions_reemplaza_el_mas_viejo.sql'), 'utf8');
const sql = raw.replace(/--.*$/gm, '');

test('el tope ya no rechaza al dispositivo nuevo: no hay RAISE por "demasiados dispositivos"', () => {
  assert.ok(!/demasiados dispositivos/i.test(sql));
});

test('al llegar a 10 borra las filas mas viejas de la MISMA cuenta y deja 9', () => {
  assert.match(sql, />=\s*10/);
  assert.match(sql, /DELETE FROM public\.push_subscriptions\s+WHERE user_id = NEW\.user_id/i);
  assert.match(sql, /ORDER BY created_at ASC\s+LIMIT v_count - 9/i);
});

test('conserva la validacion, el lock por usuario, el upsert sin contar y los permisos cerrados', () => {
  assert.match(sql, /suscripcion invalida/);
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /device_id = NEW\.device_id/);
  assert.match(sql, /SET search_path = public/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.limit_push_subscriptions\(\) FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /CREATE TRIGGER push_subscriptions_limit\s+BEFORE INSERT OR UPDATE ON public\.push_subscriptions/i);
});
