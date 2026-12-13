#!/usr/bin/env python3
# Kollen före uppladdning: en kontroll per fel Apple faktiskt har skickat oss (D:\GamesProjects\APPLE-FEL.md).
#   python3 inskickskoll.py <App.app-mapp eller .ipa>
# FEL stoppar (slutkod 1). VARNING ska läsas av sessionen men stoppar inte.
# Nytt felmejl från Apple = ny kontroll här samma dag (Carl 2026-12-13).
import os, re, struct, sys, zipfile, tempfile, plistlib, subprocess

FEL, VARN, OK = [], [], []
arg = sys.argv[1] if len(sys.argv) > 1 else sys.exit('ange App.app eller .ipa')
if arg.endswith('.ipa'):
    tmp = tempfile.mkdtemp(); zipfile.ZipFile(arg).extractall(tmp)
    pl = os.path.join(tmp, 'Payload'); arg = os.path.join(pl, [d for d in os.listdir(pl) if d.endswith('.app')][0])
APP = arg.rstrip('/')
info = plistlib.load(open(os.path.join(APP, 'Info.plist'), 'rb'))

# ---------- Mach-O: alla körbara filer i appen
def macho_filer(rot):
    for d, _, fs in os.walk(rot):
        for f in fs:
            p = os.path.join(d, f)
            try:
                with open(p, 'rb') as h: m = h.read(4)
            except OSError: continue
            if m in (b'\xcf\xfa\xed\xfe', b'\xca\xfe\xba\xbe', b'\xbe\xba\xfe\xca'): yield p
def build_version(b, bas=0):
    ncmds = struct.unpack_from('<I', b, bas + 16)[0]; off = bas + 32; ut = []
    for _ in range(ncmds):
        cmd, size = struct.unpack_from('<II', b, off)
        if cmd == 0x32: ut.append(struct.unpack_from('<III', b, off + 8))
        off += size
    return ut
def delar(b):
    if b[:4] == b'\xcf\xfa\xed\xfe': return [0]
    n = struct.unpack_from('>I', b, 4)[0]
    return [struct.unpack_from('>IIIII', b, 8 + 20 * i)[2] for i in range(n)]
vt = lambda v: f"{v >> 16}.{(v >> 8) & 0xff}"
binarer = list(macho_filer(APP))
# ITMS-90725: SDK-versionen (lld skriver minos som sdk)
for p in binarer:
    b = open(p, 'rb').read()
    try:
        for bas in delar(b):
            for plat, minos, sdk in build_version(b, bas):
                # LC_BUILD_VERSION-plattform: 2 = iOS, 4 = watchOS (7/12 = simulatorer, hoppas över)
                if plat in (2, 4) and (sdk >> 16) < 26:
                    FEL.append(f'ITMS-90725: {os.path.relpath(p, APP)} har {"iOS" if plat == 2 else "watchOS"} SDK {vt(sdk)} (krävs ≥ 26). Kör macho-sdk.py <binär> 27.2 före signering.')
    except struct.error: pass
if not any('90725' in f for f in FEL): OK.append(f'SDK-version ok i {len(binarer)} binärer (ITMS-90725)')

# ---------- ITMS-90683: syftessträngar för API:er som binärerna refererar till
KRAV = [
    (rb'CLLocationManager', ['NSLocationWhenInUseUsageDescription']),
    (rb'requestAlwaysAuthorization', ['NSLocationAlwaysAndWhenInUseUsageDescription']),
    (rb'AVCaptureDevice', ['NSCameraUsageDescription']),
    (rb'requestRecordPermission|AVAudioRecorder|AVAudioApplication.*recordPermission', ['NSMicrophoneUsageDescription']),
    (rb'PHPhotoLibrary', ['NSPhotoLibraryUsageDescription']),
    (rb'PHPhotoLibrary.*addOnly|performChangesAndWait', ['NSPhotoLibraryAddUsageDescription']),
    (rb'CNContactStore', ['NSContactsUsageDescription']),
    (rb'HKHealthStore', ['NSHealthShareUsageDescription']),
    (rb'ATTrackingManager', ['NSUserTrackingUsageDescription']),
    (rb'CBCentralManager|CBPeripheralManager', ['NSBluetoothAlwaysUsageDescription']),
    (rb'EKEventStore', ['NSCalendarsUsageDescription']),
    (rb'CMMotionActivityManager|CMPedometer', ['NSMotionUsageDescription']),
    (rb'SFSpeechRecognizer', ['NSSpeechRecognitionUsageDescription']),
    (rb'LAContext', ['NSFaceIDUsageDescription']),
    (rb'MPMediaLibrary', ['NSAppleMusicUsageDescription']),
]
alla_plist = {}
for d, _, fs in os.walk(APP):
    if 'Info.plist' in fs and d.endswith(('.app', '.appex')):
        try: alla_plist[d] = plistlib.load(open(os.path.join(d, 'Info.plist'), 'rb'))
        except Exception: pass
for p in binarer:
    b = open(p, 'rb').read()
    # vilken bundle hör binären till? den närmaste .app/.appex uppåt (ramverk räknas till huvudappen)
    d = os.path.dirname(p)
    while d.startswith(APP) and not d.endswith('.appex') and d != APP and not (d.endswith('.app') and d in alla_plist): d = os.path.dirname(d)
    agare = d if d in alla_plist else APP
    pl = alla_plist.get(agare, info)
    for monster, nycklar in KRAV:
        if re.search(monster, b):
            for k in nycklar:
                if not str(pl.get(k, '')).strip():
                    FEL.append(f'ITMS-90683: {os.path.relpath(p, APP)} refererar till {monster.decode()} men {os.path.relpath(agare, os.path.dirname(APP))}/Info.plist saknar {k}. Lägg in en ärlig syftessträng, eller ta bort pluginet/ramverket som drar in API:t.')
