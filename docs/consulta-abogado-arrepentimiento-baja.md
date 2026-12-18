# Consulta para el abogado: botón de arrepentimiento y botón de baja

Preparado el 2026-12-18/19. Lo marcado **[NORMA]** es texto que se leyó en una fuente oficial o consolidada; **[INTERPRETACIÓN]** es lectura nuestra; **[NO CONFIRMADO]** es lo que no se pudo verificar. Las páginas se leyeron con una herramienta que resume: conviene releer los artículos en el original. No sustituye el consejo legal.

## Cómo funciona hoy (resumen)

- Zancada es una app de running (titular: persona física, Argentina). La suscripción se cobrará **solo por Google Play y App Store**; Zancada no cobra.
- Hay un botón de arrepentimiento y uno de baja (Ajustes → "Tu suscripción", y en la pantalla de inicio de sesión y la de pago). Con un toque registran el pedido, muestran un **código** (`ARR-…` / `BAJA-…`) y lo mandan por correo con los pasos para cancelar o pedir el reembolso en la tienda.
- **Zancada no cancela ni reembolsa nada**: lo hace la persona en su tienda (decisión del titular, 2026-12-18). Esto es técnico en iPhone (Apple no lo permite al desarrollador) y una decisión en Android (Google sí lo permite por API).
- Atención: lunes a viernes de 9 a 17 (hora de Argentina), info@zancada.org.

## Lo que dice la norma

