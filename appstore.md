# Elprisprognos – App Store-sidan (sv, enda språket)

Läses av `node tools/asc-app.mjs` (kodblocken under varje fetstilad rubrik).

**Name** (högst 30)
```
Elprisprognos
```

**Subtitle** (högst 30)
```
Elpriset 10 dygn framåt i SE3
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
Få en notis när elpriset är som lägst – eller som högst – under dygnet.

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

Priserna är spotpris utan nätavgift och energiskatt. Appen har inga konton och sparar inga uppgifter om dig. Den visar en annons under priset just nu.
```

**Keywords** (högst 100, komman utan mellanslag)
```
elpris,spotpris,elräkning,nord pool,timpris,kvartspris,elbil,laddning,energi,el,ström,billig el,se3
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
Attached to this submission (App Review Information → Attachment). Recorded on a physical iPhone running the latest iOS, starting with launching the app. The app has no accounts, no user-generated content and no paid content, so those flows do not exist.

2. PURPOSE AND AUDIENCE
Since 2025 most Swedish households pay a variable electricity price that changes every 15 minutes (Nord Pool day-ahead spot price). Prices for tomorrow are only published around 13:00, so people cannot plan further ahead. Elprisprognos shows the current price in bidding zone SE3 (Stockholm, Gothenburg and central Sweden), all quarter-hour prices for today and tomorrow, and our own forecast hour by hour 10 days ahead. It tells the user when it is cheapest to run the washing machine, dishwasher or charge an electric car, and how much they save compared with starting now. Every forecast is stored and compared with the actual price, and the app shows how accurate the forecast has been. Audience: Swedish households and small businesses with a variable electricity contract. The app is in Swedish.

3. HOW TO USE IT
No login, setup or sample files are needed.
- On first launch Google's ad consent form and Apple's App Tracking Transparency prompt appear (either answer works).
- Top bar: buttons for bidding zone (SE1–SE4) and price incl./excl. VAT, the current quarter-hour price with the cheapest coming hour, and the row "Läget": nuclear power, wind, temperature, Norwegian reservoirs and German price, each with a coloured dot. Tap it for a list explaining each factor (validated against historical prices since 2022). The ad banner is directly below the top bar.
- "Elpriset 7 dygn framåt": hourly bar chart 7 days ahead (or all 10). Solid bars = actual Nord Pool prices, lighter bars on a shaded background = our forecast. Tap a day to open it.
- "Dag för dag": daily average per day; tap a day for its hourly chart.
- "Bästa tid att köra": pick how long the appliance runs (1–8 hours) to get the cheapest start time ("Idag", "Imorgon", "Om 2 dagar" …).
- "Så blir prognosen bättre": how the model's error has fallen as it is retrained.
- "Om vår prognos": how the forecast is made, actual vs forecast, and its average error 1–10 days ahead.
- Gear icon: optional local notifications when the price is at its lowest / highest of the day (asks for notification permission only when switched on), ad consent ("Integritetsval för annonser"), privacy policy, version.
Forecasts cover all four zones (SE1, SE2 and SE4 are derived from the SE3 forecast). The app needs internet to fetch prices; the latest data is cached so it also opens offline.

4. EXTERNAL SERVICES
- elprisetjustnu.se: free public API with actual Nord Pool day-ahead prices for SE3.
- GitHub Pages (8bitcat.github.io/elprisprognos): hosts our forecast and accuracy data (JSON), the privacy policy and the support page. The forecast is computed by us once a day from public data (Open-Meteo/ECMWF weather forecasts, ENTSO-E, Nord Pool UMM, NVE reservoir levels).
- GitHub Releases: content updates of the app's bundled HTML/JS/CSS (same features and purpose, guideline 3.3.1(B)); the app never executes code outside its web view.
- Google AdMob and Google User Messaging Platform: banner ad and consent.
No authentication, payment or AI services are used.

5. REGIONAL DIFFERENCES
The app is only distributed in Sweden. It shows actual prices and forecasts for all four Swedish bidding zones (SE1–SE4). It works the same everywhere. Google's consent form is shown because Sweden is in the EU/EEA.

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
Not applicable. The app is informational: it does not sell electricity, give financial advice or let users trade. Spot prices are public market data from Nord Pool, fetched from elprisetjustnu.se's free public API; the forecast and all graphics are our own work.
```
