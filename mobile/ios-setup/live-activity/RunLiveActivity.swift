// Extensión de widget que dibuja la carrera en vivo: pantalla bloqueada / centro de notificaciones y Dynamic Island.
// Diseño (2026-12-17): fondo negro, tres cifras iguales (distancia, tiempo, ritmo) en columnas parejas, punto lima de "grabando" (dos barras si está en pausa).
import ActivityKit
import SwiftUI
import WidgetKit

private let lime = Color(red: 0.839, green: 1.0, blue: 0.247)   // #D6FF3F, el lima de la app sobre fondo oscuro
private let mist = Color(red: 0.545, green: 0.573, blue: 0.588)   // #8B9296, etiquetas
private let pausedGray = Color(red: 0.718, green: 0.749, blue: 0.769)   // #B7BFC4, cifras en pausa

@main
struct RunLiveActivityBundle: WidgetBundle {
    var body: some Widget {
        RunLiveActivityWidget()
    }
}

@available(iOS 16.2, *)
struct RunLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: ZancadaRunAttributes.self) { context in
            LockScreenRunView(state: context.state)
                .activityBackgroundTint(Color.black)
                .activitySystemActionForegroundColor(lime)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 12) {
                        HeaderView(state: context.state)
                        StatsRow(state: context.state, size: 28)
                    }
                    .padding(.top, 4)
                }
            } compactLeading: {
                StatusMark(running: context.state.running)
            } compactTrailing: {
                Text(context.state.dist + " " + context.state.distUnit.lowercased())
                    .font(.system(size: 14, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .foregroundColor(context.state.running ? lime : pausedGray)
            } minimal: {
                StatusMark(running: context.state.running)
            }
            .keylineTint(lime)
        }
    }
}

// Punto lima con halo mientras se graba; dos barras si está en pausa.
@available(iOS 16.2, *)
struct StatusMark: View {
    let running: Bool

    var body: some View {
        if running {
            ZStack {
                Circle().fill(lime.opacity(0.22)).frame(width: 16, height: 16)
                Circle().fill(lime).frame(width: 9, height: 9)
            }
            .frame(width: 16, height: 16)
        } else {
            HStack(spacing: 3) {
                RoundedRectangle(cornerRadius: 1).fill(lime).frame(width: 3.5, height: 11)
                RoundedRectangle(cornerRadius: 1).fill(lime).frame(width: 3.5, height: 11)
            }
            .frame(width: 16, height: 16)
        }
    }
}

// Tiempo grabado: mientras corre lo cuenta el sistema (no hace falta actualizar cada segundo); en pausa queda fijo.
@available(iOS 16.2, *)
struct ElapsedView: View {
    let state: ZancadaRunAttributes.ContentState

    var body: some View {
        if state.running {
            let start = state.updatedAt.addingTimeInterval(-Double(state.elapsedSec))
            Text(timerInterval: start...start.addingTimeInterval(24 * 3600), countsDown: false)
                .monospacedDigit()
        } else {
            Text(Self.format(state.elapsedSec))
                .monospacedDigit()
        }
    }

    static func format(_ sec: Int) -> String {
        let s = max(0, sec)
        let h = s / 3600, m = (s % 3600) / 60, r = s % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, r) : String(format: "%d:%02d", m, r)
    }
}

private func statusText(running: Bool) -> String {
    let lang = Locale.current.language.languageCode?.identifier ?? "es"
    switch lang {
    case "en": return running ? "Recording" : "Paused"
    case "pt": return running ? "Gravando" : "Em pausa"
    case "fr": return running ? "Enregistrement" : "En pause"
    case "de": return running ? "Aufzeichnung" : "Pausiert"
    case "it": return running ? "Registrazione" : "In pausa"
    default: return running ? "Registrando" : "En pausa"
    }
}

// "ZANCADA" a la izquierda con el punto de estado; el estado en gris a la derecha
@available(iOS 16.2, *)
struct HeaderView: View {
    let state: ZancadaRunAttributes.ContentState

    var body: some View {
        HStack(spacing: 8) {
            StatusMark(running: state.running)
            Text("ZANCADA")
                .font(.system(size: 12, weight: .semibold))
                .tracking(1.6)
                .foregroundColor(mist)
            Spacer(minLength: 0)
            Text(statusText(running: state.running))
                .font(.system(size: 12, weight: .regular))
                .foregroundColor(mist)
        }
    }
}

@available(iOS 16.2, *)
struct StatCell<Content: View>: View {
    let label: String
    let content: Content

    init(label: String, @ViewBuilder content: () -> Content) {
        self.label = label
        self.content = content()
    }

    var body: some View {
        VStack(spacing: 6) {
            content
                .frame(maxWidth: .infinity)
                .multilineTextAlignment(.center)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text(label.uppercased())
                .font(.system(size: 10, weight: .semibold))
                .tracking(1.0)
                .foregroundColor(mist)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity)
    }
}

// Tres cifras del mismo tamaño en columnas parejas: distancia, tiempo y ritmo
@available(iOS 16.2, *)
struct StatsRow: View {
    let state: ZancadaRunAttributes.ContentState
    let size: CGFloat

    private var color: Color { state.running ? lime : pausedGray }
    private var pace: String {
        let p = state.pace.trimmingCharacters(in: .whitespaces)
        return (p.isEmpty || p.hasPrefix("-")) ? "--:--" : p
    }

    var body: some View {
        HStack(alignment: .top, spacing: 0) {
            StatCell(label: state.distUnit) {
                Text(state.dist)
                    .font(.system(size: size, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .foregroundColor(color)
            }
            StatCell(label: state.timeLabel) {
                ElapsedView(state: state)
                    .font(.system(size: size, weight: .semibold, design: .rounded))
                    .foregroundColor(color)
            }
            StatCell(label: state.paceLabel) {
                Text(pace)
                    .font(.system(size: size, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .foregroundColor(color)
            }
        }
    }
}

@available(iOS 16.2, *)
struct LockScreenRunView: View {
    let state: ZancadaRunAttributes.ContentState

    var body: some View {
        VStack(spacing: 14) {
            HeaderView(state: state)
            StatsRow(state: state, size: 32)
        }
        .padding(.horizontal, 18)
        .padding(.top, 14)
        .padding(.bottom, 16)
    }
}
