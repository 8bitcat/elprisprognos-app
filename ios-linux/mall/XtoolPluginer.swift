import Capacitor
import InAppReviewPlugin
import LocalNotificationsPlugin
import PushNotificationsPlugin
import CapacitorUpdaterPlugin
import NativePurchasesPlugin

// xtool länkar med lld och -dead_strip, som tar bort pluginklasserna: Capacitor hittar dem bara via namn
// (capacitor.config.json → packageClassList), så inget i koden pekar på dem. Den här listan håller dem kvar;
// AppDelegate rör den vid start (forbered.sh lägger in raden).
enum XtoolPluginer {
    static let klasser: [AnyClass] = [
        InAppReviewPlugin.self,
        LocalNotificationsPlugin.self,
        PushNotificationsPlugin.self,
        CapacitorUpdaterPlugin.self,
        NativePurchasesPlugin.self,
        ElprisNativ.self,   // appens egen (ElprisNativ.swift, 1.4)
    ]
}
