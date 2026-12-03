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
Elprisprognos visar spotpriset i elområde 3 (Stockholm, Göteborg och Mellansverige) just nu och gissar priset timme för timme tio dygn framåt.

PRISET JUST NU
Mätaren visar vad elen kostar den här kvarten, och om det är billigt, normalt eller dyrt jämfört med dygnets snitt. Du ser också när den billigaste timmen framöver kommer.

IDAG OCH IMORGON
Alla dygnets kvartar i ett diagram, färgade efter pris. Morgondagens riktiga priser kommer från Nord Pool runt kl 13. Före dess visas vår prognos.

BÄSTA TID ATT KÖRA
Välj hur länge tvättmaskinen, diskmaskinen, torktumlaren, bastun eller elbilsladdningen ska gå (1–8 timmar), så visar appen den billigaste starttiden de kommande dygnen och hur mycket du sparar mot att starta nu.

TIO DYGN FRAMÅT
Dygnets snittpris för de kommande tio dygnen, med billigaste och dyraste timmen och ett osäkerhetsband. Prognosen bygger på väderprognoser för vind och temperatur, kärnkraftens planerade stopp, vattenmagasinen i Norge och prisläget i grannländerna, och görs varje förmiddag före Nord Pools auktion.

ÖPPEN OM HUR BRA DEN ÄR
Varje prognos sparas och jämförs med det riktiga priset. Appen visar hur mycket dygnets snittpris i genomsnitt har missat, från ett till tio dygn i förväg.

Priserna är spotpris utan nätavgift och energiskatt. I inställningarna kan du välja att se dem med moms. Appen har inga konton och sparar inga uppgifter om dig. Den visar en annons under mätaren.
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
- Top: the price gauge for the current quarter hour (cheap/normal/expensive) and the cheapest coming hour. The ad banner is directly below it.
- "Idag" / "Imorgon": chart of all quarter-hour prices. Before 13:00 tomorrow shows our forecast.
- "Bästa tid att köra": pick 1, 2, 3, 4 or 8 hours to get the cheapest start time.
- "Kommande 10 dygn": daily average, cheapest and most expensive hour, uncertainty band.
- "Hur säker är prognosen": average error 1–10 days ahead.
- Gear icon (top right): show prices incl. VAT, change ad consent ("Integritetsval för annonser"), privacy policy, version.
The app needs internet to fetch prices; the latest data is cached so it also opens offline.

4. EXTERNAL SERVICES
- elprisetjustnu.se: free public API with actual Nord Pool day-ahead prices for SE3.
- GitHub Pages (8bitcat.github.io/elprisprognos): hosts our forecast and accuracy data (JSON), the privacy policy and the support page. The forecast is computed by us once a day from public data (Open-Meteo/ECMWF weather forecasts, ENTSO-E, Nord Pool UMM, NVE reservoir levels).
- GitHub Releases: content updates of the app's bundled HTML/JS/CSS (same features and purpose, guideline 3.3.1(B)); the app never executes code outside its web view.
- Google AdMob and Google User Messaging Platform: banner ad and consent.
No authentication, payment or AI services are used.

5. REGIONAL DIFFERENCES
The app is only distributed in Sweden and only covers bidding zone SE3. It works the same everywhere. Google's consent form is shown because Sweden is in the EU/EEA.

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
Not applicable. The app is informational: it does not sell electricity, give financial advice or let users trade. Spot prices are public market data from Nord Pool, fetched from elprisetjustnu.se's free public API; the forecast and all graphics are our own work.
```
