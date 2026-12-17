#!/usr/bin/env bash
# Prov 17 dec: klarar xtool 1.24 en app med widget-tillägg (WidgetKit)? Bygger ett litet SwiftUI-program + widget.
set -e
rm -rf ~/xt/_prov && mkdir -p ~/xt/_prov/Sources/Prov ~/xt/_prov/Sources/ProvWidget && cd ~/xt/_prov
cat > Package.swift <<'EOF'
// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "Prov", platforms: [.iOS(.v17)],
  products: [.library(name: "Prov", targets: ["Prov"]), .library(name: "ProvWidget", targets: ["ProvWidget"])],
  targets: [.target(name: "Prov"), .target(name: "ProvWidget")])
EOF
cat > Sources/Prov/App.swift <<'EOF'
import SwiftUI
@main struct ProvApp: App { var body: some Scene { WindowGroup { Text("Hej") } } }
EOF
cat > Sources/ProvWidget/W.swift <<'EOF'
import WidgetKit
import SwiftUI
struct E: TimelineEntry { let date: Date }
struct P: TimelineProvider {
  func placeholder(in c: Context) -> E { E(date: .now) }
  func getSnapshot(in c: Context, completion: @escaping (E) -> Void) { completion(E(date: .now)) }
  func getTimeline(in c: Context, completion: @escaping (Timeline<E>) -> Void) { completion(Timeline(entries: [E(date: .now)], policy: .atEnd)) }
}
struct V: View { let e: E; var body: some View { Text(e.date, style: .time).containerBackground(.black, for: .widget) } }
@main struct ProvWidget: Widget { var body: some WidgetConfiguration { StaticConfiguration(kind: "prov", provider: P()) { V(e: $0) }.supportedFamilies([.systemSmall, .accessoryRectangular]) } }
EOF
cat > ProvWidget-Info.plist <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>NSExtension</key><dict><key>NSExtensionPointIdentifier</key><string>com.apple.widgetkit-extension</string></dict></dict></plist>
EOF
cat > xtool.yml <<'EOF'
version: 1
bundleID: io.eightbitcat.prov
product: Prov
extensions:
  - product: ProvWidget
    infoPath: ProvWidget-Info.plist
EOF
. ~/.local/share/swiftly/env.sh; export PATH=~/bin:$PATH
timeout 900 xtool dev build --configuration release 2>&1 | tail -25 || true
find xtool -maxdepth 4 2>/dev/null | head -30
