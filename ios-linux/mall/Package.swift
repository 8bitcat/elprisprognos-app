// swift-tools-version: 5.9
// Mall: Elprisprognos som SwiftPM-app för xtool (bygge utan Mac, i WSL). forbered.sh fyller i @APPNAMN@. Samma beroenden
// som ios/App/CapApp-SPM/Package.swift efter cap sync (utan AdMob sedan 1.2, 2026-12-13; push från 1.3); plugins/ fylls av forbered.sh.
import PackageDescription

let package = Package(
    name: "@APPNAMN@",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "@APPNAMN@", targets: ["@APPNAMN@"]),
        // widget-tillägget (1.4, s1 + s7): xtool bygger det som PlugIns/PrisWidget.appex (xtool.yml extensions)
        .library(name: "PrisWidget", targets: ["PrisWidget"]),
    ],
    dependencies: [
        .package(url: "https://github.com/ionic-team/capacitor-swift-pm.git", exact: "8.6.3"),
        .package(name: "CapacitorCommunityInAppReview", path: "plugins/in-app-review"),
        .package(name: "CapacitorLocalNotifications", path: "plugins/local-notifications"),
        .package(name: "CapacitorPushNotifications", path: "plugins/push-notifications"),
        .package(name: "CapgoCapacitorUpdater", path: "plugins/capacitor-updater"),
        .package(name: "CapgoNativePurchases", path: "plugins/native-purchases"),
    ],
    targets: [
        .target(
            name: "@APPNAMN@",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-swift-pm"),
                .product(name: "Cordova", package: "capacitor-swift-pm"),
                .product(name: "CapacitorCommunityInAppReview", package: "CapacitorCommunityInAppReview"),
                .product(name: "CapacitorLocalNotifications", package: "CapacitorLocalNotifications"),
                .product(name: "CapacitorPushNotifications", package: "CapacitorPushNotifications"),
                .product(name: "CapgoCapacitorUpdater", package: "CapgoCapacitorUpdater"),
                .product(name: "CapgoNativePurchases", package: "CapgoNativePurchases"),
            ]
        ),
        // Tilläggets ingång är Foundations _NSExtensionMain, så inget pekar på widgetkoden och länkaren tar inte med den
        // (ITMS-90896: __swift5_entry saknas). -u _main tvingar in objektet med @main och __swift5_entry. swiftCore
        // länkas uttryckligen (lld tar inte med Swift-körtiden av sig själv här).
        .target(name: "PrisWidget", path: "Sources/PrisWidget",
                linkerSettings: [.linkedLibrary("swiftCore"), .unsafeFlags(["-Xlinker", "-u", "-Xlinker", "_main"])]),
    ]
)
