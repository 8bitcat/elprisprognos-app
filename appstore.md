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

LÅS UPP HELA PROGNOSEN
Idag, imorgon och i övermorgon är alltid gratis, och de första 14 dagarna är hela prognosen gratis. Sedan låser du upp alla tio dygnen för alltid med ett engångsköp, utan abonnemang.

Priserna är spotpris utan nätavgift och energiskatt. Appen har inga konton, ingen reklam och sparar inga uppgifter om dig.
```

**Keywords** (högst 100, komman utan mellanslag, inga ord som redan står i namn eller undertitel)
```
spotpris,timpris,prognos,elpriset,strömpris,värmepump,elbil,tvättmaskin,ström,spara,se3,se4,se1,se2
```

**What's New** (Nyheter, högst 4 000, utan emojier)
```
Nytt i den här versionen:
- Tydligare hur du låser upp hela prognosen, tio dygn framåt: priserna syns direkt under diagrammet. Idag, imorgon och i övermorgon är som förut alltid gratis.
- Appen har ingen reklam och samlar inga uppgifter som kan kopplas till dig.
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
Attached (App Review Information → Attachment), the same recording as for 1.0: a physical iPhone on the latest iOS, starting with launching the app. No accounts and no user-generated content.
WHAT CHANGED IN 1.2: the planned rewarded ad has been removed. The app contains no ads, no ad SDK and no App Tracking Transparency prompt. It sends anonymous usage statistics (random install ID, days used, named steps) to our own server stats.8bitcat.io, not linked to the user and never used for tracking (declared in App Privacy). The one-time purchases approved in 1.1 are now shown more clearly: a button and a price card directly under the chart.
IN-APP PURCHASES (approved in 1.1): today, tomorrow and the day after are always free; the full 10-day forecast is unlocked with a one-time purchase (4, 7 or 10 days, plus upgrades). To reach them: Gear icon → "Lås upp prognosen", or the button under the chart. In a sandbox/TestFlight install the lock is switched on immediately (without the 14 free days) so that the purchases can be tested; "Återställ köp" restores earlier purchases.

2. PURPOSE AND AUDIENCE
Most Swedish households pay a variable electricity price that changes every 15 minutes (Nord Pool spot price), and tomorrow's prices are only published around 13:00. Elprisprognos shows the current price in all four Swedish bidding zones (SE1–SE4), all quarter-hour prices for today and tomorrow, and our own forecast hour by hour 10 days ahead. It tells the user when it is cheapest to run the washing machine, dishwasher or charge an electric car, and how much they save compared with starting now. Every forecast is stored and compared with the actual price, and the app shows how accurate the forecast has been. Audience: Swedish households and small businesses with a variable electricity contract. The app is in Swedish.

3. HOW TO USE IT
No login, setup or sample files are needed.
- Top bar: zone (SE1–SE4), incl./excl. VAT, the current price, and "Läget" (factors driving the price; tap for details).
- "Elpriset 7 dygn framåt": solid bars = actual Nord Pool prices, lighter bars = our forecast.
- "Dag för dag": daily average per day; tap a day for its hourly chart.
- "Bästa tid att köra": pick how long the appliance runs (1–8 hours) to get the cheapest start time ("Idag", "Imorgon", "Om 2 dagar" …).
- "Så träffsäker är prognosen": the average error per zone and horizon.
- "Om vår prognos": how the forecast is made and its error per zone.
- Gear icon: optional local notifications (permission is asked only when one is switched on), "Lås upp prognosen", privacy policy.
Forecasts cover all four zones (SE1, SE2 and SE4 are derived from the SE3 forecast). The app needs internet to fetch prices; the latest data is cached so it also opens offline.

4. EXTERNAL SERVICES
- elprisetjustnu.se: free public API with actual Nord Pool day-ahead prices for SE1–SE4.
- GitHub Pages (8bitcat.github.io/elprisprognos): hosts our forecast and accuracy data (JSON), the privacy policy and the support page. The forecast is computed by us once a day from public data (Open-Meteo/ECMWF weather forecasts, ENTSO-E, Nord Pool UMM, NVE reservoir levels).
- GitHub Releases: content updates of the app's bundled HTML/JS/CSS (same features and purpose, guideline 3.3.1(B)); the app never executes code outside its web view.
- Apple StoreKit: the one-time purchases. No ads.
- stats.8bitcat.io: our own anonymous usage statistics (see above). No third-party analytics, authentication or AI services are used.

5. REGIONAL DIFFERENCES
The app is only distributed in Sweden. It shows actual prices and forecasts for all four Swedish bidding zones (SE1–SE4). It works the same everywhere.

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
Not applicable. The app is informational: it does not sell electricity, give financial advice or let users trade. Spot prices are public Nord Pool data; the forecast and graphics are our own work.
```
