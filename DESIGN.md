---
name: Zancada
description: Tu coach de running — planes personalizados, seguimiento de carreras y un coach con IA.
colors:
  asphalt: "#0A0A0A"
  asphalt-2: "#18181B"
  asphalt-3: "#202023"
  asphalt-4: "#2C2C30"
  chalk: "#EDEFEF"
  mist: "#9AA1A5"
  mist-dim: "#969CA0"
  hivis: "#D6FF3F"
  hivis-dim: "rgba(214,255,63,.14)"
  ink: "#121415"
  clay: "#C06A2E"
  clay-dim: "rgba(192,106,46,.16)"
  danger: "#FF3B30"
  danger-dim: "rgba(255,59,48,.16)"
  zone1: "#7B9BC9"
  zone2: "#7CB88F"
  zone3: "#D4B356"
  zone4: "#CC8A56"
  zone5: "#C9695C"
  light-asphalt: "#F2F4EC"
  light-asphalt-2: "#FFFFFF"
  light-asphalt-3: "#E8EBDF"
  light-asphalt-4: "#D3D8C6"
  light-chalk: "#171A10"
  light-mist: "#586050"
  light-mist-dim: "#626A58"
  light-hivis-text: "#476000"
  light-clay: "#A84E1C"
  light-danger: "#D6291C"
  light-zone1: "#1B5FBF"
  light-zone2: "#17803D"
  light-zone3: "#8A6800"
  light-zone4: "#B25500"
  light-zone5: "#C0281E"
  hivis-edge: "#8DB600"
  hivis-line: "#689000"
  zone5-fill: "#E2736A"
  hivis-pale: "#EAF7B4"
  ink-on-lime: "#101200"
typography:
  display:
    fontFamily: "'Bebas Neue', sans-serif"
    fontSize: "22px–60px (contextual: 22px section headers, 25–32px stat highlights, 60px splash wordmark)"
    fontWeight: 400
    lineHeight: 0.9
    letterSpacing: "0.02em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', Inter, system-ui, sans-serif"
    fontSize: "14px–16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', Inter, system-ui, sans-serif"
    fontSize: "10.5px–12.5px"
    fontWeight: 600
    letterSpacing: "0.04em–0.09em"
  mono:
    fontFamily: "'JetBrains Mono', monospace"
    fontWeight: 400
rounded:
  xs: "8px"
  sm: "14px"
  md: "20px"
  pill: "999px"
spacing:
  card-padding: "22px"
  field-padding: "13px 15px"
  gap-sm: "8px"
  gap-md: "16px"
components:
  button-primary:
    backgroundColor: "{colors.hivis}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "15px 22px"
  button-outline:
    backgroundColor: "{colors.asphalt-2}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.pill}"
    padding: "15px 22px"
  card:
    backgroundColor: "{colors.asphalt-2}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.md}"
    padding: "22px"
  chip-active:
    backgroundColor: "{colors.hivis-dim}"
    textColor: "{colors.hivis}"
    rounded: "{rounded.sm}"
  chip-inactive:
    backgroundColor: "{colors.asphalt-2}"
    textColor: "{colors.mist}"
    rounded: "{rounded.sm}"
---

# Design System: Zancada

