// Bygger app/www/ – appen som den ligger i iPhone-appen (Capacitor):
//   src/ kopieras som den är, och www/config.js får inställningarna ur package.json "elpris"
//   (API-adresser, AdMob-id). Inga bibliotek, inga byggsteg.
//   node build.mjs            (körs av "npm run sync" och i codemagic.yaml)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const APP = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(APP, 'src'), WWW = path.join(APP, 'www');
const PKG = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8'));
// version = App Store-versionen, webVersion = innehållet (det som självuppdateringen byter, tools/paket.mjs)
const CFG = { ...PKG.elpris, version: PKG.appVersion, webVersion: PKG.webVersion };

fs.rmSync(WWW, { recursive: true, force: true });
fs.cpSync(SRC, WWW, { recursive: true });
fs.writeFileSync(path.join(WWW, 'config.js'), `window.ELPRIS = ${JSON.stringify(CFG, null, 2)};\n`);

// appen får bara prata med prognosens API och elprisetjustnu.se
// appar.8bitcat.io = «Fler spel»-listan (flerspel8.js), *.mzstatic.com = Apples ikoner i den listan, elprisprognos.8bitcat.io = servernotiserna
const tillatna = [CFG.api, CFG.priser, CFG.integritet, CFG.uppdatering, 'http://www.w3.org', 'https://stats.8bitcat.io', 'https://apps.apple.com', 'https://appar.8bitcat.io', 'https://elprisprognos.8bitcat.io'].map((u) => new URL(u).origin);   // w3.org = SVG-namnrymden
const ursprung = (u) => { try { return new URL(u).origin; } catch { return u; } };
const fel = [];
for (const f of fs.readdirSync(WWW)) {
  if (!/\.(js|html|css)$/.test(f) || f === 'config.js') continue;
  const t = fs.readFileSync(path.join(WWW, f), 'utf8');
  for (const m of t.matchAll(/https?:\/\/[^\s'"`)<;]+/g)) {
    if (!tillatna.includes(ursprung(m[0])) && !/^https:\/\/(\*|[\w-]+)\.mzstatic\.com/.test(m[0])) fel.push(`${f}: ${m[0]}`);
  }
}
if (fel.length) throw new Error('okända adresser i appen:\n' + fel.join('\n'));
console.log(`www: ${fs.readdirSync(WWW).length} filer, version ${CFG.version}, innehåll ${CFG.webVersion}`);
