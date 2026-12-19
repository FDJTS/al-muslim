import UIKit
import Capacitor
import AVFAudio
import UserNotifications

final class MuslimViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PrayerNotificationsPlugin())
        bridge?.registerPluginInstance(NativeExportsPlugin())
        // Do not activate a session or interrupt other audio at launch.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
    }
}

/// Uses the same absolute instants and localized text as the Android bridge.
/// The OS determines presentation. This plugin never loads audio from a URL.
@objc(PrayerNotificationsPlugin)
final class PrayerNotificationsPlugin: CAPPlugin, CAPBridgedPlugin, NotificationHandlerProtocol {
    let identifier = "PrayerNotificationsPlugin"
    let jsName = "PrayerNotifications"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "schedule", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "test", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
    ]
    private let center = UNUserNotificationCenter.current()
    private let prefix = "prayer."
    private var mutation: Task<Void, Never>?
    private var updated: Date?

    override func load() {
        bridge?.notificationRouter.localNotificationHandler = self
    }

    func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
        [.banner, .list, .sound]
    }

    func didReceive(response: UNNotificationResponse) {
        // Tapping the system notification opens the app.
    }

    @objc func status(_ call: CAPPluginCall) {
        Task { @MainActor in
            let settings = await center.notificationSettings()
            let permission: String
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral: permission = "granted"
            case .notDetermined: permission = "prompt"
            default: permission = "denied"
            }
            let pending = await center.pendingNotificationRequests()
            let dates = pending.filter { $0.identifier.hasPrefix(prefix) }.compactMap {
                ($0.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate()
            }
            let delivered = await center.deliveredNotifications()
            var result: [String: Any] = [
                "permission": permission, "enabled": permission == "granted", "pending": dates.count
            ]
            if let next = dates.min() { result["next"] = next.timeIntervalSince1970 * 1000 }
            if let last = delivered.filter({ $0.request.identifier.hasPrefix(prefix) || $0.request.identifier == "test" })
                .map({ $0.date }).max() {
                result["lastShown"] = last.timeIntervalSince1970 * 1000
            }
            if let date = updated { result["lastScheduled"] = date.timeIntervalSince1970 * 1000 }
            call.resolve(result)
        }
    }

    @objc func requestPermission(_ call: CAPPluginCall) {
        Task {
            do {
                _ = try await center.requestAuthorization(options: [.alert, .sound])
                status(call)
            } catch {
                call.reject("Could not request notification permission")
            }
        }
    }

    private func content(_ title: String, _ body: String) -> UNMutableNotificationContent {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        return content
    }

    @objc func test(_ call: CAPPluginCall) {
        let message = content(call.getString("title") ?? "", call.getString("body") ?? "")
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)
        let request = UNNotificationRequest(identifier: "test", content: message, trigger: trigger)
        center.add(request) { error in
            if error != nil { call.reject("Could not schedule test alert") }
            else { call.resolve() }
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        replace([], call: call)
    }

    @objc func schedule(_ call: CAPPluginCall) {
        guard let items = call.getArray("items", [String: Any].self), items.count <= 60 else {
            call.reject("Invalid notification schedule")
            return
        }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0)!
        var requests = [UNNotificationRequest]()
        for item in items {
            guard let id = item["id"] as? Int, id > 0,
                  let at = item["at"] as? Double, at.isFinite,
                  let title = item["title"] as? String, let body = item["body"] as? String else {
                call.reject("Invalid notification")
                return
            }
            let date = Date(timeIntervalSince1970: at / 1000)
            guard date > Date() else { continue }
            let components = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second, .timeZone], from: date)
            let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
            requests.append(UNNotificationRequest(identifier: prefix + String(id), content: content(title, body), trigger: trigger))
        }
        replace(requests, call: call)
    }

    // Serialize edits so a slower previous sync cannot overwrite a cancellation.
    private func replace(_ requests: [UNNotificationRequest], call: CAPPluginCall) {
        DispatchQueue.main.async { [self] in
            let previous = mutation
            mutation = Task { @MainActor in
                await previous?.value
                let old = await center.pendingNotificationRequests()
                let ids = Set(requests.map { $0.identifier })
                let obsolete = old.map { $0.identifier }.filter { $0.hasPrefix(prefix) && !ids.contains($0) }
                center.removePendingNotificationRequests(withIdentifiers: obsolete)
                do {
                    for request in requests { try await center.add(request) }
                    let actual = await center.pendingNotificationRequests()
                    let count = actual.filter { ids.contains($0.identifier) }.count
                    updated = requests.isEmpty ? nil : Date()
                    call.resolve(["scheduled": count])
                } catch {
                    call.reject("Could not schedule all local alerts")
                }
            }
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openSettingsURLString) else {
                call.reject("Settings unavailable")
                return
            }
            UIApplication.shared.open(url) { opened in
                if opened { call.resolve() } else { call.reject("Settings unavailable") }
            }
        }
    }
}
