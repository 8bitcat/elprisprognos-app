// Lägger in det appen behöver i ios/App/App/Info.plist efter `npx cap sync ios`. Kan köras hur många gånger som
// helst (byter värdet om nyckeln redan finns). Värdena kommer ur package.json "elpris".
//   GADApplicationIdentifier       AdMob-appens id – belöningsannonsen som låser upp prognosen i 12 timmar (1.2)
//   NSUserTrackingUsageDescription texten i Apples spårningsfråga (ATT). Googles SDK märker enhets-id:t som spårning i
//                                  sin integritetsfil, så frågan krävs. Den ställs först när man trycker «Titta på en
//                                  annons» (aldrig vid start – 1.0 avvisades för att granskaren inte hittade den på iPad)
//   SKAdNetworkItems               Googles SKAdNetwork-id (cstr6suwn9)
//   ITSAppUsesNonExemptEncryption  false = ingen exportfråga i TestFlight (appen använder bara Apples HTTPS)
//   CFBundleDevelopmentRegion/CFBundleLocalizations  sv – appen är på svenska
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
if (!CFG.admob?.appId) throw new Error('package.json elpris.admob.appId saknas');
satt('GADApplicationIdentifier', `<string>${esc(CFG.admob.appId)}</string>`);
satt('NSUserTrackingUsageDescription', '<string>Annonsen du väljer att titta på för att låsa upp prognosen kan anpassas efter dig. Appen och annonsen fungerar lika bra om du säger nej.</string>');
satt('SKAdNetworkItems', '<array>\n\t\t<dict>\n\t\t\t<key>SKAdNetworkIdentifier</key>\n\t\t\t<string>cstr6suwn9.skadnetwork</string>\n\t\t</dict>\n\t</array>');
satt('ITSAppUsesNonExemptEncryption', '<false/>');
satt('CFBundleDevelopmentRegion', '<string>sv</string>');
satt('CFBundleLocalizations', lista('sv'));
satt('UISupportedInterfaceOrientations', lista('UIInterfaceOrientationPortrait'));
satt('UISupportedInterfaceOrientations~ipad', lista('UIInterfaceOrientationPortrait', 'UIInterfaceOrientationPortraitUpsideDown'));
satt('UIRequiresFullScreen', '<true/>');
fs.writeFileSync(PLIST, t);
console.log('Info.plist: AdMob', CFG.admob.appId, CFG.admob.test === false ? '(skarp)' : '(test)', '– spårningsfrågan bara vid «Titta på en annons»');
