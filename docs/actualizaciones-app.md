# Aviso de versión nueva de la app (Android e iPhone)

Hecho el 2026-12-18. La pantalla vive en `index.html` (`#update-sheet`) y la lógica en `app.js` (bloque "Aviso de versión nueva"). El servidor es `api/app-version.js`.

## Cómo funciona

- Solo en la app nativa. Al abrirla (a los 6 s) y al volver a ella, consulta el plugin `@capawesome/capacitor-app-update` (versión 8.1.1: la 9.x pide Capacitor 9) y `/api/app-version`.
- **Android:** si Google Play ofrece una versión nueva, el aviso es opcional. La descarga es una actualización "flexible" dentro de la app ("Descargando…" y después "Reiniciar para instalar"). Si es obligatoria se usa la actualización inmediata de Google.
- **iPhone:** no hay actualización dentro de la app; el botón abre la ficha de la App Store. El aviso opcional sale cuando la App Store tiene una versión más nueva.
- **Obligatoria:** sin "Ahora no", y el botón Atrás y Escape no la cierran. Se activa si la versión instalada es menor que `min` en `api/app-version.js`, o si en Android Google le puso prioridad 5 o más a la versión (solo se puede con la API de desarrolladores de Play, no con la consola).
- **Cuándo no se muestra:** durante una carrera, sin el alta terminada, con el consentimiento abierto, ni si la consulta falla (nunca se bloquea a nadie por un error). Si no es buen momento, reintenta cada minuto hasta 12 veces.
- **Opcional:** como mucho una vez cada 20 h, y después de "Ahora no" no vuelve en 3 días. Desde Perfil → "Buscar actualización" se puede pedir a mano.

## Cómo volver obligatoria una versión

1. Subir `min` en `api/app-version.js` (Android: el `versionCode`, un número; iPhone: la versión, por ejemplo `1.0.34`) y desplegar.
2. **Nunca** poner `min` más alto que la versión que Google o Apple están revisando: bloquearía al revisor.
3. Las versiones instaladas antes de que existiera este aviso (hasta la 1.0.33 de Android) no lo tienen y no se pueden forzar.

## Pendientes para iPhone

- Cuenta paga de Apple Developer y ficha creada en App Store Connect.
- Poner el ID numérico de la app en `ios.appId` de `api/app-version.js` (sale en la dirección de la ficha: `apps.apple.com/app/id123456789`).
- Alinear la numeración: `MARKETING_VERSION` en `mobile/ios/App/App.xcodeproj/project.pbxproj` igual a la de Android (1.0.x) y subir `CURRENT_PROJECT_VERSION` en cada envío.
- El aviso de iPhone solo se puede probar con la app ya publicada.

## Probar en Android

- Solo funciona con la app instalada desde Google Play (no con un APK de pruebas). En el emulador sin Play no sale nada (comportamiento esperado).
- Con la prueba cerrada: instalar una versión de código menor desde Play, publicar una mayor y abrir la app.
- Si la app no está instalada desde Play el plugin falla y el aviso simplemente no aparece.

## Privacidad

No cambia nada: se consulta a Google Play, a la App Store y a nuestro servidor. No se guarda ni se envía ningún dato nuevo. En el teléfono se guardan solo dos fechas (`zancada_upd_snooze`, `zancada_upd_last`).
