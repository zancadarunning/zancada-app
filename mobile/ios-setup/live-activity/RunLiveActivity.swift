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
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 2) {
                        ElapsedView(state: context.state)
                            .font(.system(size: 32, weight: .semibold, design: .rounded))
                            .foregroundColor(context.state.running ? .white : pausedGray)
                        Text(context.state.timeLabel.uppercased())
                            .font(.system(size: 10, weight: .semibold))
                            .tracking(1.2)
                            .foregroundColor(mist)
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    PauseControl(running: context.state.running)
                }
                DynamicIslandExpandedRegion(.center) {
                    HStack(spacing: 6) {
                        StatusMark(running: context.state.running)
                        Text("ZANCADA")
                            .font(.system(size: 11, weight: .semibold))
                            .tracking(1.6)
                            .foregroundColor(mist)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    IslandStats(state: context.state)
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

private func statusText(_ state: ZancadaRunAttributes.ContentState) -> String {
    if let t = state.statusText, !t.isEmpty { return t }   // la app manda el texto en su idioma
    return state.running ? "Recording" : "Paused"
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
            Text(statusText(state))
                .font(.system(size: 12, weight: .regular))
                .foregroundColor(mist)
        }
    }
}

// Círculo lima: pausa mientras corre, reanudar si está en pausa. En iOS 17 o más funciona sin abrir la app; antes es solo indicador.
// Triángulo de "reanudar" dibujado a mano: el símbolo del sistema trae margen propio y queda corrido a un lado
struct PlayTriangle: Shape {
    func path(in rect: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: rect.minX, y: rect.minY))
        p.addLine(to: CGPoint(x: rect.maxX, y: rect.midY))
        p.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
        p.closeSubpath()
        return p
    }
}

// Círculo lima: pausa mientras corre, reanudar si está en pausa. Los dos íconos miden lo mismo (18 de alto) y quedan centrados en el círculo.
// En iOS 17 o más funciona sin abrir la app; antes es solo indicador.
@available(iOS 16.2, *)
struct PauseButton: View {
    let running: Bool

    var body: some View {
        ZStack {
            Circle().fill(lime)
            if running {
                HStack(spacing: 5) {
                    RoundedRectangle(cornerRadius: 2).fill(Color.black).frame(width: 5, height: 18)
                    RoundedRectangle(cornerRadius: 2).fill(Color.black).frame(width: 5, height: 18)
                }
            } else {
                PlayTriangle()
                    .fill(Color.black)
                    .frame(width: 16, height: 18)
                    .offset(x: 1.5)   // ajuste óptico: un triángulo centrado por su caja se ve corrido a la izquierda
            }
        }
        .frame(width: 44, height: 44)
    }
}

@available(iOS 16.2, *)
struct PauseControl: View {
    let running: Bool

    var body: some View {
        if #available(iOS 17.0, *) {
            Button(intent: TogglePauseIntent()) { PauseButton(running: running) }
                .buttonStyle(.plain)
        } else {
            PauseButton(running: running)
        }
    }
}

// Caja con una cifra, su unidad y qué significa
@available(iOS 16.2, *)
struct StatBox: View {
    let value: String
    let unit: String
    let label: String
    let size: CGFloat
    let color: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(value)
                    .font(.system(size: size, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .foregroundColor(color)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                Text(unit)
                    .font(.system(size: max(12, size * 0.45), weight: .medium))
                    .foregroundColor(mist)
                    .lineLimit(1)
            }
            Text(label.uppercased())
                .font(.system(size: 10, weight: .semibold))
                .tracking(1.0)
                .foregroundColor(mist)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(Color.white.opacity(0.08))
        .clipShape(RoundedRectangle(cornerRadius: 14))
    }
}

// ZANCADA arriba; debajo el tiempo con su etiqueta y el botón de pausa; abajo distancia y ritmo, cada uno con lo que significa.
// La pantalla bloqueada recorta todo lo que pase de 160 pt de alto: este bloque mide ~150.
// Distancia y ritmo para la parte baja de la Dynamic Island
@available(iOS 16.2, *)
struct IslandStats: View {
    let state: ZancadaRunAttributes.ContentState
    private var color: Color { state.running ? lime : pausedGray }
    private var pace: String {
        let p = state.pace.trimmingCharacters(in: .whitespaces)
        return (p.isEmpty || p.hasPrefix("-")) ? "--:--" : p
    }

    var body: some View {
        HStack(spacing: 10) {
            StatBox(value: state.dist, unit: state.distUnit.lowercased(), label: (state.distanceText ?? "Distance"), size: 24, color: color)
            StatBox(value: pace, unit: "/" + state.distUnit.lowercased(), label: state.paceLabel.components(separatedBy: " /").first ?? state.paceLabel, size: 24, color: color)
        }
    }
}

@available(iOS 16.2, *)
struct RunCardContent: View {
    let state: ZancadaRunAttributes.ContentState
    let timeSize: CGFloat
    let statSize: CGFloat

    private var color: Color { state.running ? lime : pausedGray }
    private var unit: String { state.distUnit.lowercased() }
    private var pace: String {
        let p = state.pace.trimmingCharacters(in: .whitespaces)
        return (p.isEmpty || p.hasPrefix("-")) ? "--:--" : p
    }
    private var paceWord: String {
        // "RITMO /KM" -> "RITMO"
        state.paceLabel.components(separatedBy: " /").first ?? state.paceLabel
    }
    private var distanceWord: String {
        if let d = state.distanceText, !d.isEmpty { return d }
        return "Distance"
    }

    var body: some View {
        VStack(spacing: 6) {
            HeaderView(state: state)
            HStack(alignment: .center) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    ElapsedView(state: state)
                        .font(.system(size: timeSize, weight: .semibold, design: .rounded))
                        .foregroundColor(state.running ? .white : pausedGray)
                    Text(state.timeLabel.uppercased())
                        .font(.system(size: 10, weight: .semibold))
                        .tracking(1.2)
                        .foregroundColor(mist)
                }
                Spacer(minLength: 8)
                PauseControl(running: state.running)
            }
            HStack(spacing: 10) {
                StatBox(value: state.dist, unit: unit, label: distanceWord, size: statSize, color: color)
                StatBox(value: pace, unit: "/" + unit, label: paceWord, size: statSize, color: color)
            }
        }
    }
}

@available(iOS 16.2, *)
struct LockScreenRunView: View {
    let state: ZancadaRunAttributes.ContentState

    var body: some View {
        RunCardContent(state: state, timeSize: 36, statSize: 28)
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 10)
    }
}
