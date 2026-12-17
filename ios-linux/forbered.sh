#!/usr/bin/env bash
# Lägger upp appen (variant konsol = Console Empire, telefon = Smartphone Empire) som SwiftPM-projekt för xtool i WSL
# (~/xt/<APPNAMN>, se variant.sh). Mallen är ios-linux/mall/ (@BUNDLE@, @APPNAMN@ … byts här).
# Före: på Windows i repot  cd app && npm ci && node tools/variant.mjs <variant> && node build.mjs && npx cap sync ios
# (bygg.sh gör allt i ordning).
#   bash ios-linux/forbered.sh <version> <byggnummer> [konsol|telefon]      (t.ex. 1.1 4; standard konsol)
set -euo pipefail
VERSION=${1:?version}
BUILD=${2:?byggnummer}
HAR=$(cd "$(dirname "$0")" && pwd)
. "$HAR/variant.sh" "${3:-elprisprognos}"
REPO=$(cd "$HAR/.." && pwd)
APP="$REPO"
UT="${UT:-$HOME/xt/$APPNAMN}"
IOS="$APP/ios/App/App"
MALL="$HAR/mall"
fyll() { sed -e "s/@VERSION@/$VERSION/g" -e "s/@BUILD@/$BUILD/g" -e "s/@BUNDLE@/$BUNDLE/g" -e "s/@APPNAMN@/$APPNAMN/g" \
             -e "s/@NAMN@/$NAMN/g" -e "s/@SCHEMA@/$SCHEMA/g" "$1" | tr -d '\r'; }

[ -f "$IOS/public/index.html" ] || { echo "saknar $IOS/public – kör npx cap sync ios först"; exit 1; }
grep -q "\"$BUNDLE\"" "$IOS/capacitor.config.json" || { echo "capacitor.config.json är inte varianten $VARIANT ($BUNDLE) – kör node tools/variant.mjs $VARIANT + npx cap sync ios"; exit 1; }

mkdir -p "$UT"
# behåll .build (SwiftPM-cachen), byt allt annat
find "$UT" -mindepth 1 -maxdepth 1 ! -name .build ! -name xtool -exec rm -rf {} +
for f in Package.swift xtool.yml Info.plist; do fyll "$MALL/$f" > "$UT/$f"; done
grep -q '@[A-Z]*@' "$UT/Package.swift" "$UT/xtool.yml" "$UT/Info.plist" && { echo "mallen har kvar @…@"; exit 1; }
# entitlements: app/ios/App/App/App.entitlements (aps-environment = production för servernotiserna, 1.3); mallens tomma som reserv
if [ -f "$IOS/App.entitlements" ]; then tr -d '\r' < "$IOS/App.entitlements" > "$UT/App.entitlements"; else tr -d '\r' < "$MALL/App.entitlements" > "$UT/App.entitlements"; fi

mkdir -p "$UT/Sources/$APPNAMN"
# @UIApplicationMain fungerar inte i ett bibliotek (xtool länkar appen som SwiftPM-bibliotek) → @main.
# Första raden i didFinishLaunching rör XtoolPluginer.klasser så att lld inte tar bort pluginerna.
tr -d '\r' < "$IOS/AppDelegate.swift" | sed -e 's/^@UIApplicationMain/@main/' \
  -e '/didFinishLaunchingWithOptions launchOptions/a\        _ = XtoolPluginer.klasser' > "$UT/Sources/$APPNAMN/AppDelegate.swift"
grep -q 'XtoolPluginer.klasser' "$UT/Sources/$APPNAMN/AppDelegate.swift" || { echo "hittade inte didFinishLaunching i AppDelegate.swift"; exit 1; }
cp "$MALL/XtoolPluginer.swift" "$MALL/ElprisNativ.swift" "$UT/Sources/$APPNAMN/"
# SceneDelegate: widgetens, Live Activityns och Siris öppningar går till ElprisNativ (1.4), även vid kallstart
tr -d '\r' < "$IOS/SceneDelegate.swift" | sed \
  -e '/window?.makeKeyAndVisible()/a\        connectionOptions.urlContexts.forEach { ElprisNativ.ta(url: $0.url) }; connectionOptions.userActivities.forEach { ElprisNativ.ta(aktivitet: $0) }' \
  -e '/func scene(_ scene: UIScene, openURLContexts/a\        URLContexts.forEach { ElprisNativ.ta(url: $0.url) }' \
  -e '/func scene(_ scene: UIScene, continue userActivity/a\        ElprisNativ.ta(aktivitet: userActivity)' > "$UT/Sources/$APPNAMN/SceneDelegate.swift"
[ "$(grep -c 'ElprisNativ.ta' "$UT/Sources/$APPNAMN/SceneDelegate.swift")" -ge 3 ] || { echo "SceneDelegate: hittade inte raderna för ElprisNativ"; exit 1; }

# widget-tillägget (1.4): källkoden, Info.plist och entitlements (signeras av paketera.sh)
mkdir -p "$UT/Sources/PrisWidget"
cp "$MALL/widget/PrisWidget.swift" "$UT/Sources/PrisWidget/"
fyll "$MALL/widget/Info.plist" > "$UT/PrisWidget-Info.plist"
tr -d '\r' < "$MALL/widget/Widget.entitlements" > "$UT/PrisWidget.entitlements"

mkdir -p "$UT/plugins"
for p in @capacitor-community/in-app-review @capacitor/local-notifications @capacitor/push-notifications @capgo/capacitor-updater @capgo/native-purchases; do
  n=${p#*/}
  rsync -a --exclude android --exclude node_modules "$APP/node_modules/$p/" "$UT/plugins/$n/"
  # npm-paketen saknar ibland testmappar som deras Package.swift pekar på (capgo-updater) – SwiftPM vägrar då
  grep -oE 'path: *"[^"]+"' "$UT/plugins/$n/Package.swift" | sed -E 's/path: *"([^"]+)"/\1/' | while read -r d; do
    if [ ! -e "$UT/plugins/$n/$d" ]; then mkdir -p "$UT/plugins/$n/$d"; echo "// tom (saknas i npm-paketet)" > "$UT/plugins/$n/$d/Tom.swift"; fi
  done
done

mkdir -p "$UT/res"
rsync -a "$IOS/public" "$IOS/capacitor.config.json" "$IOS/config.xml" "$UT/res/"
# appens egen plugin (ElprisNativ.swift) i Capacitors lista, så att bryggan hittar den
python3 - "$UT/res/capacitor.config.json" <<'PY'
import json, sys
p = sys.argv[1]; c = json.load(open(p, encoding='utf-8'))
l = c.setdefault('packageClassList', [])
if 'ElprisNativ' not in l: l.append('ElprisNativ')
json.dump(c, open(p, 'w', encoding='utf-8'), indent='\t', ensure_ascii=False)
print('packageClassList:', ', '.join(l))
PY
echo "klart: $UT ($NAMN, $BUNDLE, version $VERSION, bygge $BUILD)"
