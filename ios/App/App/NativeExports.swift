import Capacitor
import UIKit

@objc(NativeExportsPlugin)
final class NativeExportsPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "NativeExportsPlugin"
    let jsName = "NativeExports"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]
    private let directory = FileManager.default.temporaryDirectory.appendingPathComponent("AlMuslimExports", isDirectory: true)

    override func load() {
        // Remove a protected temporary export left by an interrupted share sheet.
        try? FileManager.default.removeItem(at: directory)
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let name = call.getString("filename"),
              name.range(of: #"\A(al-muslim-backup\.json|errors\.json|prayers-[0-9]{4}\.csv)\z"#, options: .regularExpression) != nil,
              let text = call.getString("text"), !text.isEmpty, text.utf8.count <= 8_000_000 else {
            call.reject("Invalid export")
            return
        }
        DispatchQueue.main.async { [self] in
            guard let controller = bridge?.viewController, controller.presentedViewController == nil else {
                call.reject("Share sheet unavailable")
                return
            }
            let folder = directory.appendingPathComponent(UUID().uuidString, isDirectory: true)
            let file = folder.appendingPathComponent(name)
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try Data(text.utf8).write(to: file, options: [.atomic, .completeFileProtection])
            } catch {
                try? FileManager.default.removeItem(at: folder)
                call.reject("Document write failed")
                return
            }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = controller.view
                popover.sourceRect = CGRect(x: controller.view.bounds.midX, y: controller.view.bounds.midY, width: 1, height: 1)
            }
            sheet.completionWithItemsHandler = { _, completed, _, error in
                try? FileManager.default.removeItem(at: folder)
                if error != nil { call.reject("Export failed") }
                else { call.resolve(["saved": completed]) }
            }
            controller.present(sheet, animated: true)
        }
    }
}
