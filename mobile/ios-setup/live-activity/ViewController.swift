// Controlador principal de Capacitor con los plugins propios de la app registrados (los de npm se registran solos; estos viven dentro del proyecto).
import Capacitor
import UIKit

class ViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ZancadaRunNotificationPlugin())
        bridge?.registerPluginInstance(ZancadaCadencePlugin())
    }
}
