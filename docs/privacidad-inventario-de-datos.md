# Inventario de datos personales y proveedores

Base para los textos legales y para el cumplimiento de privacidad en un lanzamiento mundial (RGPD en Europa, LGPD en Brasil, CCPA en California, la ley argentina de datos personales y las reglas de las tiendas de aplicaciones). **No es asesoramiento legal**: sirve para que un abogado revise con datos concretos. Este archivo es público: sin claves ni datos de personas.

## 1. Qué datos se guardan de cada persona

| Categoría | Ejemplos | Sensible | Dónde |
|---|---|---|---|
| Cuenta | correo, contraseña (guardada como hash por Supabase), método de ingreso (correo, Google, Apple), fecha de alta | No | Supabase Auth |
| Perfil | nombre, nacimiento, género, peso, altura, nivel, objetivo, días y terreno de entrenamiento, idioma, zona horaria | **Sí, por ser datos de salud/físicos** | `app_state` (Supabase) |
| Salud y bienestar | frecuencia cardíaca máxima y zonas, molestias y lesiones, embarazo o posparto, chequeos de sueño y ánimo, notas del coach | **Sí (datos de salud)** | `app_state` |
| Fuerza y movilidad (opcional) | fecha de cada sesión y qué ejercicios se marcaron; los días elegidos de las últimas 12 semanas. No se envía a Zonda ni a ningún reloj | No (no es dato de salud por sí solo) | `app_state` |
| Entrenamientos | cada carrera con fecha, distancia, ritmo, pulso, **ruta GPS completa**, zapatillas | **Sí (ubicación, salud)** | `app_state` |
| Charla con Zonda | mensajes del usuario y respuestas de la IA | Puede incluir salud | `app_state` y, mientras se procesa, Anthropic |
| Conexiones con relojes | tokens de acceso de Strava, Suunto, Wahoo, Polar y COROS (cifrados en la base) | Credencial | `*_connections` (Supabase) |
| Notificaciones | suscripción push (web) o token de Firebase (Android) | No | `push_subscriptions` |
| Técnicos | límites de uso del chat, avisos enviados | No | `chat_usage`, `sent_notifications`, `sync_cooldowns` |
| Dispositivos conocidos | hash de un identificador al azar de cada instalación, tipo de dispositivo ("Android · app"), **país aproximado** (sin IP) y fechas; sirve solo para avisar por correo de un inicio de sesión desde un dispositivo nuevo. Máximo 20 por cuenta; se borra con la cuenta. El servidor además lee el navegador/app (user-agent, sin IP) de los inicios de sesión de los últimos minutos (`sql/recent_auth_sessions.sql`) solo para ese mismo aviso; no lo guarda | No | `known_devices` (`sql/known_devices.sql`) |
| Registros de errores | errores del servidor, con datos personales eliminados antes de enviarse (`scrubEvent`); y fallos de la app en el teléfono (texto del error ya limpio, archivo y línea, pantalla, versión, plataforma), solo con sesión y sin identificar a la persona (`js/error-report.js`, `api/client-error.js`; tope 10 por cuenta y 200 en total por día) | Mínimo | Sentry |

Lo que **no** se guarda: contraseñas en claro, datos de tarjetas, documentos de identidad.

## 2. A quién se le envían (encargados del tratamiento)

| Proveedor | Para qué | Qué datos recibe | Ubicación / nota |
|---|---|---|---|
| **Supabase** | Base de datos y autenticación | Todo lo de la sección 1 | Proyecto en **East US (Ohio)**: para usuarios de la UE hay una transferencia internacional (cláusulas contractuales tipo o Marco UE-EE. UU.) |
| **Vercel** | Hosting y funciones del servidor | Todo lo que pasa por la API, direcciones IP en sus registros | EE. UU. |
| **Anthropic** | La IA de Zonda | **Solo si la persona activa a Zonda** (opcional desde 2026-11-26; el servidor lo comprueba). Contexto del chat, **sin el nombre**: edad, peso, altura, objetivo, plan, últimas carreras (resumen), molestias, embarazo/posparto, notas del coach y la conversación. **No** recibe las carreras de Strava ni la ruta GPS | EE. UU. Verificar su política vigente de retención y el uso para entrenamiento (por defecto, los datos de la API comercial no se usan para entrenar) y si conviene activar retención cero |
| **Resend** | Correos de confirmación y restablecer contraseña | Dirección de correo y el contenido del mensaje | EE. UU. |
| **Sentry** | Errores | Metadatos técnicos, sin datos personales | EE. UU. |
| **Cloudflare** | DNS, reenvío de correo (`info@`) | Direcciones y contenido de lo que se reenvía | Global |
| **Mapbox** | Mapas de las rutas | **La ruta** (hasta 200 puntos) de cada carrera cuyo mapa se dibuja, y las coordenadas de los cuadros de mapa que se ven (zona donde corre la persona) | EE. UU. |
| **Google (Firebase)** | Notificaciones en Android; ingreso con Google | Token de dispositivo; datos de la cuenta si elige Google | EE. UU. |
| **Apple (notificaciones)** | Notificaciones en iPhone (web instalada hoy; app cuando exista) | Identificador de la suscripción y el aviso (cifrado en las suscripciones web) | EE. UU. |

