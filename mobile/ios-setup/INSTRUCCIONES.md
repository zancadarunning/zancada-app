# iOS: lo que `npx cap add ios` no trae

El proyecto de iPhone (`mobile/ios/`) se genera en una Mac y no se versiona. Después de `npx cap add ios` hay que aplicar esto a mano.

## 1. Permisos y segundo plano (Info.plist)

Sin esto iOS **no pregunta nunca** por la ubicación y la carrera no mide nada.

```
cd mobile
node ios-setup/aplicar-info-plist.js
```

Agrega los textos de ubicación y de Fotos, y los modos en segundo plano `location` (GPS con la pantalla apagada) y `audio` (voz del entrenador). Se puede repetir sin problema.
Después, en Xcode: Product → Clean Build Folder, y volver a ejecutar en el iPhone. Si el iPhone ya tenía la app instalada, bórrala antes: iOS recuerda el permiso negado.

## 1b. Manifiesto de privacidad de la app

Apple exige que la app lleve su propio `PrivacyInfo.xcprivacy` (las librerías ya traen el suyo). Desde `mobile/`, con CocoaPods instalado:

    GEM_HOME=/opt/homebrew/Cellar/cocoapods/<version>/libexec ruby ios-setup/agregar-privacidad.rb

Lo declarado vive en `ios-setup/PrivacyInfo.xcprivacy` y **debe coincidir** con las etiquetas de privacidad de App Store Connect (`docs/tiendas-formularios-privacidad.md`). Si cambia una, cambia la otra. Es idempotente.

## 2. Esquema de vuelta de Google

En Xcode: target App → Info → URL Types → `+` → Identifier y URL Schemes = `org.zancada.app`.
Y en Supabase → Authentication → URL Configuration → Redirect URLs: `org.zancada.app://auth/app`.

## 3. Solo con la cuenta de pago de Apple

Sign in with Apple, notificaciones push (APNs), HealthKit y compras dentro de la app.

## Textos de permisos en los 6 idiomas
Después de `node ios-setup/aplicar-info-plist.js`, corre (desde `mobile/`, con CocoaPods instalado) para que los avisos de permiso salgan en el idioma del teléfono:

    GEM_HOME=/opt/homebrew/Cellar/cocoapods/<version>/libexec ruby ios-setup/localizar-permisos.rb

Los textos viven en `ios-setup/permisos/<idioma>.strings`. Es idempotente.

## 4. Carrera en vivo en el iPhone (Live Activity)

Muestra distancia, tiempo y ritmo en la pantalla bloqueada, en la Dynamic Island (o el notch, en los que no la tienen) y en el centro de notificaciones, igual que el aviso de Android. Funciona con iOS 16.2 o más; en versiones anteriores la app anda igual pero sin este aviso. No tiene botón de pausar (eso pide iOS 17).

Desde `mobile/`, después de `npx cap add ios`, `node ios-setup/aplicar-info-plist.js` y `npx cap sync ios`:

    GEM_HOME=/opt/homebrew/Cellar/cocoapods/<version>/libexec ruby ios-setup/live-activity/agregar-live-activity.rb

Copia las fuentes (`ios-setup/live-activity/*.swift`), crea el target `RunLiveActivity` y lo incrusta en la app. Es idempotente. El JS no cambia: usa el mismo plugin `ZancadaRunNotification` que Android (`pushRunNotification` / `clearRunNotification` en `app.js`).

Para instalarla en un iPhone real: Xcode → target RunLiveActivity → Signing → el mismo equipo que la app (la firma automática crea el identificador `org.zancada.app.RunLiveActivity`). En cada subida la versión y el número de compilación de la extensión deben ser iguales a los de la app. Para probar: empezar una carrera con la app abierta y bloquear el teléfono. Si no aparece, revisar Ajustes → Zancada → Actividades en vivo.

Verificado el 2026-12-17: compila para simulador (app + extensión, `BUILD SUCCEEDED`) y la extensión queda embebida con `NSSupportsLiveActivities`. NO se vio en pantalla (el simulador de esa Mac estaba desactualizado) ni en un iPhone real.

### Cadencia en el iPhone
`live-activity/ZancadaCadencePlugin.swift` (lo agrega el mismo script) cuenta los pasos con el podómetro del sistema (`CMPedometer`, sin cuenta de pago) y manda el evento `cadence` como en Android. Pide el permiso de Movimiento (`NSMotionUsageDescription`, ya en `aplicar-info-plist.js` y en los 6 idiomas). Si el proyecto ya tenía el target, agrega a mano `ZancadaCadencePlugin.swift` al target App y copia `ViewController.swift`.
