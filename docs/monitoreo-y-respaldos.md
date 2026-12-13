# Monitoreo, alertas y respaldos

Público: sin claves. Qué mirar para enterarse rápido si algo se rompe o alguien ataca, y cómo se respalda la base.

## 1. Respaldo semanal de la base (el plan gratis de Supabase no trae copias)

Desde el 2026-12-11 el respaldo corre en la **Mac** (el PC con Windows dejó de usarse). Los scripts de PowerShell se borraron del repositorio (PR de limpieza del 2026-12-12); siguen en el historial de Git si hicieran falta.

- **Instalar (una sola vez en una Mac nueva):** `bash scripts/instalar-respaldo-semanal-mac.sh`. Pide la clave de servicio de Supabase (no se ve al pegar), la guarda en el **Llavero de macOS** (entrada `zancada-supabase-service-key`, nunca en un archivo) y programa con `launchd` (`org.zancada.respaldo-semanal`) un respaldo **todos los domingos a las 22:00**; si la Mac estaba dormida, corre al despertar. Antes hace falta tener la clave pública de cifrado en `~/.zancada-backup/backup-public.pem`.
- **Cómo funciona:** `scripts/respaldo-semanal.sh` baja los datos (`scripts/backup-supabase.js`), los **cifra** con la clave pública (`scripts/backup-cifrado.js`) y borra la copia sin cifrar. Si falta la clave pública o el cifrado falla, **no queda nada sin cifrar** (se borra y se registra el error).
- **Dónde quedan:** `~/Backups/zancada/supabase-AAAA-MM-DD.zbk`. Se conservan los últimos 12 y se borra lo que tenga más de 90 días (siempre quedan los 2 más nuevos); eso sostiene lo que dice la Política de Privacidad sobre las copias. El registro está en `~/Backups/zancada/respaldo.log` y los errores de `launchd` en `launchd-error.log`.
- **Claves:**
  - **Clave para cifrar (pública):** vive en la Mac (`~/.zancada-backup/backup-public.pem`). Sola no sirve para leer nada.
  - **Clave para descifrar (privada) + su frase:** `ZANCADA-CLAVE-PRIVADA-RESPALDOS.pem` se guarda **fuera de la computadora** (por ejemplo un pendrive) y la **frase** en un gestor de contraseñas. **Sin el archivo y la frase, los respaldos no se pueden recuperar.** Quien robe la Mac no puede leerlos.
- **Probar ahora (sin esperar al domingo):** `bash scripts/respaldo-semanal.sh && tail -3 ~/Backups/zancada/respaldo.log`.
- **Ver que la tarea está cargada:** `launchctl list | grep zancada` debe mostrar `org.zancada.respaldo-semanal`.
- **Leer o restaurar un respaldo:** `ZANCADA_BACKUP_PASSPHRASE='<frase>' node scripts/backup-cifrado.js descifrar <archivo.zbk> <privada.pem> <carpeta-destino>`. Esa carpeta tiene datos personales: borrala al terminar.
- **Contienen datos personales** (salud, GPS, correos). **No incluyen** los tokens de relojes (cada persona vuelve a conectar su reloj si hay que restaurar) ni las contraseñas.
- **Simulacro de restauración (cada 3 meses):** descifrar el último respaldo con la clave guardada fuera de la computadora, revisar que `app_state.json` tiene las cuentas y las carreras que se esperan, y anotar la fecha acá. Es la única forma de saber que la clave guardada sirve.
- **Último simulacro de restauración hecho: 2026-12-11.** Se descifró `supabase-2026-12-11.zbk` en la Mac con la clave privada y su frase (9 archivos) y los números coinciden con la base en vivo: 14 filas en `app_state`, 22 cuentas, 64 carreras en `run_tracks`, 0 en `entitlements`. Próximo simulacro: marzo de 2027.
- Con el plan Pro de Supabase hay copias diarias y recuperación a un punto en el tiempo: ahí este respaldo pasa a ser un extra.

## 2. Alertas de Sentry (te llega un correo)

Ya existe la regla "Zancada: problemas nuevos". Falta una para los avisos de seguridad (intentos con clave equivocada, webhooks falsos, tope global del chat):

1. Sentry → Alerts → Create Alert → **Issues**.
2. Entorno: `production`. Condición: "A new issue is created" **y** filtro `level:warning`.
3. Acción: enviar correo a vos. Nombre: "Zancada: avisos de seguridad".
4. Guardar.

Los avisos de seguridad salen con el mensaje "Intento de acceso…", "Webhook de … forjado", "Chat: se alcanzó el tope global…", "Verificación GET del webhook de Strava rechazada".

## 3. Aviso si el servidor se cae

Las apps de Android e iPhone (y la web mientras exista) usan el mismo servidor: si no responde, el chat con Zonda, las notificaciones y la conexión con los relojes dejan de funcionar. Un chequeo externo gratuito (UptimeRobot u otro; tiene app para el celular) avisa por correo o por el celular:

1. Crear cuenta en UptimeRobot → **Add New Monitor**.
2. Tipo **HTTP(s)**, nombre "Zancada servidor", URL `https://www.zancada.org/api/health` (responde 200 `{"status":"ok"}`), cada 5 minutos.
3. Segundo monitor, "Zancada página", URL `https://www.zancada.org/` (la landing cuando la web se cierre).
4. Contacto de alerta: tu correo y la app del celular.
5. Supabase (las cuentas y los datos) tiene su propio estado público: https://status.supabase.com — suscribirse a los avisos por correo.

## 4. Qué mirar una vez por semana (5 minutos)

- Sentry: ¿hay problemas nuevos sin resolver? ¿Cuántos avisos de seguridad?
- GitHub → Security: alertas de CodeQL y de Dependabot abiertas.
- Vercel: ¿falló algún despliegue o cron?
- Supabase: uso de datos salientes (Settings → Usage) para ver si se acerca al tope del plan.
- `respaldo.log`: ¿el último respaldo dice OK?
