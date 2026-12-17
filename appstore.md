# Elprisprognos – App Store-sidan (sv, enda språket)

Läses av `node tools/asc-app.mjs` (kodblocken under varje fetstilad rubrik).

**Name** (högst 30; ändras bara när en ny version väntar)
```
Elprisprognos: Elpris idag
```

**Subtitle** (högst 30)
```
Billigast el imorgon – 10 dygn
```

**Promotional Text** (högst 170)
```
Se elpriset just nu, morgondagens timmar och en prognos tio dygn framåt – och när det är billigast att tvätta, diska eller ladda bilen.
```

**Description** (högst 4 000)
```
Elprisprognos visar elpriset just nu i alla fyra elområden och gissar priset timme för timme tio dygn framåt.

PROGNOSEN FÖRST
Överst ser du elpriset timme för timme sju dygn framåt, eller alla tio. Klara priser från Nord Pool visas med fyllda staplar och vår prognos med ljusare, så att du alltid ser vad som är bestämt och vad som är en gissning.

PRISET JUST NU
Vad elen kostar den här kvarten, om det är billigt, normalt eller dyrt jämfört med dygnets snitt, och när den billigaste timmen framöver kommer.

LÄGET – DET SOM DRIVER PRISET
Kärnkraften, vinden, temperaturen, vattnet i Norges magasin och elpriset i Tyskland, var och en med en färgad prick: rött, orange och gult höjer priset, grönt sänker det. Färgerna bygger på hur elpriset faktiskt har betett sig sedan 2022 när det sett ut så. Tryck för att se varför, till exempel vilka reaktorer som står still.

NOTISER
Få en notis när elpriset är som lägst eller som högst under dygnet, när en billig eller dyr dag är på väg, när morgondagens priser är klara och när det är bästa tiden att starta maskinen.

ALLA ELOMRÅDEN OCH MOMS
Växla mellan SE1, SE2, SE3 och SE4 och mellan pris med och utan moms med ett tryck. Prognosen finns för alla fyra områdena.

DAG FÖR DAG
Dygnets snittpris idag, imorgon och de kommande dygnen. Tryck på ett dygn för att se alla timmar.

BÄSTA TID ATT KÖRA
Välj hur länge tvättmaskinen, diskmaskinen, torktumlaren, bastun eller elbilsladdningen ska gå (1–8 timmar), så visar appen den billigaste starttiden (idag, imorgon eller om några dagar) och hur mycket du sparar mot att starta nu.

OM PROGNOSEN
Prognosen bygger på väderprognoser för vind och temperatur, kärnkraftens planerade stopp, vattenmagasinen i Norge och prisläget i grannländerna, och görs varje förmiddag före Nord Pools auktion.

ÖPPEN OM HUR BRA DEN ÄR
Varje prognos sparas och jämförs med det riktiga priset. Appen visar hur mycket dygnets snittpris i genomsnitt har missat, från ett till tio dygn i förväg, och hur modellen blir bättre ju längre vi tränar den.

WIDGET OCH LÅSSKÄRM
Widgeten på hemskärmen visar elpriset just nu, dygnets billigaste timme och priset timme för timme. Med Plus, ett engångsköp, får du elpriset på låsskärmen och Bästa tid med nedräkning på låsskärmen, i Dynamic Island och på Apple Watch.

PRISLARM OCH TOTALPRIS
Välj en gräns och få en notis när elpriset går under eller över den. Lägg till nätavgift, energiskatt och elavtalets påslag, så visar appen vad du faktiskt betalar per kWh och vad tvätten kostar.

HISTORIK OCH SPARANDE
Se förra veckans priser jämfört med vad prognosen sa dagen före, och 30 dygn bakåt. Appen räknar ihop vad du sparat i månaden genom att köra vid Bästa tid.

LÅS UPP HELA PROGNOSEN
Idag, imorgon och i övermorgon är alltid gratis. Prognosen längre fram, upp till tio dygn, låser du upp för alltid med ett engångsköp, utan abonnemang.

Priserna är spotpris utan nätavgift och energiskatt, om du inte slår på totalpris. Appen har inga konton, ingen reklam och sparar inga uppgifter om dig.
```

**Keywords** (högst 100, komman utan mellanslag, inga ord som redan står i namn eller undertitel)
```
spotpris,timpris,prognos,elpriset,strömpris,värmepump,elbil,tvättmaskin,ström,spara,se3,se4,se1,se2
```