- **[NORMA] Disposición 954/2025** (BO 4-sep-2025; derogó las Res. 316/2018 y 424/2020): enlaces llamados "BOTÓN DE ARREPENTIMIENTO" y "BOTÓN DE BAJA DE SERVICIO" "a simple vista, en lugar destacado y en el primer acceso", sin registración previa ni otro trámite (art. 1 y 4). Código de identificación dentro de las 24 h y "por el mismo medio"; además el proveedor debe "arbitrar los medios y/o adoptar las medidas necesarias, para efectivizar la revocación y/o baja solicitada" (art. 5). Atención mínima de 8 horas por día hábil de lunes a viernes si es solo electrónica; el sitio debe indicar el canal y el área responsable (art. 6). Sanciones de la Ley 24.240 (art. 7). Fuente: [Boletín Oficial, aviso 330827](https://www.boletinoficial.gob.ar/detalleAviso/primera/330827/20250904) (el PDF es imagen; se contrastó con resúmenes de estudios jurídicos).
- **[NORMA] Disposición 3/2026** (BO 6-feb-2026): permite pedir pasos razonables de validación de identidad, sin usarlos para dilatar. Solo se leyó un extracto.
- **[NORMA] Ley 24.240 art. 34 y CCyC art. 1110**: arrepentimiento en 10 días corridos desde la entrega o la celebración del contrato (lo último). Art. 1111: hay que informarlo en caracteres destacados; si no, el derecho no se extingue. Art. 1116: excepciones, entre ellas "ficheros informáticos descargables o reproducibles por vía electrónica" (no figura expresamente "servicio ya iniciado"; sitio no oficial).
- **[NORMA]** La Ley 24.240 no exige mostrar un enlace a Defensa del Consumidor. La Res. 316/2018 era el botón de baja (derogada). **[NO CONFIRMADO]** la Res. 104/2005 (MERCOSUR) podría pedir indicar el organismo; no se confirmó su vigencia.
- **[NORMA]** Persona física es "proveedor" (Ley 24.240 art. 2). La Res. GMC 37/2019 (Res. 270/2020) pide identificar al proveedor con su CUIT en el sitio.
- **[NORMA]** Las sanciones prescriben a los 3 años (art. 50). La Disposición 954 no fija un plazo de conservación.

## Lo que dicen las tiendas (documentación oficial)

- **Google Play**: el usuario cancela en Play Store → Pagos y suscripciones → Suscripciones. Reembolso: dentro de las **48 horas** puede pedirlo a Google (Pagos y suscripciones → Presupuesto e historial de pedidos → Informar de un problema); **pasado ese plazo Google lo deriva al desarrollador**, que decide "bajo sus propias políticas y la ley aplicable". El desarrollador puede cancelar y reembolsar por API (`purchases.subscriptionsv2.cancel` / `revoke`) o desde Play Console. Política de suscripciones: debe haber un método fácil de cancelar dentro de la app (puede ser un enlace al Centro de suscripciones).
- **Apple**: cancelar en Ajustes → tu nombre → Suscripciones. Reembolso: solo en reportaproblem.apple.com; **el desarrollador no puede cancelar ni reembolsar**. En prueba gratis hay que cancelar al menos 24 h antes de que termine.
- **[NO CONFIRMADO]** quién es el vendedor frente al consumidor argentino (Google/Apple) y cómo se factura el IVA.

## Preguntas para el abogado

1. **¿"Efectivizar" la baja (art. 5 de la Disp. 954) exige detener el cobro?** Hoy registramos el pedido y guiamos a la persona a cancelar en su tienda. ¿Es defendible "arbitrar los medios" así, o conviene cancelar nosotros por la API de Google en Android (en iPhone no se puede)?
2. **Arrepentimiento y Google después de las 48 h.** Hay un hueco: del día 3 al 10 la persona no puede obtener el reembolso solo de Google. ¿Debe Zancada reembolsar en Play Console? ¿Quién responde si no lo hacemos?
3. **¿Quién es el "proveedor" frente a Defensa del Consumidor cuando cobra la tienda?** ¿Las tiendas responden solidariamente (art. 40) y eso nos libera en algo?
4. **Arrepentimiento en servicios digitales ya iniciados**: ¿rige la excepción de "ya utilizados o consumidos" (art. 3 de la 954) o la del art. 1116? ¿Cómo influye la prueba gratis de 14 días en el comienzo del plazo?
5. **Ubicación del botón**: hoy está en una tarjeta plegada de Ajustes, en el inicio de sesión y en la pantalla de pago, no en Inicio. ¿Cumple "a simple vista… y en el primer acceso"?
6. **Código "por el mismo medio"**: lo mostramos en pantalla y lo enviamos por correo. ¿Alcanza?
7. **Enlace a Defensa del Consumidor**: ¿es obligatorio (Res. 104/2005 u otra)? Hoy lo mostramos en Ajustes → Acerca de.
8. **Plazo de conservación** de los pedidos y correos, y su tratamiento (Ley 25.326). Hoy se guardan sin plazo definido.
9. **Inscripción en ARCA / CUIT visible** antes de cobrar (persona física no inscripta aún).
10. **Área responsable**: ¿alcanza con "Atención al usuario" + correo y horario, o hay que nombrar un área/responsable?

## Qué hicimos ya

- Mostramos antes de registrar los pasos por menú de cada tienda y la advertencia de las 48 h de Google y de las 24 h de Apple en prueba gratis.
- El correo trae el código, la fecha, los pasos por menú y el enlace, el horario de atención y el correo.
- Aviso al titular por cada pedido (con código, plataforma e idioma) para que haya constancia.

## Decisiones tomadas (2026-12-19, el titular delegó: "toma lo mejor")

1. **Reembolsos de Google pasadas las 48 h:** se atienden **a mano en Play Console, caso por caso**, cuando la persona escriba a info@zancada.org con su código dentro de los 10 días (el correo y la hoja ya lo dicen). No se construye la cancelación por API ahora: no hay cobro activo, exige una cuenta de servicio y no resuelve iPhone. Se revisa con el abogado (preguntas 1 y 2); si dice que la baja debe cortar el cobro, se construye para Android antes de cobrar.
2. **Ubicación del botón:** no se toca Inicio (el titular ya rechazó reestructurarlo). Se queda en Ajustes, inicio de sesión y pantalla de pago hasta que el abogado responda la pregunta 5.
3. **Enlace a Defensa del Consumidor:** se mantiene en Acerca de (barato y sin riesgo).
4. **Conservación:** se conservan los pedidos y correos **5 años**, con lo mínimo (código, fecha, tipo, estado), salvo que el abogado indique otro plazo.
5. **Antes de cobrar:** inscripción en ARCA y CUIT visible (paso del titular), y probar con una compra real el reembolso de Google y los correos.
