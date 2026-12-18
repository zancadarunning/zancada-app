# App Store (Apple): qué pide y cómo estamos (2026-12-12)

Hecho contra las [Guías de revisión de Apple](https://developer.apple.com/app-store/review/guidelines/). **Borrador, no asesoramiento legal.** La página no trae el anexo del contrato de desarrollador (contenido obligatorio del paywall) ni la lista de rechazos comunes: revisar ambos antes de enviar.

## Lo que ya cumplimos
| Regla | Estado |
|---|---|
| 5.1.1(v) borrar la cuenta desde la app | Perfil > Eliminar mi cuenta (y página pública `eliminar-cuenta.html`) |
| 4.8 login equivalente | Sign in with Apple junto a Google (solo se muestra en iOS nativo) |
| 5.1.2(i) datos personales a una IA de terceros | Zonda es opcional, con permiso explícito que nombra a Anthropic y EE. UU.; la política también |
| 5.1.5 ubicación | Textos de permiso claros (`NSLocation…`) y modo de segundo plano solo `location` + `audio` |
| 5.1.3 salud | Sin publicidad ni venta de datos; sin HealthKit todavía; aviso de salud en los Términos (sección 4) |
| 1.4.1 afirmaciones médicas | No medimos nada con sensores; recomendamos ir al médico |
| 4.5.4 notificaciones | La app funciona sin ellas |
| Manifiesto de privacidad | `mobile/ios-setup/PrivacyInfo.xcprivacy` (PR #365) |
| Cifrado | `ITSAppUsesNonExemptEncryption = false` |
| 4.2 "web empaquetada" | La app va empaquetada (`webDir: www`, sin `server.url`) y usa GPS en segundo plano, voz, notificaciones y relojes |

## Lo que falta (en orden)
1. **Cuenta de Apple Developer (US$99/año):** sin ella no se puede enviar a revisión (la gratuita vence a los 7 días). Después: firma en Xcode y `TEAMID` en `apple-app-site-association`.
2. **Cuenta de prueba para el revisor (2.1):** crear una cuenta con correo y contraseña, con el test de nivel hecho y algunas carreras, y pegarla en *App Store Connect > Información de revisión*. La crea el dueño; no va al repo.
3. **Revocar Sign in with Apple al borrar la cuenta:** hoy `api/delete-account.js` revoca Strava, Polar y Wahoo pero **no** Apple. Hace falta la clave `.p8` de Apple (sale de la cuenta de pago) y guardar el token de la sesión de Apple al ingresar. Se arma con la cuenta de pago.
4. **Cobro en iPhone:** el paywall propio de la app es **solo de Android** (textos de Google Play) y está apagado (`PAYWALL_ENABLED = false`). En iPhone se usa el paywall prearmado de RevenueCat con la compra dentro de la app. Debe mostrar precio, período, renovación automática, prueba gratis, "Restaurar compras" y enlaces a Términos, Privacidad y Botón de arrepentimiento (`/arrepentimiento.html`). **No** nombrar Google Play en iPhone. La tarjeta "Suscripción" de Perfil y el aviso al borrar la cuenta también hay que adaptarlos a la App Store.
5. **App Store Connect:** URL de la política (`https://www.zancada.org/privacy.html`), URL de soporte, etiquetas de privacidad (borrador en `docs/tiendas-formularios-privacidad.md`), clasificación por edad (16+; responder con sinceridad), capturas sin referencias a Android.

## Notas para el revisor (copiar en inglés)
> Zancada is a running-coach app. It records runs with GPS (including with the screen off, which is why the Location and Audio background modes are declared: GPS tracking and spoken coaching cues during a run), builds a personalised training plan, and imports workouts from the user's watch brand accounts (Garmin, Suunto, Wahoo, Polar, COROS).
> Zonda is an optional AI coach. It is off until the user turns it on and agrees to send training and health data to Anthropic (USA); it can be turned off any time in Profile.
> Account deletion: Profile > Eliminar mi cuenta. Sign in with Apple is offered next to Google.
> The app is for ages 16+. Users aged 16–17 may use it, and subscribe, only with the authorization of their parents or legal guardians, who accept the Terms and Privacy Policy on their behalf; the consent screen asks for this and the Terms (section 3) and Privacy Policy (section 13) say so.
> Demo account: <usuario> / <contraseña> (completed level test, sample runs). To test GPS without running, use Run > Start and move the simulator location.
> Subscriptions (if enabled): handled by RevenueCat in-app purchase; "Restore purchases" is on the paywall.

## Cosas a vigilar
- Capturas y ficha sin "Android", "Google Play" ni "APK" (2.3.10).
- Sin menciones de pagar fuera de la app (3.1.1).
- Si algún día se agrega HealthKit: texto de propósito, sin usarlo para publicidad y sin guardarlo en iCloud (5.1.3).