**What's New** (Nyheter, högst 4 000, utan emojier)
```
Nytt i den här versionen:
- Widget på hemskärmen: elpriset just nu, dygnets billigaste timme och priset timme för timme framåt.
- Elprisprognos Plus, ett engångsköp: elpriset på låsskärmen, och Bästa tid med nedräkning på låsskärmen, i Dynamic Island och på Apple Watch.
- Siri: lägg till «När är elen billigast?» under Meny.
- Prislarm: få en notis när elpriset går under eller över en gräns du väljer.
- Totalpris: lägg till nätavgift, energiskatt och elavtalets påslag och se vad du faktiskt betalar.
- Historik: förra veckans priser jämfört med vad prognosen sa, och 30 dygn bakåt.
- Månadens sparande, som du kan dela som en bild.
- Nya händelser efter jul: Vinterns kallaste veckor i januari och Sportlovselen i februari.
Gillar du appen? Ett betyg i App Store hjälper fler att hitta prognosen.
```

**Support URL**
```
https://8bitcat.github.io/elprisprognos/app/support.html
```

**Marketing URL**
```
https://8bitcat.github.io/elprisprognos/
```

**Copyright**
```
2026 8bitcat Productions
```

**Notes** (till App Review, högst 4 000)
```
1. SCREEN RECORDING
Attached (App Review Information → Attachment): a physical iPhone on the latest iOS, starting with launching the app. No accounts and no user-generated content.

WHAT CHANGED IN 1.4:
- Home Screen widget (free) and Lock Screen widgets (Plus). The widget reads public prices from elprisetjustnu.se; the app shares only the zone, VAT/total-price setting and Plus status with the widget through a shared keychain group on the device.
- New in-app purchase "Elprisprognos Plus" (non-consumable, submitted with this version): unlocks the Lock Screen widgets and the Live Activity. Gear icon ("Meny") → "Widget, låsskärm och Siri" → "Köp Plus", or "📌 Följ på låsskärmen" under "Bästa tid att köra".
- Live Activity "Bästa tid": the cheapest start time with a countdown on the Lock Screen and in the Dynamic Island (also in the Apple Watch Smart Stack). Started only by the user, ends by itself when the time window is over.
- Siri: "Lägg till i Siri" in the menu adds the voice shortcut "När är elen billigast?", which opens the app at "Bästa tid att köra".
- Price alarms (notification when the price goes below/above a user-chosen limit), total price (grid fee, energy tax, supplier mark-up entered by the user), price history and monthly savings.

PUSH NOTIFICATIONS (since 1.3): from our own server elprisprognos.8bitcat.io (APNs), registered only when the user switches on a notification in the menu. The server stores only the push token, zone, VAT setting, alarm limits and when the app was last opened. Declared in App Privacy and the privacy policy. In-app events use the deep link elprisprognos://.
No ads, no ad SDK, no tracking. Anonymous usage statistics go to our own server stats.8bitcat.io (not linked, declared in App Privacy).

IN-APP PURCHASES (approved in 1.1): today, tomorrow and the day after are always free; the full 10-day forecast is a one-time purchase (4, 7 or 10 days, plus upgrades). Gear icon → "Lås upp prognosen", or the button under the chart. "Återställ köp" restores purchases.

2. PURPOSE AND AUDIENCE
Swedish households with a variable electricity price (Nord Pool spot, changes every 15 minutes; tomorrow's prices come around 13:00). The app shows the current price in SE1–SE4, today's and tomorrow's prices and our own forecast 10 days ahead, when it is cheapest to run appliances or charge a car, and how accurate the forecast has been. In Swedish.

3. HOW TO USE IT
No login or setup. Top bar: zone, incl./excl. VAT, current price, "Läget" (price drivers). "Elpriset 7 dygn framåt": actual prices and forecast. "Dag för dag": tap a day for hours. "Bästa tid att köra": cheapest start for 1–8 hours. "Vad kostar det?": cost per appliance. Gear icon: notifications, purchases, share, guide, privacy policy. Works offline with cached data.

4. EXTERNAL SERVICES
elprisetjustnu.se (public Nord Pool prices); GitHub Pages 8bitcat.github.io/elprisprognos (our forecast data, privacy and support pages; forecast computed by us from public weather, ENTSO-E, Nord Pool UMM and NVE data); GitHub Releases (content updates of the bundled HTML/JS/CSS, same features and purpose, 3.3.1(B)); Apple StoreKit; our own servers stats.8bitcat.io (statistics), elprisprognos.8bitcat.io (push) and appar.8bitcat.io (list of our apps from the public App Store). No third-party analytics, login or AI services.

5. REGIONAL DIFFERENCES
Only distributed in Sweden; covers all four Swedish bidding zones.

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
Not applicable. Informational only: no electricity sales, financial advice or trading. Spot prices are public Nord Pool data; forecast and graphics are our own.
```
