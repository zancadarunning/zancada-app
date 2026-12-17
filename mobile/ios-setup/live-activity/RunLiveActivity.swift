// Extensión de widget que dibuja la carrera en vivo: pantalla bloqueada / centro de notificaciones y Dynamic Island.
// Estilo Nike Run Club (igual que la notificación de Android): números lima sobre negro, distancia grande.
import ActivityKit
import SwiftUI
import WidgetKit

private let lime = Color(red: 0.839, green: 1.0, blue: 0.247)   // #D6FF3F, el lima de la app sobre fondo oscuro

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
            LockScreenRunView(state: context.state, title: context.attributes.title)
                .activityBackgroundTint(Color.black)
                .activitySystemActionForegroundColor(lime)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    StatView(value: context.state.dist, label: context.state.distUnit, big: true)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    StatView(value: context.state.pace, label: context.state.paceLabel, big: false)
                }
                DynamicIslandExpandedRegion(.center) {
                    ElapsedView(state: context.state)
                        .font(.system(size: 26, weight: .heavy, design: .rounded))
                        .foregroundColor(lime)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.attributes.title)
                        .font(.caption2)
                        .foregroundColor(.white.opacity(0.6))
                }
            } compactLeading: {
                Image(systemName: context.state.running ? "figure.run" : "pause.fill")
                    .foregroundColor(lime)
            } compactTrailing: {
                Text(context.state.dist)
                    .font(.system(size: 14, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundColor(lime)
            } minimal: {
                Image(systemName: context.state.running ? "figure.run" : "pause.fill")
                    .foregroundColor(lime)
            }
            .keylineTint(lime)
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

@available(iOS 16.2, *)
struct StatView: View {
    let value: String
    let label: String
    let big: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(value)
                .font(.system(size: big ? 34 : 22, weight: .heavy, design: .rounded))
                .monospacedDigit()
                .foregroundColor(lime)
                .minimumScaleFactor(0.6)
                .lineLimit(1)
            Text(label.uppercased())
                .font(.system(size: 10, weight: .semibold))
                .foregroundColor(.white.opacity(0.6))
                .lineLimit(1)
        }
    }
}

@available(iOS 16.2, *)
struct LockScreenRunView: View {
    let state: ZancadaRunAttributes.ContentState
    let title: String

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 6) {
                Image(systemName: state.running ? "figure.run" : "pause.fill")
                    .foregroundColor(lime)
                Text(title)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(.white.opacity(0.7))
                    .lineLimit(1)
            }
            HStack(alignment: .bottom, spacing: 18) {
                StatView(value: state.dist, label: state.distUnit, big: true)
                VStack(alignment: .leading, spacing: 0) {
                    ElapsedView(state: state)
                        .font(.system(size: 22, weight: .heavy, design: .rounded))
                        .foregroundColor(lime)
                    Text(state.timeLabel.uppercased())
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundColor(.white.opacity(0.6))
                }
                Spacer(minLength: 0)
                StatView(value: state.pace, label: state.paceLabel, big: false)
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
    }
}
