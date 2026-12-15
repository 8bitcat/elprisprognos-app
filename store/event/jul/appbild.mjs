// Appbilden till händelsens bilder: appen som den ser ut 23 december (tre luckor öppna, dagens gåva öppnad).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const WWW = 'D:/Elprisprognos/app/www';
const { chromium } = createRequire(import.meta.url)('D:/Qisy/QISYFrontend/QISYFrontend-1/node_modules/playwright');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, s) => { const p = path.join(WWW, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'sv-SE', timezoneId: 'Europe/Stockholm' });
const page = await ctx.newPage();
await page.route('https://stats.8bitcat.io/**', (r) => r.fulfill({ status: 204 }));
await page.route('**/elprisprognos/app/installningar.json*', async (r) => { const res = await r.fetch(); const j = await res.json(); j.handelse = { id: 'jul2026', start: '2026-12-14', slut: '2027-01-06' }; r.fulfill({ response: res, json: j }); });
await page.addInitScript(() => {
  localStorage.setItem('elpris.forstaStart', JSON.stringify('2026-11-01T10:00:00Z')); localStorage.setItem('elpris.guideSett', 'true'); localStorage.setItem('elpris.nytt160', 'true');
  localStorage.setItem('elpris.julLuckor', JSON.stringify({ id: 'jul2026', dagar: { '2026-12-15': true } }));
  localStorage.setItem('elpris.julGava', String(Date.now() + 6 * 3600e3));
  window.Capacitor = { isNativePlatform: () => true, Plugins: { NativePurchases: {
    getProducts: async ({ productIdentifiers }) => ({ products: productIdentifiers.map((id) => ({ identifier: id, priceString: '9,00 kr' })) }),
    getPurchases: async () => ({ purchases: [] }), restorePurchases: async () => {}, addListener: async () => {} } } };
});
await page.goto(`http://localhost:${srv.address().port}/`); await page.waitForTimeout(6000);
await page.evaluate(() => {   // kalendern som den ser ut 23 december: 20–22 öppnade, 23 = idag (öppnad)
  const dagar = [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 1, 2, 3, 4, 5, 6];
  document.querySelector('#jul-luckor').innerHTML = dagar.map((d, i) => `<span class="lucka${i < 4 ? ' oppen' : ''}${i === 3 ? ' idag' : ''}">${i < 4 ? '⭐' : d}</span>`).join('');
  document.querySelector('#jul-status').textContent = '4 luckor öppnade. Julfärgen finns under Sparmärken.';
  document.querySelector('#jul-datum').textContent = '20 dec – 6 jan';
});
await page.screenshot({ path: 'D:/Elprisprognos/app/store/event/jul/app.png' });
await b.close(); srv.close(); console.log('app.png klar');
