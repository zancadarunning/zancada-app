// Datos de la Live Activity de la carrera (pantalla bloqueada, Dynamic Island / notch y centro de notificaciones).
// Este archivo lo compilan DOS targets: la app (que arranca y actualiza la actividad) y la extensión RunLiveActivity (que la dibuja).
import ActivityKit
import Foundation

@available(iOS 16.1, *)
struct ZancadaRunAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var dist: String        // "5.20"
        var distUnit: String    // "KM" / "MI"
        var pace: String        // "5'30\""
        var paceLabel: String   // "Ritmo /km"
        var timeLabel: String   // "Tiempo"
        var elapsedSec: Int     // segundos grabados hasta `updatedAt`
        var running: Bool       // false = en pausa
        var updatedAt: Date
        var statusText: String? // "Registrando" / "En pausa" (ya traducido por la app)
        var distanceText: String? // "Distancia" (ya traducido por la app)
    }

    var title: String           // "Zancada · Registrando tu carrera"
}
