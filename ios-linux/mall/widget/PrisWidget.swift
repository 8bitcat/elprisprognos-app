// Elprisprognos widget-tillägg (1.4, apprapportens s1 + s7), byggs av xtool som PlugIns/PrisWidget.appex.
//   PrisWidget   hemskärmen (liten, mellan) gratis; låsskärmen (rund, rektangel, rad) med Plus
//   BastaLive    Live Activity «Bästa tid» på låsskärmen, i Dynamic Island och i Apple Watch Smart Stack
// Widgeten hämtar själv dagens och morgondagens priser (elprisetjustnu.se, samma källa som appen). Appen delar
// elområde, moms, totalpris och Plus i nyckelringen (delad grupp GYTVJ3CTBJ.io.eightbitcat.elprisprognos.delat).
import WidgetKit
import SwiftUI
import Security
#if canImport(ActivityKit)
import ActivityKit
#endif

// ---------- delat med appen ----------
struct Delat: Codable {
    var zon: String = "SE3"
    var moms: Bool = false
    var totalPa: Bool = false
    var nat: Double = 25, skatt: Double = 36, pas: Double = 5
    var plus: Bool = false

    static let grupp = "GYTVJ3CTBJ.io.eightbitcat.elprisprognos.delat"
    static func las() -> Delat {
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "elprisprognos.delat",
                                kSecAttrAccount as String: "inst", kSecAttrAccessGroup as String: grupp,
                                kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]
        var ut: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &ut) == errSecSuccess, let d = ut as? Data,
              let x = try? JSONDecoder().decode(Delat.self, from: d) else { return Delat() }
        return x
    }
    // spotpris i SEK/kWh utan moms → öre/kWh som appen visar det
    func ore(_ sek: Double) -> Int {
        let f = (moms || totalPa) ? 1.25 : 1.0
        let t = totalPa ? nat + skatt + pas : 0
        return Int(((sek * 100 + t) * f).rounded())
    }
    var sort: String { totalPa ? "totalt" : (moms ? "inkl. moms" : "exkl. moms") }
}

// ---------- priserna ----------
struct Timme: Hashable { let start: Date; let sek: Double }
struct Kvart: Decodable { let SEK_per_kWh: Double; let time_start: String }

enum Priser {
    static let tz = TimeZone(identifier: "Europe/Stockholm")!
    static func dag(_ d: Date) -> String {
        let f = DateFormatter(); f.timeZone = tz; f.dateFormat = "yyyy/MM-dd"; return f.string(from: d)
    }
    static func hamta(zon: String) async -> [Timme] {
        let nu = Date()
        var alla: [Timme] = []
        for d in [nu, nu.addingTimeInterval(86400)] {
            guard let url = URL(string: "https://www.elprisetjustnu.se/api/v1/prices/\(dag(d))_\(zon).json") else { continue }
            guard let (data, svar) = try? await URLSession.shared.data(from: url), (svar as? HTTPURLResponse)?.statusCode == 200,
                  let k = try? JSONDecoder().decode([Kvart].self, from: data) else { continue }
            let iso = ISO8601DateFormatter()
            var per: [Date: [Double]] = [:]
            for x in k {
                guard let t = iso.date(from: x.time_start) else { continue }
                let h = Calendar.current.dateInterval(of: .hour, for: t)!.start
                per[h, default: []].append(x.SEK_per_kWh)
            }
            alla += per.map { Timme(start: $0.key, sek: $0.value.reduce(0, +) / Double($0.value.count)) }
        }
        return alla.sorted { $0.start < $1.start }
    }
}

// ---------- tidslinjen ----------
struct Lage: TimelineEntry {
    let date: Date
    let inst: Delat
    let timmar: [Timme]          // från den här timmen och framåt
    let snitt: Double            // dygnets snitt (SEK)
    var nu: Timme? { timmar.first }
    var billigast: Timme? { timmar.prefix(24).min { $0.sek < $1.sek } }
    static let prov: Lage = {
        let h = Calendar.current.dateInterval(of: .hour, for: Date())!.start
        let v: [Double] = [1.12, 1.05, 0.92, 0.85, 0.88, 1.20, 1.65, 2.10, 2.30, 1.95, 1.60, 1.40]
        return Lage(date: Date(), inst: Delat(), timmar: v.enumerated().map { Timme(start: h.addingTimeInterval(Double($0.offset) * 3600), sek: $0.element) }, snitt: 1.4)
    }()
}

