// Uppdatera appen utan App Store (Carl 2026-12-03: «gör så att vi kan uppdatera appen inifrån, så vi inte måste
// släppa ny app»). Bygger www/ (build.mjs), packar den till out/elprisprognos-<webVersion>.zip och lägger upp den som
// GitHub-releasen v<webVersion> i 8bitcat/elprisprognos-app. Appen (src/app.js, letaUppdatering) ser releasen, hämtar
// paketet i bakgrunden och byter vid nästa start.
//   Så här släpps en ändring i src/:  höj "webVersion" i package.json (1.0.0 → 1.0.1), committa och pusha, och kör
//   node tools/paket.mjs              bygg, packa, skapa releasen (taggen v<webVersion> skapas på main)
//   node tools/paket.mjs --bara-zip   bara bygga och packa (provkörning)
// Bara HTML/CSS/JS kan uppdateras så. Nya inbyggda delar (pluginer, Info.plist, ikon) kräver ett App Store-bygge.
// Apples regel: en uppdatering får inte ändra appens huvudsakliga syfte.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = '8bitcat/elprisprognos-app';
const V = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8')).webVersion;
if (!/^\d+\.\d+\.\d+$/.test(V || '')) throw new Error('package.json saknar webVersion (t.ex. 1.0.1)');
// ---------- zip (deflate, utan beroenden): index.html i roten, som uppdateringspluginet vill ha
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const delar = [], katalog = []; let off = 0;
  for (const f of files) {
    const namn = Buffer.from(f.name, 'utf8'), raw = f.data, crc = crc32(raw), packad = zlib.deflateRawSync(raw, { level: 9 });
    const lagra = packad.length >= raw.length, kropp = lagra ? raw : packad, metod = lagra ? 0 : 8;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(metod, 8);
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(kropp.length, 18);
    lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(namn.length, 26); lh.writeUInt16LE(0, 28);
    delar.push(lh, namn, kropp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(metod, 10); ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(kropp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(namn.length, 28);
    ch.writeUInt32LE(off, 42);
    katalog.push(ch, namn);
    off += 30 + namn.length + kropp.length;
  }
  const cd = Buffer.concat(katalog), slut = Buffer.alloc(22);
  slut.writeUInt32LE(0x06054b50, 0); slut.writeUInt16LE(files.length, 8); slut.writeUInt16LE(files.length, 10);
  slut.writeUInt32LE(cd.length, 12); slut.writeUInt32LE(off, 16);
  return Buffer.concat([...delar, cd, slut]);
}

const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const bara = process.argv.includes('--bara-zip');
if (!bara) {
  // varje version en gång, och aldrig bakåt (appen hoppar över allt som inte är nyare)
  let senaste = null;
  try { senaste = JSON.parse(gh(['release', 'view', '--repo', REPO, '--json', 'tagName'])).tagName.replace(/^v/, ''); } catch { /* ingen release än */ }
  const nyare = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  if (senaste && !nyare(V, senaste)) throw new Error(`webVersion ${V} är inte nyare än senaste releasen ${senaste} – höj den i package.json`);
  const smutsigt = execFileSync('git', ['status', '--porcelain', '--', 'src', 'package.json', 'build.mjs'], { cwd: APP, encoding: 'utf8' }).trim();
  if (smutsigt) throw new Error('committa och pusha ändringarna i src/ först:\n' + smutsigt);
}
execFileSync(process.execPath, [path.join(APP, 'build.mjs')], { stdio: 'inherit' });
const WWW = path.join(APP, 'www'), OUT = path.join(APP, 'out');
fs.mkdirSync(OUT, { recursive: true });
const alla = [];
(function gå(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) gå(p); else alla.push(p); } })(WWW);
alla.sort();
const files = alla.map((p) => ({ name: path.relative(WWW, p).split(path.sep).join('/'), data: fs.readFileSync(p) }));
if (!files.some((f) => f.name === 'index.html')) throw new Error('index.html saknas i www');
const namn = `elprisprognos-${V}.zip`, ZIP = path.join(OUT, namn);
fs.writeFileSync(ZIP, zip(files));
console.log(`paket: out/${namn} – ${files.length} filer, ${(fs.statSync(ZIP).size / 1e3).toFixed(0)} kB`);
if (!bara) {
  gh(['release', 'create', `v${V}`, ZIP, '--repo', REPO, '--target', 'main', '--title', `Innehåll ${V}`, '--notes', 'Paketet som iPhone-appen hämtar själv (src/app.js, letaUppdatering).']);
  console.log(`release v${V}: https://github.com/${REPO}/releases/tag/v${V} – appen byter vid nästa start`);
}
