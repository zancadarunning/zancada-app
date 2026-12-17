// Cadencia en vivo para iPhone (pasos por minuto) con el podómetro del sistema (CMPedometer): no pide ninguna cuenta de pago de Apple.
// Mismo nombre y métodos que el plugin de Android (ZancadaCadencePlugin.kt): isAvailable, start, stop y el evento "cadence" ({ spm }) cada 3 s.
import Capacitor
import CoreMotion
import Foundation

@objc(ZancadaCadencePlugin)
public class ZancadaCadencePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ZancadaCadencePlugin"
    public let jsName = "ZancadaCadence"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private let pedometer = CMPedometer()
    private var timer: Timer?
    private var lastSpm: Int?
    private var lastSampleAt: Date?

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": CMPedometer.isCadenceAvailable()])
    }

    @objc func start(_ call: CAPPluginCall) {
        guard CMPedometer.isCadenceAvailable() else { call.reject("sin podómetro"); return }
        DispatchQueue.main.async {
            if self.timer == nil {
                self.lastSpm = nil
                self.lastSampleAt = nil
                self.pedometer.startUpdates(from: Date()) { [weak self] data, _ in
                    guard let self = self, let cad = data?.currentCadence?.doubleValue else { return }
                    // currentCadence va en pasos por segundo
                    self.lastSpm = Int((cad * 60).rounded())
                    self.lastSampleAt = Date()
                }
                self.timer = Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { [weak self] _ in
                    guard let self = self else { return }
                    // sin datos en los últimos 5 s: null (igual que Android)
                    let fresh = self.lastSampleAt.map { Date().timeIntervalSince($0) <= 5 } ?? false
                    if fresh, let spm = self.lastSpm, spm > 0 {
                        self.notifyListeners("cadence", data: ["spm": spm])
                    } else {
                        self.notifyListeners("cadence", data: ["spm": NSNull()])
                    }
                }
            }
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.timer?.invalidate()
            self.timer = nil
            self.pedometer.stopUpdates()
            call.resolve()
        }
    }
}
