// Butiksbilderna i App Store (Carl 2026-12-07, steg 2 för fler nedladdningar): de tre första bilderna får en stor kort
// rubrik som säger nyttan och en riktig skärmbild av appen i en ram under. 93 % av visningarna kommer från sökningar,
// och det som avgör om någon öppnar sidan är ikonen, namnet, undertiteln och de tre första bilderna.
//   node tools/skarmbilder.mjs      först: råa skärmbilder i store/skarmbilder (riktiga data)
//   node tools/butiksbilder.mjs     → store/butik/<enhet>-<nr>-<id>.png: 1–3 med rubrik, sedan de övriga råa bilderna
//   node tools/asc-app.mjs bilder --om --mapp store/butik      laddar upp dem (byter ut bilderna i den väntande versionen)
// Samma format i hela setet: iPhone 6,3" 1206×2622 och iPad 13" 2064×2752, stående.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RA = path.join(APP, 'store', 'skarmbilder');
const UT = path.join(APP, 'store', 'butik');
const PW = process.env.PLAYWRIGHT || 'D:/Qisy/QISYFrontend/QISYFrontend-1/node_modules/playwright';
const { chromium } = createRequire(import.meta.url)(PW);

// rubrikerna: 3–6 ord, en del i accentfärg ([…])
const RUBRIKER = [
  { id: 'nu', text: 'Se elpriset [10 dagar] framåt', farg: '#60a5fa' },
  { id: 'basta', text: 'Tvätta när elen är [billigast]', farg: '#22c55e' },
  { id: 'laget', text: 'Se [varför] priset stiger', farg: '#f59e0b' },
];
const EFTER = ['dygn', 'traning', 'sakerhet'];   // de råa bilderna som ligger kvar efter de tre nya
const ENHETER = {
  // css = sidans storlek i CSS-punkter, dsf = skala till slutlig pixelstorlek
  // klipp = vilken del av den råa bilden som visas (råa pixlar), ram = ramens bredd och överkant (CSS)
  iphone: { css: [402, 874], dsf: 3, ra: [1206, 2622], klipp: { x: 0, y: 150, b: 1206 }, ram: { b: 344, topp: 190, radie: 40, kant: 7 }, rubrik: { storlek: 42, topp: 58 } },
  ipad: { css: [1032, 1376], dsf: 2, ra: [2064, 2752], klipp: { x: 332, y: 20, b: 1400 }, ram: { b: 820, topp: 290, radie: 44, kant: 10 }, rubrik: { storlek: 76, topp: 86 } },
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function sida(E, R, bild) {
  const inner = E.ram.b - 2 * E.ram.kant, s = inner / E.klipp.b;
  const rubrik = esc(R.text).replace(/\[(.+?)\]/g, `<span style="color:${R.farg};white-space:nowrap">$1</span>`);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${E.css[0]}px;height:${E.css[1]}px;overflow:hidden}
  body{background:radial-gradient(120% 60% at 50% 0%,#1b3566 0%,#0f1a30 45%,#0b1220 100%);font-family:"Segoe UI",system-ui,sans-serif;color:#e8eefc}
  h1{position:absolute;left:0;right:0;top:${E.rubrik.topp}px;margin:0 auto;width:88%;text-align:center;font-weight:800;font-size:${E.rubrik.storlek}px;line-height:1.08;letter-spacing:-.01em;text-wrap:balance}
  .ram{position:absolute;left:50%;transform:translateX(-50%);top:${E.ram.topp}px;width:${E.ram.b}px;height:${E.css[1]}px;box-sizing:border-box;
    border:${E.ram.kant}px solid #24304a;border-bottom:0;border-radius:${E.ram.radie}px ${E.ram.radie}px 0 0;background:#0b1220;
    box-shadow:0 0 0 1.5px #3a4a6a,0 30px 80px rgba(0,0,0,.55),0 0 120px rgba(96,165,250,.18);overflow:hidden}
  .skarm{width:100%;height:100%;border-radius:${E.ram.radie - E.ram.kant}px ${E.ram.radie - E.ram.kant}px 0 0;
    background:url(${bild}) no-repeat;background-size:${E.ra[0] * s}px auto;background-position:${-E.klipp.x * s}px ${-E.klipp.y * s}px}
  </style></head><body><h1>${rubrik}</h1><div class="ram"><div class="skarm"></div></div></body></html>`;
}

fs.rmSync(UT, { recursive: true, force: true });
fs.mkdirSync(UT, { recursive: true });
const browser = await chromium.launch();
for (const [namn, E] of Object.entries(ENHETER)) {
  const ctx = await browser.newContext({ viewport: { width: E.css[0], height: E.css[1] }, deviceScaleFactor: E.dsf });
  const page = await ctx.newPage();
  const raFil = (id) => { const f = fs.readdirSync(RA).find((x) => x.startsWith(namn + '-') && x.endsWith(`-${id}.png`)); if (!f) throw new Error(`saknar ${namn}-*-${id}.png i store/skarmbilder – kör node tools/skarmbilder.mjs`); return path.join(RA, f); };
  let nr = 0;
  for (const R of RUBRIKER) {
    const bild = 'data:image/png;base64,' + fs.readFileSync(raFil(R.id)).toString('base64');
    await page.setContent(sida(E, R, bild), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    // rubriken får inte gå in i ramen
    const h = await page.evaluate(() => document.querySelector('h1').getBoundingClientRect().bottom);
    if (h > E.ram.topp - 12) throw new Error(`${namn} «${R.text}»: rubriken når ${Math.round(h)} px, ramen börjar ${E.ram.topp}`);
    const fil = path.join(UT, `${namn}-${++nr}-${R.id}.png`);
    await page.screenshot({ path: fil });
    console.log(' ', path.relative(APP, fil));
  }
  for (const id of EFTER) {
    const fil = path.join(UT, `${namn}-${++nr}-${id}.png`);
    fs.copyFileSync(raFil(id), fil);
    console.log(' ', path.relative(APP, fil), '(rå)');
  }
  await ctx.close();
}
await browser.close();
