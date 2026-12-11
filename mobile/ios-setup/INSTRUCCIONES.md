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

## 2. Esquema de vuelta de Google

En Xcode: target App → Info → URL Types → `+` → Identifier y URL Schemes = `org.zancada.app`.
Y en Supabase → Authentication → URL Configuration → Redirect URLs: `org.zancada.app://auth/app`.

## 3. Solo con la cuenta de pago de Apple

Sign in with Apple, notificaciones push (APNs), HealthKit y compras dentro de la app.

## Textos de permisos en los 6 idiomas
Después de `node ios-setup/aplicar-info-plist.js`, corre (desde `mobile/`, con CocoaPods instalado) para que los avisos de permiso salgan en el idioma del teléfono:

    GEM_HOME=/opt/homebrew/Cellar/cocoapods/<version>/libexec ruby ios-setup/localizar-permisos.rb

Los textos viven en `ios-setup/permisos/<idioma>.strings`. Es idempotente.