Los avisos de "entrenamiento cargado" y el resumen semanal de las carreras de **Strava y Garmin** no llevan distancia, tiempo, ritmo ni comparación con el plan (solo dicen que se cargó): esas marcas no permiten compartir sus datos con terceros más allá de Supabase y Vercel. Tampoco se manda a Mapbox el recorrido de esas carreras (ni de las de Wahoo y Polar): para la miniatura del Historial se le pide solo el mapa de la zona (un centro redondeado a 4 decimales, ~10 m, y un zoom; lo mismo que ya revelan los cuadros de mapa del detalle) y el recorrido se dibuja encima en el teléfono (desde 2026-11-11).
| **Apple** | Ingreso con Apple (cuando exista la app de iPhone) | Datos de la cuenta si elige Apple | EE. UU. |
| **Strava, Suunto, Wahoo, Polar, COROS** | Importar carreras y enviar el plan al reloj | Tokens de acceso; carreras; plan semanal (a Suunto y Wahoo) | Según cada marca; **Strava prohíbe usar sus datos con IA y exige borrarlos a los 7 días**: ver `docs/` y la memoria del proyecto |

Falta, para cada uno: firmar o aceptar el **contrato de tratamiento de datos (DPA)** que ofrecen en sus paneles o sitios.

## 3. Derechos de las personas y cómo se atienden hoy

| Derecho | Estado |
|---|---|
| Acceso y portabilidad | **Por correo** a `info@zancada.org` (se exporta a mano desde la base). El botón "Descargar mis datos" se sacó de la app el 2026-10-21 por decisión del dueño; la ley (RGPD, LGPD) exige poder atender el pedido, y el plazo definido en la política es de 10 días corridos para el acceso (lo ejecuta el dueño exportando a mano desde la base) |
| Borrado | **Hecho**: Perfil → "Borrar mis datos" y "Borrar cuenta" (borra todo, revoca las conexiones con relojes donde la marca lo permite (Strava, Polar, Wahoo, COROS) y exige confirmar la contraseña) |
| Rectificación | **Hecho**: el perfil, el plan y las carreras se editan en la app |
| Limitación y oposición | Por correo a `info@zancada.org`; sin automatizar |
| Retirar el consentimiento | Desconectar cada reloj; borrar los datos |
| Reclamo ante la autoridad | A indicar en la política de privacidad según el país |

## 4. Decisiones que tiene que tomar el dueño (y un abogado)

1. **Entidad legal y jurisdicción** que figuran en la política de privacidad y los términos (hoy son marcadores de posición).
2. **Edad mínima**: **hecho el 2026-10-21 con 16 años** (el valor habitual en Europa; en EE. UU. el mínimo legal es 13 con permiso de los padres, así que 16 cubre ambos). Antes de usar la app, cuenta nueva o existente, hay que tildar "Tengo 16 años o más"; no hay verificación de edad real (es una declaración). Actualización 2026-12-18: el abogado confirmó 16+ con autorización de padres o tutores legales para menores de 18; la casilla de la pantalla de consentimiento lo dice (CONSENT_VERSION 3, se vuelve a pedir a todos), los Términos (sección 3) y la Política (sección 13) lo recogen en los 6 idiomas (PR #414). Sigue sin haber verificación de edad real. Falta confirmar con el abogado el texto final y que 16 sirva en todos los países donde se lance.
3. **Base legal del tratamiento de datos de salud**: **hecho el 2026-10-21**: pantalla de consentimiento explícito (con aviso de que Zonda no es consejo médico y de que los datos se envían a un proveedor de IA), guardado en `state.consent` con versión y fecha (`CONSENT_VERSION` en `app.js`; subirla vuelve a pedirlo). Rechazar cierra la sesión. Revisar el texto con un abogado. **2026-11-26:** el consentimiento de IA pasó a ser **opcional**: se puede prender o apagar en Perfil (queda registro con fecha en `state.consent.aiLog`) y `api/chat.js` no envía nada si está apagado.
4. **Región de los datos**: si la mayoría de los usuarios estarán en la UE o Latinoamérica, evaluar mover Supabase a Frankfurt o São Paulo (no es urgente, pero es más fácil hacerlo antes de tener muchos datos).
5. **Representante en la UE** si se ofrece el servicio allí (RGPD, art. 27), según el tamaño y la actividad.
6. **Formularios de las tiendas**: "Seguridad de los datos" de Google Play y "Etiquetas de privacidad" de Apple (salen de las tablas de arriba).
7. **Retención**: definir cuánto tiempo se conservan las cuentas inactivas (por ejemplo, avisar y borrar a los 24 meses).
8. **Strava**: la regla de los 7 días contradice guardar las carreras indefinidamente; decidir si se mantiene la integración.
