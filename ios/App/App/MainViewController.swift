import UIKit
import Capacitor

/// Custom bridge view controller so local (in-app-target) Capacitor plugins
/// can be registered. Wired up via Base.lproj/Main.storyboard
/// (customClass="MainViewController", customModuleProvider="target").
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FoundationModelsAnalyzerPlugin())
        #if DEBUG
        if ProcessInfo.processInfo.environment["MEALLENS_SIM_SCAN"] == "1" {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
                self?.webView?.evaluateJavaScript(
                    "window.__meallensStartAutotest && window.__meallensStartAutotest()",
                    completionHandler: { _, err in
                        if let err {
                            NSLog("MEALLENS_AUTOTEST native eval error: \(err)")
                        } else {
                            NSLog("MEALLENS_AUTOTEST native eval ok")
                        }
                    }
                )
            }
        }
        #endif
    }
}
