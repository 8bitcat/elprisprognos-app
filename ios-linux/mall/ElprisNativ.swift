// Appens egen Capacitor-plugin (1.4): bron mellan webbappen och widgeten, Live Activity och Siri.
//   dela({json})                         elområde, moms, totalpris och Plus till widgeten (delad nyckelring) + ritar om widgetarna
//   liveKan() → {kan}                    Live Activities finns och är påslagna
//   liveStarta({titel, zon, start, slut, pris, sort})   «Bästa tid» på låsskärmen/Dynamic Island (start/slut i ms)
//   liveStoppa()
//   siri({typ})                          «Lägg till i Siri» för «När är elen billigast?» (NSUserActivity, ingen Xcode-metadata behövs)
//   mal() → {mal}                        vart appen ska (widget, Live Activity eller Siri öppnade den); händelsen «mal» när den redan är igång
// Registreras via capacitor.config.json (packageClassList, forbered.sh) och hålls kvar via XtoolPluginer.
import Foundation
import UIKit
import Capacitor
import Security
import WidgetKit
import Intents
import IntentsUI
#if canImport(ActivityKit)
import ActivityKit
#endif

#if canImport(ActivityKit)
// samma typ som i widget-tillägget (ActivityKit känner igen den på namnet)
@available(iOS 16.1, *)
struct BastaAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var start: Date
        var slut: Date
        var pris: Int
        var sort: String
    }
    var titel: String
    var zon: String
}
#endif

@objc(ElprisNativ)
public class ElprisNativ: CAPPlugin, CAPBridgedPlugin, INUIAddVoiceShortcutViewControllerDelegate {
    public let identifier = "ElprisNativ"
    public let jsName = "ElprisNativ"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "dela", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveKan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveStarta", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "liveStoppa", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "siri", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "mal", returnType: CAPPluginReturnPromise),
    ]

    static let grupp = "GYTVJ3CTBJ.io.eightbitcat.elprisprognos.delat"
    static let aktivitet = "io.eightbitcat.elprisprognos.billigast"
    static var vantar: String?
    static weak var aktiv: ElprisNativ?

    // ---------- vart appen ska (SceneDelegate anropar, forbered.sh lägger in raderna) ----------
    static func ta(url: URL) {
        guard url.scheme == "elprisprognos" else { return }
        satt(url.host ?? "nu")
    }
    static func ta(aktivitet a: NSUserActivity) {
        if a.activityType == aktivitet { satt("basta") }
    }
    static func satt(_ m: String) {
        vantar = m
        DispatchQueue.main.async { if let p = aktiv { p.notifyListeners("mal", data: ["mal": m]); vantar = nil } }
    }

    public override func load() { ElprisNativ.aktiv = self }

    @objc func mal(_ call: CAPPluginCall) {
        call.resolve(["mal": ElprisNativ.vantar ?? NSNull()]); ElprisNativ.vantar = nil
    }

    // ---------- widgeten ----------
    @objc func dela(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let data = json.data(using: .utf8) else { call.reject("json saknas"); return }
        let bas: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "elprisprognos.delat",
                                  kSecAttrAccount as String: "inst", kSecAttrAccessGroup as String: ElprisNativ.grupp]
        var ny = bas; ny[kSecValueData as String] = data
        ny[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock   // låsskärmen läser medan telefonen är låst
        var s = SecItemAdd(ny as CFDictionary, nil)
        if s == errSecDuplicateItem {
            s = SecItemUpdate(bas as CFDictionary, [kSecValueData as String: data, kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock] as CFDictionary)
        }
        if #available(iOS 14.0, *) { WidgetCenter.shared.reloadAllTimelines() }
        call.resolve(["ok": s == errSecSuccess, "status": Int(s)])
    }

    // ---------- Live Activity ----------
    @objc func liveKan(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) { call.resolve(["kan": ActivityAuthorizationInfo().areActivitiesEnabled]); return }
        #endif
        call.resolve(["kan": false])
    }

    @objc func liveStarta(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            guard ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(["ok": false, "orsak": "av"]); return }
            let start = Date(timeIntervalSince1970: (call.getDouble("start") ?? 0) / 1000)
            let slut = Date(timeIntervalSince1970: (call.getDouble("slut") ?? 0) / 1000)
            guard slut > Date() else { call.resolve(["ok": false, "orsak": "slut"]); return }
            let attr = BastaAttributes(titel: call.getString("titel") ?? "Bästa tid", zon: call.getString("zon") ?? "")
            let st = BastaAttributes.ContentState(start: start, slut: slut, pris: call.getInt("pris") ?? 0, sort: call.getString("sort") ?? "")
            Task {
                for a in Activity<BastaAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) }
                do {
                    _ = try Activity.request(attributes: attr, content: .init(state: st, staleDate: slut), pushType: nil)
                    // försvinner av sig själv när tiden är slut
                    call.resolve(["ok": true])
                } catch { call.resolve(["ok": false, "orsak": error.localizedDescription]) }
            }
            return
        }
        #endif
        call.resolve(["ok": false, "orsak": "ios"])
    }

    @objc func liveStoppa(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        if #available(iOS 16.2, *) {
            Task { for a in Activity<BastaAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) }; call.resolve() }
            return
        }
        #endif
        call.resolve()
    }

    // ---------- Siri (s5) ----------
    @objc func siri(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let a = NSUserActivity(activityType: ElprisNativ.aktivitet)
            a.title = "När är elen billigast?"
            a.isEligibleForSearch = true
            a.isEligibleForPrediction = true
            a.suggestedInvocationPhrase = "När är elen billigast"
            a.persistentIdentifier = ElprisNativ.aktivitet
            a.becomeCurrent()
            let vc = INUIAddVoiceShortcutViewController(shortcut: INShortcut(userActivity: a))
            vc.delegate = self
            guard let top = self.bridge?.viewController else { call.resolve(["ok": false]); return }
            top.present(vc, animated: true)
            call.resolve(["ok": true])
        }
    }
    public func addVoiceShortcutViewController(_ controller: INUIAddVoiceShortcutViewController, didFinishWith voiceShortcut: INVoiceShortcut?, error: Error?) {
        controller.dismiss(animated: true)
        notifyListeners("siri", data: ["klar": voiceShortcut != nil])
    }
    public func addVoiceShortcutViewControllerDidCancel(_ controller: INUIAddVoiceShortcutViewController) {
        controller.dismiss(animated: true)
    }
}