struct Leverantor: TimelineProvider {
    func placeholder(in context: Context) -> Lage { .prov }
    func getSnapshot(in context: Context, completion: @escaping (Lage) -> Void) {
        if context.isPreview { completion(.prov); return }
        Task { completion(await bygg().first ?? .prov) }
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Lage>) -> Void) {
        Task {
            let l = await bygg()
            // nya priser kommer runt 13.00; annars räcker tidslinjen några timmar
            let om = Date().addingTimeInterval(l.isEmpty ? 900 : 3 * 3600)
            completion(Timeline(entries: l.isEmpty ? [.prov] : l, policy: .after(om)))
        }
    }
    func bygg() async -> [Lage] {
        let inst = Delat.las()
        let t = await Priser.hamta(zon: inst.zon)
        guard !t.isEmpty else { return [] }
        let h0 = Calendar.current.dateInterval(of: .hour, for: Date())!.start
        let idag = t.filter { Calendar.current.isDate($0.start, inSameDayAs: Date()) }
        let snitt = idag.isEmpty ? 0 : idag.map(\.sek).reduce(0, +) / Double(idag.count)
        return (0..<8).compactMap { i in
            let h = h0.addingTimeInterval(Double(i) * 3600)
            let fram = t.filter { $0.start >= h }
            return fram.isEmpty ? nil : Lage(date: i == 0 ? Date() : h, inst: inst, timmar: fram, snitt: snitt)
        }
    }
}

// ---------- utseendet ----------
extension Color {
    static let bg = Color(red: 0.043, green: 0.071, blue: 0.125)
    static let svag = Color(red: 0.58, green: 0.63, blue: 0.74)
    static let gron = Color(red: 0.13, green: 0.77, blue: 0.37)
    static let gul = Color(red: 0.92, green: 0.70, blue: 0.03)
    static let rod = Color(red: 0.94, green: 0.27, blue: 0.27)
}
func farg(_ p: Double, _ snitt: Double) -> Color { p < snitt * 0.85 ? .gron : (p > snitt * 1.15 ? .rod : .gul) }
func hh(_ d: Date) -> String { let f = DateFormatter(); f.timeZone = Priser.tz; f.dateFormat = "HH"; return f.string(from: d) }
func ord(_ p: Double, _ snitt: Double) -> String { p < snitt * 0.85 ? "billigt" : (p > snitt * 1.15 ? "dyrt" : "normalt") }

extension View {
    @ViewBuilder func bakgrund(_ c: Color) -> some View {
        if #available(iOS 17.0, *) { containerBackground(c, for: .widget) } else { background(c) }
    }
}

