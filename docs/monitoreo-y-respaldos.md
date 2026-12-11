# Monitoreo, alertas y respaldos

Público: sin claves. Qué mirar para enterarse rápido si algo se rompe o alguien ataca, y cómo se respalda la base.

## 1. Respaldo semanal de la base (el plan gratis de Supabase no trae copias)

- **Instalar (una sola vez):** `scripts/instalar-respaldo-semanal.ps1` pide la clave de servicio de Supabase, la guarda cifrada con tu usuario de Windows y programa un respaldo todos los domingos a las 22:00 (si la PC estaba apagada, corre al encenderse).
- **Activar el cifrado (una sola vez, después de instalar):** `scripts/activar-respaldo-cifrado.ps1`. Crea un par de claves, cifra los respaldos que ya tengas y deja el respaldo semanal cifrando solo.
  - **Clave para cifrar (pública):** queda en esta PC (`~.zancada-backupackup-public.pem`). Sola no sirve para leer nada.
  - **Clave para descifrar (privada) + su frase:** el asistente deja el archivo `ZANCADA-CLAVE-PRIVADA-RESPALDOS.pem` en el escritorio. **Guardalo fuera de la PC** (pendrive o nube personal) y guardá la **frase** en tu gestor de contraseñas. **Sin el archivo y la frase, los respaldos no se pueden recuperar.** Quien robe esta PC no puede leerlos.
  - Si falta la clave pública, el respaldo **no deja nada sin cifrar** (se borra y se registra el error).
- **Dónde quedan:** `C:Users<vos>Backupszancadasupabase-AAAA-MM-DD.zbk` (y una copia en el segundo disco si está configurado). Se conservan los últimos 12. El registro está en `respaldo.log`.
- **Leer o restaurar un respaldo:** `scripts/restaurar-respaldo.ps1` (pide el archivo, la clave privada y la frase y descifra a una carpeta). Esa carpeta tiene datos personales: borrala al terminar.
- **Contienen datos personales** (salud, GPS, correos). **No incluyen** los tokens de relojes (cada persona vuelve a conectar su reloj si hay que restaurar) ni las contraseñas.
- **Simulacro de restauración (cada 3 meses):** descifrar el último respaldo con la clave guardada fuera de la PC, revisar que `app_state.json` tiene las cuentas y las carreras que se esperan, y anotar la fecha acá. Es la única forma de saber que la clave guardada sirve.
- **Último simulacro de restauración hecho: 2026-12-11.** Se descifró `supabase-2026-12-11.zbk` en la Mac con la clave privada y su frase (9 archivos) y los números coinciden con la base en vivo: 14 filas en `app_state`, 22 cuentas, 64 carreras en `run_tracks`, 0 en `entitlements`. Próximo simulacro: marzo de 2027. Desde el 2026-12-11 el respaldo semanal corre en la Mac (`scripts/respaldo-semanal.sh`, programado con `scripts/instalar-respaldo-semanal-mac.sh`; la clave de servicio vive en el Llavero de macOS) y el PC dejó de usarse.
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
