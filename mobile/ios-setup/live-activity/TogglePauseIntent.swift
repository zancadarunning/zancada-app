// Botón de pausa / reanudar de la carrera en vivo (iOS 17 o más). LiveActivityIntent: el sistema lo ejecuta dentro de la app (que sigue viva por el GPS),
// sin desbloquear el teléfono ni abrir la pantalla. Avisa al plugin ZancadaRunNotification, que manda el evento "toggle" a app.js (togglePause).
// Este archivo se compila en la app y en la extensión de la carrera en vivo.
import AppIntents
import Foundation

extension Notification.Name {
    static let zancadaTogglePause = Notification.Name("org.zancada.app.togglePause")
}

@available(iOS 17.0, *)
struct TogglePauseIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Pausar o reanudar la carrera"
    static var isDiscoverable: Bool = false

    func perform() async throws -> some IntentResult {
        await MainActor.run {
            NotificationCenter.default.post(name: .zancadaTogglePause, object: nil)
        }
        return .result()
    }
}