struct Liten: View {
    let l: Lage
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text("⚡ Elpriset nu · \(l.inst.zon)").font(.caption2.weight(.semibold)).foregroundColor(.svag)
            if let n = l.nu {
                HStack(alignment: .firstTextBaseline, spacing: 3) {
                    Text("\(l.inst.ore(n.sek))").font(.system(size: 38, weight: .heavy, design: .rounded)).foregroundColor(.white).minimumScaleFactor(0.6)
                    Circle().fill(farg(n.sek, l.snitt)).frame(width: 9, height: 9)
                }
                Text("öre/kWh \(l.inst.sort)").font(.caption2).foregroundColor(.svag)
                Spacer(minLength: 2)
                if let b = l.billigast {
                    Text("Billigast kl \(hh(b.start))").font(.caption.weight(.semibold)).foregroundColor(.gron)
                    Text("\(l.inst.ore(b.sek)) öre").font(.caption2).foregroundColor(.svag)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct Staplar: View {
    let l: Lage
    var body: some View {
        let t = Array(l.timmar.prefix(24)), mx = max(t.map(\.sek).max() ?? 1, 0.01), b = l.billigast
        VStack(alignment: .leading, spacing: 4) {
            GeometryReader { g in
                HStack(alignment: .bottom, spacing: 2) {
                    ForEach(t, id: \.self) { x in
                        RoundedRectangle(cornerRadius: 1.5)
                            .fill(farg(x.sek, l.snitt).opacity(x == b ? 1 : 0.75))
                            .overlay(RoundedRectangle(cornerRadius: 1.5).stroke(Color.white, lineWidth: x == b ? 1 : 0))
                            .frame(height: max(3, g.size.height * CGFloat(max(x.sek, 0) / mx)))
                    }
                }
            }
            HStack { Text("Nu").font(.caption2).foregroundColor(.svag); Spacer(); Text("\(t.count) timmar").font(.caption2).foregroundColor(.svag) }
        }
    }
}

struct PrisVy: View {
    @Environment(\.widgetFamily) var familj
    let l: Lage
    var body: some View {
        switch familj {
        case .systemMedium:
            HStack(spacing: 12) { Liten(l: l).frame(width: 118); Staplar(l: l) }.bakgrund(.bg).widgetURL(URL(string: "elprisprognos://nu"))
        case .accessoryInline:
            if l.inst.plus, let n = l.nu { Text("⚡ \(l.inst.ore(n.sek)) öre · billigast kl \(hh(l.billigast?.start ?? n.start))") } else { Text("⚡ Elprisprognos Plus") }
        case .accessoryCircular:
            if l.inst.plus, let n = l.nu {
                VStack(spacing: 0) { Text("⚡").font(.caption2); Text("\(l.inst.ore(n.sek))").font(.system(size: 20, weight: .bold, design: .rounded)).minimumScaleFactor(0.5); Text("öre").font(.system(size: 9)) }
                    .bakgrund(.clear).widgetURL(URL(string: "elprisprognos://nu"))
            } else { VStack { Text("⚡"); Text("Plus").font(.caption2) }.bakgrund(.clear).widgetURL(URL(string: "elprisprognos://plus")) }
        case .accessoryRectangular:
            if l.inst.plus, let n = l.nu {
                VStack(alignment: .leading, spacing: 1) {
                    Text("⚡ \(l.inst.ore(n.sek)) öre nu · \(ord(n.sek, l.snitt))").font(.headline).minimumScaleFactor(0.7)
                    if let b = l.billigast { Text("Billigast kl \(hh(b.start)) · \(l.inst.ore(b.sek)) öre").font(.caption) }
                    Text(l.inst.zon + " · " + l.inst.sort).font(.caption2).foregroundColor(.secondary)
                }.bakgrund(.clear).widgetURL(URL(string: "elprisprognos://nu"))
            } else {
                VStack(alignment: .leading) { Text("⚡ Elpriset på låsskärmen").font(.headline).minimumScaleFactor(0.7); Text("Lås upp med Plus i appen").font(.caption) }
                    .bakgrund(.clear).widgetURL(URL(string: "elprisprognos://plus"))
            }
        default:
            Liten(l: l).bakgrund(.bg).widgetURL(URL(string: "elprisprognos://nu"))
        }
    }
}

struct PrisWidget: Widget {
    var familjer: [WidgetFamily] {
        if #available(iOS 16.0, *) { return [.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline] }
        return [.systemSmall, .systemMedium]
    }
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "elpris", provider: Leverantor()) { PrisVy(l: $0) }
            .configurationDisplayName("Elpriset nu")
            .description("Priset just nu och dygnets billigaste timme. Låsskärmen ingår i Plus.")
            .supportedFamilies(familjer)
    }
}

// ---------- Live Activity: Bästa tid (s7) ----------
#if canImport(ActivityKit)
@available(iOS 16.1, *)
struct BastaAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var start: Date
        var slut: Date
        var pris: Int        // öre/kWh som appen visar det
        var sort: String     // «exkl. moms» …
    }
    var titel: String        // «Tvätt, 3 timmar»
    var zon: String
}

@available(iOS 16.1, *)
struct Nedrakning: View {
    let s: BastaAttributes.ContentState
    var body: some View {
        if s.start > Date() { Text(timerInterval: Date()...s.start, countsDown: true).monospacedDigit() }
        else { Text("Nu!").bold() }
    }
}

@available(iOS 16.1, *)
struct BastaLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: BastaAttributes.self) { c in
            HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("⚡ Bästa tid · \(c.attributes.titel)").font(.subheadline.weight(.semibold)).foregroundColor(.white)
                    Text("kl \(hh(c.state.start))–\(hh(c.state.slut)) · \(c.state.pris) öre/kWh").font(.caption).foregroundColor(.svag)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 0) {
                    Text(c.state.start > Date() ? "start om" : "pågår").font(.caption2).foregroundColor(.svag)
                    Nedrakning(s: c.state).font(.title3.weight(.bold)).foregroundColor(.gron).multilineTextAlignment(.trailing)
                }
            }
            .padding(14).activityBackgroundTint(.bg).activitySystemActionForegroundColor(.white)
            .widgetURL(URL(string: "elprisprognos://basta"))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Text("⚡ Bästa tid").font(.caption.weight(.semibold)) }
                DynamicIslandExpandedRegion(.trailing) { Nedrakning(s: c.state).font(.caption.weight(.bold)).foregroundColor(.gron) }
                DynamicIslandExpandedRegion(.bottom) {
                    Text("\(c.attributes.titel): kl \(hh(c.state.start))–\(hh(c.state.slut)), \(c.state.pris) öre/kWh i \(c.attributes.zon)").font(.caption).foregroundColor(.svag)
                }
            } compactLeading: { Text("⚡") } compactTrailing: {
                Nedrakning(s: c.state).frame(maxWidth: 48).font(.caption2.weight(.bold)).foregroundColor(.gron)
            } minimal: { Text("⚡") }
            .widgetURL(URL(string: "elprisprognos://basta"))
        }
    }
}
#endif

@main
struct PrisPaket: WidgetBundle {
    var body: some Widget {
        PrisWidget()
        #if canImport(ActivityKit)
        if #available(iOS 16.1, *) { BastaLive() }
        #endif
    }
}
