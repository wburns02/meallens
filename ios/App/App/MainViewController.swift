import UIKit
import Capacitor

/// Custom bridge view controller so local (in-app-target) Capacitor plugins
/// can be registered. Wired up via Base.lproj/Main.storyboard
/// (customClass="MainViewController", customModuleProvider="target").
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FoundationModelsAnalyzerPlugin())
    }
}
