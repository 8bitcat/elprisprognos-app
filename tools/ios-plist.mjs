// Lägger in det appen behöver i ios/App/App/Info.plist efter `npx cap sync ios`. Kan köras hur många gånger som
// helst (byter värdet om nyckeln redan finns). Värdena kommer ur package.json "elpris".
//   (ingen reklam: AdMobs nycklar GADApplicationIdentifier, NSUserTrackingUsageDescription och SKAdNetworkItems tas bort)
//   ITSAppUsesNonExemptEncryption  false = ingen exportfråga i TestFlight (appen använder bara Apples HTTPS)
//   CFBundleDevelopmentRegion/CFBundleLocalizations  sv – appen är på svenska
//   Stående läge: bannern under mätaren räknas ut för stående skärm
//   node tools/ios-plist.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLIST = path.join(APP, 'ios', 'App', 'App', 'Info.plist');
const CFG = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8')).elpris;
if (!fs.existsSync(PLIST)) throw new Error('ios/App/App/Info.plist saknas – kör npx cap add ios --packagemanager SPM först');
let t = fs.readFileSync(PLIST, 'utf8').replace(/\r\n/g, '\n');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const satt = (nyckel, varde) => {
  const re = new RegExp(`\\n\\t<key>${nyckel}</key>\\n\\t(<string>[^<]*</string>|<true/>|<false/>|<array>[\\s\\S]*?\\n\\t</array>)`);
  const rad = `\n\t<key>${nyckel}</key>\n\t${varde}`;
  t = re.test(t) ? t.replace(re, rad) : t.replace(/\n<\/dict>\n<\/plist>/, `${rad}\n</dict>\n</plist>`);
};
const lista = (...v) => `<array>\n${v.map((x) => `\t\t<string>${x}</string>`).join('\n')}\n\t</array>`;
satt('CFBundleDisplayName', '<string>Elprisprognos</string>');
// ingen reklam sedan 2026-12-03 (Apple avvisade spårningsfrågan): AdMobs nycklar tas bort om de finns kvar
const bort = (nyckel) => { t = t.replace(new RegExp(`\\n\\t<key>${nyckel}</key>\\n\\t(<string>[^<]*</string>|<array>[\\s\\S]*?\\n\\t</array>)`), ''); };
['GADApplicationIdentifier', 'NSUserTrackingUsageDescription', 'SKAdNetworkItems'].forEach(bort);
satt('ITSAppUsesNonExemptEncryption', '<false/>');
satt('CFBundleDevelopmentRegion', '<string>sv</string>');
satt('CFBundleLocalizations', lista('sv'));
satt('UISupportedInterfaceOrientations', lista('UIInterfaceOrientationPortrait'));
satt('UISupportedInterfaceOrientations~ipad', lista('UIInterfaceOrientationPortrait', 'UIInterfaceOrientationPortraitUpsideDown'));
satt('UIRequiresFullScreen', '<true/>');
fs.writeFileSync(PLIST, t);
console.log('Info.plist: klar, ingen reklam och ingen spårningsfråga');
