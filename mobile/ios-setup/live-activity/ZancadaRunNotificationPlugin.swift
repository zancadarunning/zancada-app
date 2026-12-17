// Aviso de carrera en vivo para iPhone (Live Activity): pantalla bloqueada, Dynamic Island / notch y centro de notificaciones.
// Mismo nombre y mismos métodos que el plugin de Android (ZancadaRunNotificationPlugin.kt), así app.js (pushRunNotification / clearRunNotification) no cambia.
// iOS 16.2 o más: en versiones anteriores no hace nada (la app sigue funcionando igual).
import ActivityKit
import Capacitor
import Foundation

@objc(ZancadaRunNotificationPlugin)
public class ZancadaRunNotificationPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ZancadaRunNotificationPlugin"
    public let jsName = "ZancadaRunNotification"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    // El botón de pausa de la carrera en vivo (TogglePauseIntent) avisa por NotificationCenter; acá se reenvía a JS como el evento "toggle" (igual que Android).
    public override func load() {
        NotificationCenter.default.addObserver(forName: .zancadaTogglePause, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("toggle", data: [:])
        }
    }

    @objc func update(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) {
            let title = call.getString("title") ?? "Zancada"
            let state = ZancadaRunAttributes.ContentState(
                dist: call.getString("dist") ?? "0.00",
                distUnit: call.getString("distLabel") ?? "KM",
                pace: call.getString("pace") ?? "-'--\"",
                paceLabel: call.getString("paceLabel") ?? "",
                timeLabel: call.getString("timeLabel") ?? "",
                elapsedSec: call.getInt("elapsedSec") ?? 0,
                running: call.getBool("running") ?? true,
                updatedAt: Date(),
                statusText: call.getString("status"),
                distanceText: call.getString("distanceName")
            )
            RunActivityController.shared.update(title: title, state: state)
        }
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) {
            RunActivityController.shared.clear()
        }
        call.resolve()
    }
}

@available(iOS 16.2, *)
final class RunActivityController {
    static let shared = RunActivityController()
    private var activity: Activity<ZancadaRunAttributes>?

    func update(title: String, state: ZancadaRunAttributes.ContentState) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        let content = ActivityContent(state: state, staleDate: nil)
        if let current = activity ?? Activity<ZancadaRunAttributes>.activities.first {
            activity = current
            Task { await current.update(content) }
        } else {
            // Solo se puede arrancar con la app en primer plano: el primer aviso sale al empezar la carrera, con la app abierta.
            do {
                activity = try Activity.request(attributes: ZancadaRunAttributes(title: title), content: content, pushType: nil)
            } catch {
                NSLog("Zancada: no se pudo iniciar la Live Activity: \(error.localizedDescription)")
            }
        }
    }

    func clear() {
        let current = Activity<ZancadaRunAttributes>.activities
        activity = nil
        Task {
            for a in current { await a.end(nil, dismissalPolicy: .immediate) }
        }
    }
}
