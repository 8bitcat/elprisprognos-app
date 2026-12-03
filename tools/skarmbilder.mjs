// Skärmbilder av appen: app/www körs i telefonens/plattans riktiga storlek (stående) med riktiga data och fotas.
//   iphone  6,3"  1206×2622 (402×874 @3x), notch 59 px, hemindikator 21 px
//   ipad    13"   2064×2752 (1032×1376 @2x)
//   node tools/skarmbilder.mjs [iphone|ipad|alla|prov]   (kör node build.mjs först)
//     → store/skarmbilder/<enhet>-<nr>-<id>.png   (ordningen = ordningen i App Store)
//   prov = en iPhone-bild med reklamluckan synlig (?annons=1) i store/prov.png, för att se hur det ser ut
// Playwright lånas från QISY-frontendens node_modules.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WWW = path.join(APP, 'www');
const OUT = path.join(APP, 'store', 'skarmbilder');
const PW = process.env.PLAYWRIGHT || 'D:/Qisy/QISYFrontend/QISYFrontend-1/node_modules/playwright';
const { chromium } = createRequire(import.meta.url)(PW);
const val = process.argv[2] || 'alla';
const ENHETER = {
  iphone: { vp: [402, 874], dsf: 3, safe: ['59px', '21px'] },
  ipad: { vp: [1032, 1376], dsf: 2, safe: ['24px', '20px'] },
};
if (!fs.existsSync(path.join(WWW, 'index.html'))) throw new Error('www saknas – kör node build.mjs');
fs.mkdirSync(OUT, { recursive: true });

const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => {
  const p = path.join(WWW, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(path.normalize(WWW)) || !fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(s);
});
await new Promise((r) => srv.listen(0, r));
const BAS = `http://localhost:${srv.address().port}`;
const browser = await chromium.launch();

async function enhet(namn, E, { annons = false, morkt = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: E.vp[0], height: E.vp[1] }, deviceScaleFactor: E.dsf, isMobile: true, hasTouch: true, colorScheme: morkt ? 'dark' : 'light', locale: 'sv-SE', timezoneId: 'Europe/Stockholm' });
  const page = await ctx.newPage();
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') fel.push(m.text()); });
  await page.goto(BAS + '/' + (annons ? '?annons=1' : ''), { waitUntil: 'domcontentloaded' });
  await page.evaluate((s) => { const st = document.documentElement.style; st.setProperty('--sat', s[0]); st.setProperty('--sab', s[1]); }, E.safe);
  await page.waitForFunction(() => /\d/.test(document.querySelector('#nu-pris').textContent) && document.querySelector('#dagar').children.length > 0, null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  let nr = 0;
  const foto = async (id, fil) => {
    await page.waitForTimeout(500);
    fil = fil || path.join(OUT, `${namn}-${++nr}-${id}.png`);
    await page.screenshot({ path: fil });
    console.log(' ', path.relative(APP, fil));
  };
  const rullaTill = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); const topp = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topp')) + parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--annons') || 0); window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - topp - 10); }, sel);
  if (annons) { await foto('prov', path.join(APP, 'store', 'prov.png')); await rullaTill('#basta'); await foto('prov', path.join(APP, 'store', 'prov2.png')); }
  else {
    await foto('nu');
    // Läget: arket med det som driver priset (Carl 12-03)
    await page.waitForFunction(() => document.querySelector('#laget-faktorer')?.children.length > 0, null, { timeout: 30000 }).catch(() => {});
    await page.click('#laget'); await page.waitForTimeout(700); await foto('laget');
    await page.click('#pv-stang'); await page.waitForTimeout(500);
    await rullaTill('#basta'); await page.evaluate(() => document.querySelector('#basta').closest('section').scrollIntoView()); await rullaTill('#langder'); await foto('basta');
    await page.evaluate(() => document.querySelectorAll('.dag-rad')[2]?.click());
    await rullaTill('#dagar'); await foto('dygn');
    await page.waitForFunction(() => !document.querySelector('#traning').hidden, null, { timeout: 30000 }).catch(() => {});
    await rullaTill('#traning'); await foto('traning');
    await rullaTill('#zon-tabell-text'); await page.evaluate(() => window.scrollBy(0, -40)); await foto('sakerhet');
  }
  if (fel.length) console.log('  FEL:', fel.join(' | '));
  await ctx.close();
}

if (val === 'prov') await enhet('iphone', ENHETER.iphone, { annons: true });
else for (const [namn, E] of Object.entries(ENHETER)) if (val === 'alla' || val === namn) await enhet(namn, E);
await browser.close();
srv.close();
