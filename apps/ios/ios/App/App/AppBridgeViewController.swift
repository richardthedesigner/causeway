import Capacitor

/// Registers the app's own plugins with Capacitor (FEAT-109). Plugins from npm register themselves.
class AppBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(GuidancePlugin())
    }
}