if 'NSUserTrackingUsageDescription' in info:
    VARN.append('2.1 (Elprisprognos 3 dec): appen har NSUserTrackingUsageDescription/ATT. Vi spårar aldrig – ta bort ATT, annars letar granskaren efter frågan.')
if not any('90683' in f for f in FEL): OK.append('syftessträngar finns för alla känsliga API:er (ITMS-90683)')

# ---------- ikoner: CFBundleIconName + inga ikoner med alfakanal (ITMS-90713/90396)
def har_alfa(p):
    try:
        b = open(p, 'rb').read()
        if b[:8] != b'\x89PNG\r\n\x1a\n': return False
        if b[12:16] == b'CgBI': return False  # Apple-optimerad PNG, går inte att läsa så här
        ct = b[25]
        return ct in (4, 6) or b'tRNS' in b[:4096]
    except OSError: return False
for d, pl in alla_plist.items():
    namn = os.path.relpath(d, os.path.dirname(APP))
    ikonnamn = pl.get('CFBundleIconName') or pl.get('CFBundleIcons', {}).get('CFBundlePrimaryIcon', {}).get('CFBundleIconName')
    if d.endswith('.app') and os.path.exists(os.path.join(d, 'Assets.car')) and not ikonnamn:
        FEL.append(f'ITMS-90713: {namn}/Info.plist saknar CFBundleIconName')
    klocka = '/Watch/' in d.replace('\\', '/') or pl.get('WKApplication') or pl.get('WKWatchKitApp')
    for f in os.listdir(d):
        if re.match(r'(AppIcon|Icon).*\.png$', f) and har_alfa(os.path.join(d, f)):
            # klockappen: Apple avvisar (Nap Maximizer b6). iPhone-appen: inget avslag hittills, men källbilden ska vara utan alfa.
            (FEL if klocka else VARN).append(f'ITMS-90396: ikonen {namn}/{f} har alfakanal (ta bort genomskinligheten i källbilden AppIcon 1024)')
if not any(x in f for f in FEL + VARN for x in ('90713', '90396')): OK.append('ikoner: CFBundleIconName finns, ingen alfakanal (ITMS-90713/90396)')

# ---------- klockapp: Nap Maximizers klockkoll (ITMS-90391/90394/90719/90562)
watch = [os.path.join(APP, 'Watch', w) for w in (os.listdir(os.path.join(APP, 'Watch')) if os.path.isdir(os.path.join(APP, 'Watch')) else [])]
if watch:
    kk = '/mnt/d/NapMaximizer/ios-linux/klockkoll.py'
    if os.path.exists(kk):
        r = subprocess.run([sys.executable, kk, APP], capture_output=True, text=True)
        (OK if r.returncode == 0 else FEL).append('klockkoll.py: ' + (r.stdout.strip() or r.stderr.strip())[-600:])
    else: VARN.append('appen har en klockdel men klockkoll.py hittades inte (D:\\NapMaximizer\\ios-linux)')

# ---------- 2.3.10: andra plattformars varumärken i appens egna filer (Console Empire 12 dec)
MARKEN = re.compile(r'PlayStation|Xbox|Nintendo|Game ?Boy|GameCube|Sega |Dreamcast|Google Play|Fortnite|Victory Royale|VICTORY ROYALE|Minecraft|Roblox|Pok[eé]mon|Steam Deck|Switch OLED|Grinch|Disney|Marvel|Mario|Zelda|Sonic the')
LIB = re.compile(r'capacitor|native-bridge|cordova|node_modules|\.min\.js$|vendor|polyfill', re.I)
traffar = {}
for d, _, fs in os.walk(APP):
    for f in fs:
        if not f.endswith(('.js', '.html', '.json', '.strings', '.txt', '.css')): continue
        p = os.path.join(d, f)
        if LIB.search(p): continue
        try: t = open(p, encoding='utf-8', errors='ignore').read()
        except OSError: continue
        for m in MARKEN.finditer(t): traffar.setdefault(m.group(0), set()).add(os.path.relpath(p, APP))
if traffar:
    VARN.append('2.3.10: andras varumärken/plattformar i appens text – ta bort eller förklara: ' + '; '.join(f'«{k}» i {", ".join(sorted(v)[:3])}' for k, v in traffar.items()))
else: OK.append('inga andras varumärken i appens egna filer (2.3.10)')

# ---------- iPad-stöd kräver iPad 13"-skärmbilder (Strength Stretching 1.14, 409 SCREENSHOT_REQUIRED.IPAD_13_PROFILE)
if 2 in (info.get('UIDeviceFamily') or []):
    VARN.append('UIDeviceFamily innehåller 2 (iPad): App Store kräver iPad 13"-skärmbilder före inskick. Är appen bara för iPhone: '
                'UIDeviceFamily = [1] och accord utan --target-device ipad (se StrengthStretching/ios-linux/paketera.sh).')

# ---------- versionsnummer
v, nr = str(info.get('CFBundleShortVersionString', '')), str(info.get('CFBundleVersion', ''))
if not re.fullmatch(r'\d+(\.\d+){0,2}', v): FEL.append(f'CFBundleShortVersionString «{v}» är inte på formen 1.2.3')
if not re.fullmatch(r'\d+(\.\d+){0,2}', nr): FEL.append(f'CFBundleVersion «{nr}» är inte ett byggnummer')

for o in OK: print('ok      ', o)
for w in VARN: print('VARNING ', w)
for f in FEL: print('FEL     ', f)
print(f'inskickskoll: {len(FEL)} fel, {len(VARN)} varningar (se D:\\GamesProjects\\APPLE-FEL.md)')
sys.exit(1 if FEL else 0)
