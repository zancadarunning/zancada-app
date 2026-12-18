# Botón de arrepentimiento y botón de baja (Disposición 954/2025)

Hecho el 2026-12-18. La Disposición 954/2025 (Boletín Oficial, 4-sep-2025) derogó la Resolución 424/2020 y unificó los dos botones. Pide: botón visible a simple vista y en el primer acceso, sin registro ni otro trámite, el código del pedido informado dentro de las 24 horas por el mismo medio, canal de atención con horario de 8 horas diarias en días hábiles y área responsable.

## Cómo funciona

- **App (Perfil):** dos filas, "Botón de arrepentimiento" y "Dar de baja la suscripción". Un toque abre una hoja sin campos; al confirmar se llama a `POST /api/withdrawal` con la sesión. El servidor toma el correo de la cuenta, registra el pedido en `public.withdrawal_requests` y devuelve el código (se muestra en pantalla) y manda dos correos con Resend: uno a la persona (código, qué pasa en su tienda, horario) y otro a info@zancada.org.
- **Web (`/arrepentimiento.html`):** formulario sin scripts (correo + dos botones) que hace POST al mismo endpoint y responde una página con el código.
- **Pantalla de entrada y paywall:** enlace a esa página.
- **Código:** `ARR-AAAA-XXXXXX` o `BAJA-AAAA-XXXXXX` (6 letras/números sin 0, O, 1, I).
- **Topes diarios** (el endpoint manda correos a cualquier dirección): 3 por persona o correo, 15 por IP, 200 en total.
- Atención al usuario publicada: lunes a viernes de 9 a 17 (hora de Argentina), info@zancada.org.

## Cómo se atiende un pedido

Decisión del dueño (2026-12-18): Zancada no cancela ni reembolsa nada; la persona lo hace sola en su tienda y la app y el correo se lo explican paso a paso antes y después de registrar el pedido.

1. Llega el correo "[Zancada] Arrepentimiento/Baja <código> (plataforma)": es la constancia del pedido.
2. **Google Play:** la persona cancela en Play Store (Pagos y suscripciones > Suscripciones > Zancada) y pide el reembolso a Google en el historial de pedidos.
3. **Apple:** la persona cancela en Ajustes > su nombre > Suscripciones y pide el reembolso en reportaproblem.apple.com.
4. Solo hay que responder (desde info@zancada.org, en el horario publicado) si la persona escribe. Opcional, para la constancia: `update public.withdrawal_requests set status = 'resuelto', handled_at = now() where code = 'ARR-2026-XXXXXX';`

## Datos

`withdrawal_requests` guarda código, tipo, correo, plataforma, idioma, estado y fechas. `account_id` no es clave foránea y la tabla no se borra con "Borrar mis datos" ni con "Eliminar cuenta": es la constancia del reclamo (ver Política de Privacidad sección 9 y `eliminar-cuenta.html`). Solo el servidor la lee y la escribe (RLS sin políticas).

## Pendiente de confirmar con el abogado

- Si alcanza informar el código en pantalla y por correo dentro de las 24 horas (la práctica de plataformas como Tiendanube es mostrar el número en pantalla; ninguna norma leída exige expresamente uno u otro medio).
- Si, al cobrar Apple y Google, el reembolso lo resuelven ellos o también corresponde que Zancada responda.
- Si el arrepentimiento aplica a un servicio digital cuya prestación ya empezó.
- El enlace del botón en la pantalla de Inicio no se agregó (decisión de mantener el diseño de Inicio): el botón está en la pantalla de entrada, en Perfil y en el paywall.