<!-- 2026-10-07: pasada "Apple" -- neutros del tema claro de Apple (#F5F5F7 / #1D1D1F / hairline #D2D2D7), tarjetas planas sin sombra, radios 20/14, tipografía del sistema (SF en iPhone) con tracking negativo, botones 600, secundario de línea fina, títulos de tarjeta en minúscula. Se conserva la identidad: Bebas Neue en momentos hero y el lima #D6FF3F como único acento. -->
## Overview

**Creative North Star: "La Pista Nocturna" (The Night Track)**

Zancada is built for running before the sun's up or after it's down — the hours when a runner's own visibility is the thing keeping them safe. Near-black carbon (`#0A0A0A`) is the committed default and the only theme every design decision in this document is written against: nothing here is "dark mode" bolted onto a light design. A light theme exists too (see [Themes](#themes) below) — it was built once, removed entirely at the user's request, and later re-requested by that same user, so it now ships as a real, maintained second surface rather than an experiment. It is not a second design language: every rule, token role, and named rule in this document applies identically in both themes, just through each theme's own token values. Out of the dark theme's carbon, one color does real work the way hi-vis gear does in real life: a lime-green accent (`#D6FF3F`) that exists to be seen, not to decorate. It marks the thing that's active, the button that matters, the number that's live right now — everywhere else, the screen stays quiet.

Surfaces separate from each other by luminosity, not by borders. Cards sit a few steps lighter than the page behind them; hairline strokes exist only as a faint finishing touch, never as the primary way two surfaces tell each other apart. Numbers — pace, distance, time, splits, percentages — always render in a monospaced face, so a runner glancing down mid-stride reads a tabular, precise, GPS-watch kind of number, visually distinct from the conversational prose around it. Everything else about the shape language is built for a hand that might be tired, sweaty, or moving: big pill buttons, generous 20px card corners, and a tab bar that floats like a HUD, its center pinned by a raised circular "Correr" button that has to be visibly gravity-defying to earn the interruption of stopping your day to start a run.

**Key Characteristics:**
- Dark is the committed default — carbon-black ground, every surface and rule in this document specified against it first. A real, maintained light theme exists as an opt-in (system-preference or manual toggle), using the same tokens re-valued for contrast on white, never a second design language.
- Depth from luminosity layering, not from borders — hairlines are a whisper, not the boundary.
- One accent color, hi-vis lime, used with the same restraint and purpose as real reflective gear.
- Every number on screen renders in JetBrains Mono; every heading renders in Bebas Neue.
- Large, confident, pill-and-round-corner shapes built for a runner's hand, not a mouse pointer.

## Colors

A near-monochrome carbon scale carries almost the entire interface; a single hi-vis accent is spent deliberately, plus a small semantic set for terrain and effort.

### Primary
- **Hi-Vis Lime** (`#D6FF3F`): the one color that means "this is active / this is the one action." Primary CTAs, active nav/tab state, active chips and toggles, focus rings, the live-progress fill, the splash wordmark's accent letter. Always paired with `--ink` (`#121415`) as its text/icon color when used as a fill, never with white.
- **Hi-Vis Dim** (`rgba(214,255,63,.14)`): the same color as a translucent wash — active chip backgrounds, success toasts, the subtle radial glow behind the app shell.
- **Hi-Vis Glow** (`rgba(214,255,63,.32)`): used only as a `box-shadow` color, not a fill — the literal glow under the primary button and active segmented control, echoing reflective material catching light.

### Secondary
- **Clay** (`#C06A2E`): a burnt-orange/terracotta reserved for trail/off-road context (the "trail" terrain tag, load-caution warnings) — the app's other outdoor-surface color, distinct from the safety-signal lime.

### Neutral
- **Asphalt** (`#0A0A0A`): the base page background. The darkest tone in the system; nothing sits darker than this.
- **Asphalt Raised** (`#18181B`): card and primary surface background — one deliberate step up from Asphalt so cards read as elevated by contrast alone.
- **Asphalt Recessed** (`#202023`): inset/interactive surfaces sitting *within* a card — segmented-control tracks, stat boxes, the history-map placeholder.
- **Asphalt Stroke** (`#2C2C30`): input borders and other structural strokes where a border is actually load-bearing (form fields), as opposed to the near-invisible hairline.
- **Chalk** (`#EDEFEF`): primary text and icon color on dark surfaces.
- **Mist** (`#8B9296`): secondary text — labels, captions, muted body copy.
- **Mist Dim** (`#878D90`): tertiary/disabled text, placeholder text, the least emphasis available. Tuned specifically to clear 4.5:1 against the darkest surface it ever sits on (`--asphalt-3`, e.g. a locked achievement medal's "X km to go" label) — a lighter value would fail AA there even though it would pass against the page background alone.
- **Overlay Hairline** (`rgba(255,255,255,.045)`): the only border most cards and buttons get — intentionally almost invisible; it's a finishing detail, not the mechanism that separates surfaces.

### Effort Zones (semantic, not brand)
- **Zone 1** (`#7B9BC9`, slate blue) → **Zone 5** (`#C9695C`, muted brick), stepping through sage green (`#7CB88F`), muted gold (`#D4B356`), and terracotta (`#CC8A56`) — a fixed five-step scale for heart-rate/pace training zones, cool-to-hot mapping easy effort to max effort. Deliberately desaturated from a generic saturated "traffic light" scale so the five hues read as part of this system's moody, carbon-and-clay register rather than an imported Material palette. Each zone also has a `-bg` translucent variant (`.18` alpha at rest, `.15` alpha in a live/active context) for its badge background. This scale is functional data-encoding, not brand expression — never repurpose these five hues for anything else.

### Named Rules
**The Luminosity-Not-Line Rule.** Two adjacent surfaces separate because one is measurably lighter than the other, not because a hard border was drawn between them. Reach for a lighter Asphalt step before reaching for a stroke.

**The One Signal Rule.** Hi-Vis lime means "active" or "this is the one thing to act on" — never used as a decorative accent, never applied to more than the thing currently earning attention. If everything is lime, nothing is. This governs status badges, tags, and fills (a card, a chip, a bar) — anywhere lime stands in for "this is the answer." It does not govern the leading icon inside a row-nav card (Perfil's list rows, and the equivalent icon slot elsewhere): every such icon is tinted Hi-Vis-Text consistently, on every screen, as a confirmed identity choice, not a signal — treat that tint as a fixed property of the icon slot itself, the same way its size and stroke weight are fixed, not as an instance of "the one thing to act on."

## Themes

Dark is the default and the theme every other section of this document describes first. Light is a fully supported second theme, not a fallback or an afterthought — reached automatically when the OS is set to light mode (`prefers-color-scheme: light`) and overridable by hand with a three-way toggle in Perfil → Preferencias (System / Dark / Light), which forces `data-theme="light"` or `"dark"` and wins over the OS setting. Both paths redefine the exact same token names; nothing downstream (components, named rules, spacing, shapes) needs to know which theme is active.

### Light Theme Colors
- **Asphalt** (`#F2F4EC`) / **Asphalt Raised** (`#FFFFFF`) / **Asphalt Recessed** (`#E8EBDF`) / **Asphalt Stroke** (`#D3D8C6`): the same luminosity-ladder roles as dark, inverted. The light theme was rebuilt from scratch (2026-12): a grey-white page with a faint green cast, white cards, near-black ink. Asphalt Raised goes fully white so cards read as the lightest surface, the opposite relationship from dark theme's "cards are lighter than the page."
- **Chalk** (`#171A10`), **Mist** (`#586050`), **Mist Dim** (`#626A58`): re-tuned, not simply inverted, and tinted olive to sit with the lime brand instead of the cold grey of the first version. Mist and Mist Dim are checked for AA against their worst-case surface (Asphalt Stroke and the locked-achievement medal). In dark theme Mist and Mist Dim were lightened on 2026-12-05 to `#9AA1A5` / `#969CA0` (5.3 and 5.0:1 on the chip and selected-row surface).
- **Hi-Vis** stays `#D6FF3F` as a solid **fill** in both themes — it's the brand mark, not a mode-dependent color. As **text** (`Hi-Vis-Text`) it darkens to `#476000`: the pure lime fails contrast as text on white, so the system carries two roles (fill vs. text) precisely so the fill never has to compromise for legibility.
- **Clay** (`#A84E1C`) and **Danger** (`#D6291C`) darken the same way Hi-Vis-Text does — same hue, saturated enough to stay recognizable as the same color, dark enough to read as text on white.
- **Effort Zones**: re-darkened per zone (4.8–8.2:1 contrast) rather than auto-inverted, specifically to avoid landing on generic saturated Tailwind-style blue/green/amber/orange/red — the desaturated, carbon-and-clay register of the dark-theme zone scale is a deliberate brand property, not an accident of dark-mode rendering, so the light values were hand-picked to preserve that same moody register rather than just "the same hex, lighter."
  Current light text values: Zone 1 `#1B5FBF`, Zone 2 `#17803D`, Zone 3 `#8A6800`, Zone 4 `#B25500`, Zone 5 `#C0281E`. Live-chart and route colors use the `-fill` tokens, never these.
- **Zone *-Fill*** variants exist separately from the text-oriented Zone colors above: the light theme needs a tone dark enough to read as *text* on white, but that same dark tone has too little contrast to work as a *solid background* with Ink text on top (donut chart segments, the live route line). The `-fill` tokens keep the dark theme's original saturated hues for exactly those solid-background contexts, in both themes.

### Named Rules
**The Fill-Stays-Text-Adapts Rule.** Any color used as a solid fill (Hi-Vis buttons, Zone-fill chart segments) keeps its brand hue across both themes unchanged. The same color used as *text* gets its own theme-specific, contrast-driven value (Hi-Vis-Text, the darkened Clay/Danger, the darkened per-zone text colors). Never assume a single token value covers both uses — that's why fill and text roles are separate tokens, not one color read two ways.

### Map & Telemetry Colors
The live-run and history route maps (Leaflet + Mapbox tiles) use their own small, hardcoded palette — `#0B5D2E` (route polyline), `#4ADE80` (start-point marker fill), `#fff` (start-point marker stroke) — that is deliberately **not** drawn from the app's own token system. These render on top of real street-map imagery (beige roads, blue water, green parks), not the app's carbon/lime chrome, so they're chosen for legibility against map tiles rather than for brand consistency. Treat this as a scoped, intentional exception: don't "fix" a map color to match a UI token, and don't extend the brand palette's hi-vis/clay colors onto the map layer, where they'd clash with or disappear into the basemap.

### Light-Theme Hand Blends
`.card-highlight`, `.confirm-card`, `.card-shell-hivis`, and `.card-shell-clay` use hand-written `rgba(...)` values in their light-theme CSS (not a token) because they need to blend with frosted-glass/gradient backgrounds — the same opacities tuned to disappear subtly into dark theme's carbon (3–4% alpha) would be nearly invisible, or render wrong, against white. These are a documented exception, not drift: don't move them onto token variables, since their whole purpose is a one-off blend tuned per-surface.

## Typography

**Display Font:** Bebas Neue (with sans-serif fallback)
**Body Font:** the system font stack — `-apple-system, BlinkMacSystemFont, 'SF Pro Text'` (SF Pro on iPhone, Roboto/system elsewhere), with Inter as the web fallback; `SF Pro Display` is used for large text where the system exposes it
**Label/Mono Font:** JetBrains Mono

**Character:** A tall, condensed, all-caps poster face for anything that announces itself (headings, big stats, the wordmark) against a workmanlike, highly legible grotesque for everything you actually read, with a tabular mono face reserved strictly for numbers — the pairing reads like a race bib next to a watch face.

### Hierarchy
- **Display** (Bebas Neue, 400, 25–60px contextual, line-height 0.9, letter-spacing 0.02em): hero moments only — the splash wordmark, the four tab-view titles (Plan/Correr/Historial/Coach), login/signup/onboarding step titles, and standout stat highlights (e.g. days-to-race countdown). Always uppercase-reading by nature of the typeface itself, not text-transform.
- **Subtitle** (Inter, 800, 22px typical, letter-spacing -0.01em): the `<h2>` title of a secondary overlay or modal reached by drilling in (Datos personales, Editar carrera, Objetivos, and the ~15 other settings/info panels). Same structural role as Display — "this screen's title" — but in a strong Inter weight instead of the poster face, so Display stays reserved for moments that should hit harder.
- **Body** (Inter, 400, 14–16px, line-height 1.5): running copy, descriptions, chat messages, form values.
- **Label** (Inter, 600–700, 10.5–12.5px, letter-spacing 0.04–0.09em, often uppercase): field labels, card eyebrow headers (`.card h3`), tag text.
- **Mono** (JetBrains Mono, tabular figures): every metric on screen — pace, distance, elapsed time, dates, percentages, the live run timer. Never used for prose.

### Named Rules
**The Data-Is-Mono Rule.** Any value that is a measurement — distance, time, pace, percent, a date — renders in JetBrains Mono. This is how a runner tells "a number I can trust" from "a sentence," at a glance, mid-stride.

**The Hero-Only Display Rule.** Bebas Neue is reserved for the handful of moments that should announce themselves — the app's own name, the four things you can navigate to, and the numbers that matter most. A screen you drilled into to change a setting gets Subtitle instead. If Bebas Neue shows up on every screen, it stops being a voice and becomes wallpaper.

## Layout

Single-column, mobile-first, capped at `max-width: 480px` and centered — the app never tries to become a desktop layout, it stays phone-shaped even in a wide viewport. Content view padding is `4px 20px 20px`. Cards stack vertically with `16px` margin between them and `22px` internal padding. A sticky `header.top` (blurred, translucent) pins to the top of the scroll; a floating pill-shaped `nav.tabbar` pins to the bottom via `position: sticky`, inset from the screen edges by 14px, so it reads as a HUD element rather than an edge-to-edge bar. Overlays and bottom sheets are full-screen panels (not true modals) that slide/fade in from the same 480px column.

## Elevation & Depth

Depth comes from two complementary systems working together, not shadows alone: a **luminosity ladder** (Asphalt → Asphalt Raised → Asphalt Recessed) does most of the work of telling surfaces apart, while soft, ambient (never hard-edged) shadows add a second, subtler layer of lift for things that float above the page — cards, the tab bar, modals, and confirm sheets.

### Shadow Vocabulary
- **Card** (`box-shadow: none`): since the 2026-10-07 Apple pass, cards and chips are flat — they separate from the page by luminosity alone (the ladder above), with no shadow. Shadows below are reserved for things that float.
- **Large / Modal** (`box-shadow: 0 16px 48px rgba(0,0,0,.55)`): deeper, more diffuse — reserved for things that visually float above the whole page: confirm dialogs, sheet overlays.
- **Hi-Vis Glow** (`box-shadow: 0 10px 24px rgba(214,255,63,.32)`, tighter `0 4px 14px` on smaller elements): a colored glow instead of a neutral shadow, used only under lime-filled elements (primary button, active segmented choice) — depth and "this is lit up" read as the same gesture.

### Named Rules
**The Ambient-Only Rule.** Where a shadow exists at all (floating sheets, the tab bar, modals), it is soft and diffuse (`rgba(0,0,0,.4–.55)` blurred), never sharp or directional. A shadow signals "this surface is above the page," not "light is coming from a specific angle."

## Shapes

Two radius steps, both generous, plus a hard pill for anything you tap to act: `14px` (`--radius-sm`) for inputs, chips, tags, and secondary surfaces; `20px` (`--radius`) for cards, confirm dialogs, and the splash panel; `999px` for every button, the tab bar itself, switches, and the language pills. Corners get rounder as an element gets more "actionable" — a card corner is generous, a button corner is total. No sharp (0px) corners appear anywhere in the system.

A third, smaller step — `8px` (`rounded.xs`) — is documented for compact inline controls that are visibly too small to carry the full 14px scale (a tiny icon thumbnail, a dense number input, a small secondary action button inside a list row). Found in an audit: roughly 14 such spots across the codebase currently use ad-hoc values between 2px and 16px instead of this token, because no compact tier existed to reach for. This token exists so *new* compact controls have a documented value to use — normalizing the existing scattered spots to it is follow-up work, since several of them need a visual check (not just a find-and-replace) to confirm 8px is right for that specific element before changing it.

## Components

### Buttons
- **Shape:** full pill (`border-radius: 999px`), full-width by default, `15px 22px` padding.
- **Primary:** Hi-Vis fill, Ink text, Hi-Vis Glow shadow; scales to `0.98` on press with a tightened glow — feels like a press, not a color swap.
- **Outline:** Asphalt Raised background, Chalk text, the near-invisible hairline border, Card shadow; scales to `0.97` on press with a flash of the `--press` overlay.
- **Danger:** Danger-Dim background, Danger text — no border, kept visually quiet relative to Primary so it doesn't compete for attention.
- **Disabled:** Asphalt Raised background, Mist-Dim text, hairline-strength stroke, `cursor: not-allowed` — visually recedes rather than grays out harshly.

### Chips / Tags
- **Choice chips** (segmented pickers, filters): Asphalt Raised background, Mist text, hairline border at rest; Hi-Vis Dim background + Hi-Vis text + Hi-Vis Glow when active. Segmented variants (2–3 mutually exclusive options in one pill-shaped track) drop the individual borders and shift the active state to a solid Hi-Vis fill instead of a tint.
- **Semantic tags** (terrain, load risk): small pill, uppercase label type — Asphalt Stroke/Chalk for neutral (asfalto), Clay-Dim/Clay for trail and load-caution, Danger-Dim/Danger for load-risk, a dashed hairline "soon" variant for unavailable features.

### Cards / Containers
- **Corner Style:** 20px (`--radius`).
- **Background:** Asphalt Raised, no alpha/translucency (cards sit above swipe-to-delete action backgrounds, so a flat opaque fill is required, not just visual preference).
- **Shadow Strategy:** Card shadow (see Elevation & Depth) plus the 1px inner top highlight.
- **Border:** Overlay Hairline only.
- **Internal Padding:** 22px; card eyebrow headers (`h3`) are 11.5px uppercase Label type with 12px bottom margin before content.

### Inputs / Fields
- **Style:** Asphalt Raised background, 1.5px Asphalt Stroke border, 14px radius, 13px/15px padding, 16px font size (kept at 16px specifically to avoid iOS Safari's auto-zoom-on-focus).
- **Focus:** border shifts to Hi-Vis, plus a `0 0 0 3px` Hi-Vis-Dim ring — the same accent-as-signal language as everywhere else in the system.
- **Error:** Danger-colored helper text beneath the field; the field chrome itself does not change state.

### Navigation (tab bar)
- **Style:** a floating pill, sticky to the bottom with a 14px inset on every side, translucent blurred background (`backdrop-filter: blur`) over the Tabbar-Bg color — reads as glass, not a flat bar.
- **States:** inactive icons/labels in Mist-Dim; the active tab's icon gets a Hi-Vis-Dim rounded backdrop and Hi-Vis text; press scales the button to `0.9`.
- **Signature Component — the raised primary action:** the center "Correr" (Run) tab breaks the row — it's a 56px Hi-Vis-filled circle that hangs 24px above the rest of the bar, with its own Hi-Vis Glow shadow that intensifies when active. It's the one nav item that behaves like a floating action button, not a tab, because starting a run is the one action this app exists to make effortless.

### The Elevation Squiggle (signature motif)
A small hand-drawn line — five short climbs and descents ending flat, `viewBox="0 0 60 14"`, stroked in Clay (`#C06A2E`), never filled — is the one purely decorative, non-functional mark in the whole system: a miniature elevation profile, the one piece of "running" imagery that isn't a stat or an icon. It appears as a section-divider glyph (before "Conectividad," "Preferencias") paired with an uppercase label and a trailing hairline, and, enlarged and dimmed to ~60-70% opacity, as the centerpiece of empty states that are specifically about *not having run yet* (an empty Historial, a Plan week with no data) — "here's the shape of the road ahead" rather than a generic clock or folder icon. Reuse this exact path when a new empty state or section break needs a running-specific touch; do not invent a second decorative glyph alongside it.


### Neon pass (2026-10-08)
- **Neon rim on lime fills.** Every Hi-Vis-filled button (primary, Empezar, the raised Correr circle, pause, chat send, week arrows, active segmented choice) carries `--neon`: a 1.5px light-lime ring plus two soft lime glows (`--neon-press` is the smaller version used when pressed and on small controls). Disabled buttons stay unlit. This supersedes the flat-button note above for lime fills only; cards and neutral buttons stay flat.
- **Ambient light.** `--ambient` / `--ambient-card` drive a faint lime halo rising from the tab bar (`#app::after`) and a soft glow around the Today card when it has a real session.
- **Weekly progress ring.** Inicio's week card shows an SVG ring (done vs planned, km or minutes) with a neon stroke; the three week stats sit beside it as a list.
- **Today card numbers.** Session title 52px and distance 44px in Bebas Neue (hero numbers); everything else on that card stays Inter/mono per the Data-Is-Mono rule.
- **Tab transitions.** Views slide 18px in the direction of travel (right when moving forward along the tab bar, left when going back), 200ms ease-out; disabled under reduced motion.
- **Icon stroke.** Line icons render at 1.8px; small glyphs (chevrons, plus, check) at 2.2px. Enforced by a CSS rule on `svg[stroke="currentColor"]`, so new icons need no per-icon stroke-width.
- **Route sketch in Historial.** Each run card draws its GPS route as a neon SVG line behind the Mapbox image (`routeSketchSvg`); the map fades in over it, and if the image fails the sketch stays.
- **Plan zone bar.** Each training day has a 3px bar on its left in its effort-zone fill color (`data-zone`); today's bar is thicker and glows, and today's row has a faint lime wash. (A dot was tried on 2026-12-04 and reverted at the owner's request: the owner wants bars, not dots.)
- **Collapsing titles.** When the big view title (TU SEMANA / CORRER / TU HISTORIAL) scrolls out, it replaces the date in the top bar (`header.titled`).
- **Chat.** Bubbles have more padding, the quick-reply chips are one horizontally scrolling row with a fade on the right edge, and the typing dots glow lime.
- **Week ring completion.** The first time the ring hits 100% in a week it flashes (scale + neon glow) with a short haptic; it keeps a stronger glow while complete.
- **Skeletons.** `.skel-line` (shimmer) stands in for text still loading, currently the connected-devices summary in Perfil.
- **Welcome/onboarding.** Wordmark accent letter and the onboarding progress bar glow; step titles are 36px Bebas Neue.
- **Viewport.** Pinch zoom stays disabled (`user-scalable=no`) on purpose; large system font sizes (tested at 130%) must not clip text.

### Liquid-glass pass (2026-10-08)
- **Chat background = athletics track.** A top-view running track (7 lanes + start line) is the fixed background of the Zonda chat (`#coachChatWrap::before`, lime at ~26% with a soft glow; olive in light). The same drawing is the illustration of the empty Historial (it is deliberately NOT on the welcome screen). **This replaces the Elevation Squiggle as the decorative empty-state glyph**; the squiggle remains the Perfil section divider.
- **Zonda header = liquid glass.** The avatar/title block is a floating capsule: translucent gradient, `backdrop-filter` blur 26px + saturate, a specular sheen in the top-left corner, soft shadow, **no outline**. Messages scroll underneath it. It compacts when the keyboard is open (`max-height:660px`).
- **Tab bar = liquid look without live blur.** A floating capsule with a gradient surface, sheen and soft shadow, no border. It deliberately does **not** use `backdrop-filter`: it is always visible and that effect measurably janked scrolling on low-end phones. Keep it that way. The top bar (ZANCADA + date) stays flat, not enclosed in a capsule.
- **Tap feedback.** Primary buttons, tabs, chips, choices and the run controls fire a light haptic (`hapticTap`, native app only).
- **Chat details.** Day separators (Hoy / Ayer / date), contextual `Sí, dale` / `No, gracias` chips when Zonda's last message ends in a question, and tappable trend bars with a one-line tooltip.
- **Perfil.** Avatar has the neon ring; a streak chip appears from 2 consecutive weeks. **Run countdown** digits glow in neon, and "GO" flashes.

### Completion pass (2026-10-08)
- **Toasts** are glass-look capsules with the icon in a circle (lime for success, red for error). **Confirmations** are bottom sheets (grabber, primary action on top, gray Cancel) — no live blur.
- **Share cards** stay transparent stickers (they are overlaid on the runner's own photo) but carry the mini 4-lane track emblem, a glowing ZANCADA wordmark, a glowing route line and lime separators.
- **Level test:** steps are numbered with neon discs; the day picker is a list of date-badge rows (today = lime badge, scheduled = lime inset ring). The calendar's today uses a lime ring and the month title is capitalized only on the first letter.
- **Tu progreso (Historial):** 8-week km bars (current week lime), average-pace line (faster is higher, with a delta line), and a stacked time-in-zone bar for the last 4 weeks. Static inline SVG, no filters.
- **Guided tour:** first-run, 4 spotlight steps (Plan, Run, Zonda, Perfil); only for accounts under 14 days old, once, and it waits if a sheet is open. Re-playable from Perfil → Acerca de.
- **Tab icons** are custom line icons: Inicio = top-view track, Plan = calendar with an elevation squiggle, Historial = winding route between two dots, Perfil = head with a headband. The Correr shoe is unchanged.

### Engagement pass (2026-10-08)
- **Medals** (Logros) are drawn SVG medals: lime disc + ribbon + star when unlocked, dashed outline when locked. No filters.
- **Weekly recap** card on Inicio on Sundays and Mondays (km, runs, pace, delta vs. previous week); dismissed per week.
- **Missed level test:** Inicio shows a card offering to pick another day instead of the generic test banner.
- **Empty Historial:** title + body + "Salir a correr" CTA. Light theme: pace chart and medals use the dark lime (--hivis-text).

## Do's and Don'ts

### Do:
- **Do** separate surfaces by moving up the Asphalt luminosity ladder before adding a stroke.
- **Do** render every measurement (pace, distance, time, date, percent) in JetBrains Mono.
- **Do** reserve Bebas Neue for hero moments (splash, the 4 tab titles, auth/onboarding, standout numbers); use Subtitle (Inter 800) for overlay/modal screen titles.
- **Do** keep the primary "Correr" tab visually distinct (raised, circular, glowing) from the other four flat tab-bar items.
- **Do** pair a Hi-Vis fill with Ink (`#121415`) text/icons, never white or Chalk.
- **Do** keep shadows soft and ambient (large blur, no offset drama); depth should feel like the surface is lit, not like it's casting a directional shadow.

### Don't:
- **Don't** treat the light theme as a quick invert of dark values — every re-tuned color (Mist Dim, Hi-Vis-Text, Clay, Danger, the Effort Zones) was chosen against a specific contrast target or to preserve the system's desaturated register, not derived mechanically. Changing a dark-theme color without checking whether light theme needs its own re-tuned value is how this document went stale the first time.
- **Don't** design a feature against dark theme only and assume light theme "just works" — verify both, since they're two maintained surfaces now, not one canonical theme plus a toggle nobody uses.
- **Don't** use hard borders as the primary way two surfaces read as separate; the hairline (`rgba(255,255,255,.045)`) is a finishing touch, not a boundary.
- **Don't** spend the Hi-Vis accent on more than one "this is the active/primary thing" per screen — it loses its meaning (and its resemblance to real hi-vis gear) the moment it's decorative.
- **Don't** repurpose the five effort-zone colors (Zone 1–5) for anything other than heart-rate/pace zone data — they're a fixed semantic scale, not a brand palette to draw from.
- **Don't** use a sharp 0px corner anywhere; the system's smallest radius is 8px (`rounded.xs`, reserved for compact inline controls — see Shapes), and 14px for anything larger than that.
- **Don't** put prose or labels in JetBrains Mono, and don't put a measurement in Inter — the mono/sans split is how the interface tells data from language.

### Polish pass (2026-12-04)
- **Radius scale enforced.** Loose radii (10, 11, 12, 16, 18, 22, 26, 28, 30, 32 px) were folded into the three steps: `8px` for tiny inline controls, `14px` for inputs/chips/secondary surfaces, `20px` for cards and sheets, `999px` for the tab bars (app and boot skeleton). Anything at 7px or below (bars, dots, hairline chips) is a micro-detail and stays as is.
- **Minimum text size is 11px.** Labels that were 9 or 10px (stat captions, trend labels, week-bar days, progress labels) are 11px now. The two exceptions are legal map attributions (7px Mapbox/OSM, 9px Leaflet), which stay small by convention.
- **No side-stripe cards.** Callouts that used a 3px lime left border (`.hl-card`, the plan notes, `.ob-callout`) now use a 1px `--hivis-dim` border all around. The `.rd-hl` quote line is not a card and keeps its stripe.
- **Glow is narrower than the Neon pass said.** The triple lime glow on the Today card, the glow on the user's chat bubbles and on the weekly trend bars were removed (Today card: 1px `--hivis-line` border, no shadow). Glow remains on lime-filled buttons, the weekly ring, the run countdown, the splash wordmark and the typing dots.
- **One lime signal on Inicio.** The Today card's start button stays `btn-outline` on purpose; the only lime action on Inicio is the raised Correr button.
- **Known, accepted detector findings.** The light-theme tints (`rgba(140,190,0,.4)`, `#EAF7B4`, `#9CCB00` and friends), the green/red semantic colors for done/missed marks, `Sf Pro Display` in the display stack and the avatar `<img>` without `src` (filled by JS) are intentional. The Zonda button floats over content at scroll top by design: it fades while scrolling (`.coach-fab-away`).

### Color consolidation (2026-12-04)
- Near-duplicate literals were merged into the existing tokens: `#E5736A` -> `#E2736A` (zone 5 fill), `#9CCB00` -> `#8DB600` (`--hivis-edge`, light ring), `#A6ACAF` -> `#8B9296` (`mist`, disabled text) and the light-theme lime tints (`rgba(170,215,0,.10)`, `rgba(190,235,0,.16)`, `rgba(140,190,0,.4)`, `rgba(94,143,0,.2)`, `rgba(104,144,0,.22)`) -> alphas of `#8DB600` / `#689000`.
- `hivis-edge`, `hivis-line`, `zone5-fill`, `hivis-pale` (`#EAF7B4`) and `ink-on-lime` (`#101200`) are now documented tokens. Everything else the detector still lists (brand colors of Google sign-in, the done/missed greens and reds, the amber/blue 16% chips, the 45% black scrim) is intentional.

### Information buttons (2026-12-05)
- Every metric or setting that needs explaining has a small circled-"i" button (`.info-btn`, 19px icon) next to its title, in a `.info-row`. One shared sheet (`#info-modal`) shows the text; the copy lives in the locales as `info_<topic>_t` / `info_<topic>_b` (paragraphs separated by a blank line). Dynamic templates use `infoBtnHtml('topic')`; static HTML uses `openInfo('topic')`. Zone chips open the existing zones sheet.
- The button always sits outside any `data-i18n` element (a language change would wipe it) and only takes fixed topic keys, never free text.

### Charts and run detail series (2026-12-05)
- **Charts share one grammar.** Axis labels sit in their own column (never over the line), time ticks run along the bottom, and an average line is dashed. Touching a chart opens a probe: a value bubble above the plot, a dot on the curve, and a haptic tick when the finger passes the maximum or the minimum. Heart-rate and pace charts show the zone bands behind the line. Big numbers count up once when a screen opens.
- **Tendencias** has a range selector (14 days, 8 weeks, 6 months). The chart stays compact when there are fewer than 5 run days in the last 14.
- **Ritmo bars and Segmentos rows are tappable.** Tapping one highlights that kilometre on the Ruta map (`rdPickSegment`). History cards carry a small pace strip. Shoe wear is a bar that turns warning, then over.
- **Plan day zone is a bar, not a dot** (restored in #264). Do not change it back.
- **Theme change fades.** Switching theme uses a View Transition, and the system bars are synced after the fade.
- **Zonda avatar in chat** is the same drawing as the Inicio button. Empty states use `emptyZondaHtml()` (shoes, Historial search).
- **Floor under the Zonda button.** Views keep 150px of bottom padding so the floating button never covers the last row. Old saved plans that still carry the long dash are cleaned only when shown (`stripLongDash`); the stored data is not touched.
- **Deliberately not built:** skeletons for Tendencias and Plan (the data is local, so a skeleton would only flash), and comparing a run with the previous race (declined by the owner).
