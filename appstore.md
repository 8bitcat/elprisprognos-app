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

Priserna är spotpris utan nätavgift och energiskatt. Appen har inga konton, sparar inga uppgifter om dig och visar ingen reklam.
```

**Keywords** (högst 100, komman utan mellanslag, inga ord som redan står i namn eller undertitel)
```
spotpris,timpris,prognos,elpriset,strömpris,värmepump,elbil,tvättmaskin,ström,spara,se3,se4,se1,se2
```

**What's New** (Nyheter, högst 4 000, utan emojier)
```
Nytt i den här versionen:
- Fyra nya notiser som du slår på under kugghjulet: när en billig eller dyr dag är på väg, när morgondagens priser är klara och när det är bästa tiden att starta tvättmaskinen, diskmaskinen eller laddningen.
- Mindre förbättringar.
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
Attached (App Review Information → Attachment), the same recording as for 1.0: a physical iPhone on the latest iOS, starting with launching the app. The app has no accounts, no user-generated content and no paid content, so those flows do not exist.
WHAT CHANGED IN 1.1: Apple's standard rating prompt (SKStoreReviewController, via @capacitor-community/in-app-review) may appear after the user has opened the app on at least three different days and is looking at the forecast, at most once every 120 days. New optional local notifications (see Gear icon below). Still no tracking, ads or data collection.

2. PURPOSE AND AUDIENCE
Most Swedish households pay a variable electricity price that changes every 15 minutes (Nord Pool spot price), and tomorrow's prices are only published around 13:00. Elprisprognos shows the current price in all four Swedish bidding zones (SE1–SE4), all quarter-hour prices for today and tomorrow, and our own forecast hour by hour 10 days ahead. It tells the user when it is cheapest to run the washing machine, dishwasher or charge an electric car, and how much they save compared with starting now. Every forecast is stored and compared with the actual price, and the app shows how accurate the forecast has been. Audience: Swedish households and small businesses with a variable electricity contract. The app is in Swedish.

3. HOW TO USE IT
No login, setup or sample files are needed.
- Top bar: buttons for bidding zone (SE1–SE4) and price incl./excl. VAT, the current quarter-hour price with the cheapest coming hour, and the row "Läget": nuclear power, wind, temperature, Norwegian reservoirs and German price, each with a coloured dot. Tap it for a list explaining each factor.
- "Elpriset 7 dygn framåt": hourly bar chart 7 days ahead (or all 10). Solid bars = actual Nord Pool prices, lighter bars on a shaded background = our forecast. Tap a day to open it.
- "Dag för dag": daily average per day; tap a day for its hourly chart.
- "Bästa tid att köra": pick how long the appliance runs (1–8 hours) to get the cheapest start time ("Idag", "Imorgon", "Om 2 dagar" …).
- "Så träffsäker är prognosen": choose zone and horizon (tomorrow, 7 or 10 days) and % or öre to see the average hourly error, and how it has fallen from a simple rule to today's model.
- "Om vår prognos": how the forecast is made and its error per zone.
- Gear icon: optional local notifications (price at its lowest / highest of the day, cheap or expensive day coming, tomorrow's prices published, best time for the appliance chosen under "Bästa tid"; asks for notification permission only when one is switched on), privacy policy, version.
Forecasts cover all four zones (SE1, SE2 and SE4 are derived from the SE3 forecast). The app needs internet to fetch prices; the latest data is cached so it also opens offline.

4. EXTERNAL SERVICES
- elprisetjustnu.se: free public API with actual Nord Pool day-ahead prices for SE1–SE4.
- GitHub Pages (8bitcat.github.io/elprisprognos): hosts our forecast and accuracy data (JSON), the privacy policy and the support page. The forecast is computed by us once a day from public data (Open-Meteo/ECMWF weather forecasts, ENTSO-E, Nord Pool UMM, NVE reservoir levels).
- GitHub Releases: content updates of the app's bundled HTML/JS/CSS (same features and purpose, guideline 3.3.1(B)); the app never executes code outside its web view.
No advertising, analytics, authentication, payment or AI services are used.

5. REGIONAL DIFFERENCES
The app is only distributed in Sweden. It shows actual prices and forecasts for all four Swedish bidding zones (SE1–SE4). It works the same everywhere.

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
Not applicable. The app is informational: it does not sell electricity, give financial advice or let users trade. Spot prices are public market data from Nord Pool, fetched from elprisetjustnu.se's free public API; the forecast and all graphics are our own work.
```
