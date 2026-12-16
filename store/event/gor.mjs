// Händelsernas bilder efter jul (s8, 1.9): node store/event/gor.mjs kyla|sportlov
// 1) appbilden (appen med händelsen igång, tre luckor öppna och dagens öppnad), 2) kort.jpg 1920×1080 och sida.jpg 1080×1920.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const h = process.argv[2]; const D = 'D:/Elprisprognos/app/store/event';
const E = { kyla: { id: 'kyla2027', start: '2027-01-18', slut: '2027-01-31' }, sportlov: { id: 'sportlov2027', start: '2027-02-15', slut: '2027-03-07' } }[h];
if (!E) throw new Error('kyla eller sportlov');
const WWW = 'D:/Elprisprognos/app/www';
const { chromium } = createRequire(import.meta.url)('D:/Qisy/QISYFrontend/QISYFrontend-1/node_modules/playwright');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, s) => { const p = path.join(WWW, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'sv-SE', timezoneId: 'Europe/Stockholm' });
const page = await ctx.newPage();
const idag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' }).format(new Date());
const plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
await page.route('https://stats.8bitcat.io/**', (r) => r.fulfill({ status: 204 }));
// händelsen flyttas så att idag är dag 4 (bilden ritas om med de riktiga datumen nedan)
await page.route('**/elprisprognos/app/installningar.json*', async (r) => { const res = await r.fetch(); const j = await res.json(); j.handelse = { id: E.id, start: plus(idag, -3), slut: plus(idag, 13) }; r.fulfill({ response: res, json: j }); });
await page.addInitScript(([id, d]) => {
  localStorage.setItem('elpris.forstaStart', JSON.stringify('2026-11-01T10:00:00Z')); localStorage.setItem('elpris.guideSett', 'true'); localStorage.setItem('elpris.nytt160', 'true');
  localStorage.setItem('elpris.julLuckor', JSON.stringify({ id, dagar: Object.fromEntries(d.map((x) => [x, true])) }));
  localStorage.setItem('elpris.julGava', String(Date.now() + 6 * 3600e3));
  window.Capacitor = { isNativePlatform: () => true, Plugins: { NativePurchases: {
    getProducts: async ({ productIdentifiers }) => ({ products: productIdentifiers.map((x) => ({ identifier: x, priceString: '9,00 kr' })) }),
    getPurchases: async () => ({ purchases: [] }), restorePurchases: async () => {}, addListener: async () => {} } } };
}, [E.id, [plus(idag, -3), plus(idag, -2), plus(idag, -1), idag]]);
await page.goto(`http://localhost:${srv.address().port}/`); await page.waitForTimeout(6000);
await page.evaluate((E) => {   // kalendern med händelsens riktiga datum: dag 4 idag, öppnad
  const n = Math.round((Date.parse(E.slut) - Date.parse(E.start)) / 864e5) + 1, s = new Date(E.start + 'T12:00:00Z');
  document.querySelector('#jul-luckor').innerHTML = Array.from({ length: n }, (_, i) => { const d = new Date(s); d.setUTCDate(d.getUTCDate() + i); return `<span class="lucka${i < 4 ? ' oppen' : ''}${i === 3 ? ' idag' : ''}">${i < 4 ? '⭐' : d.getUTCDate()}</span>`; }).join('');
  const f = (x) => new Date(x + 'T12:00:00Z').toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }).replace('.', '');
  document.querySelector('#jul-datum').textContent = `${f(E.start)} – ${f(E.slut)}`;
}, E);
await page.screenshot({ path: `${D}/${h}/app.png` });
for (const [typ, w, hh, fil] of [['kort', 1920, 1080, 'kort.jpg'], ['sida', 1080, 1920, 'sida.jpg']]) {
  const p = await b.newPage({ viewport: { width: w, height: hh } });
  await p.goto(`file:///${D}/handelse.html?h=${h}&typ=${typ}`); await p.waitForTimeout(600);
  await p.screenshot({ path: `${D}/${h}/${fil}`, type: 'jpeg', quality: 92 });
}
await b.close(); srv.close(); console.log(h, 'klart'); process.exit(0);
