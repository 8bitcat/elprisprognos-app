// Product Page Optimization (grundregel 13, bonus): ett test av skärmbilderna på produktsidan via ASC API (2026-12-15).
// Apple visar kontrollen (dagens bilder i store/butik) och två varianter för olika besökare och mäter vilken som ger flest
// nedladdningar. Inget nytt bygge behövs. Låt testet gå i minst 14 dagar, gör sedan vinnaren till standard
// (node tools/asc-app.mjs bilder --om --mapp store/ppo/<variant>).
//   node tools/asc-ppo.mjs bilder <www-mapp>   råa bilder av «Vad kostar det?» ur en byggd www (släppt innehåll) → store/ppo/
//   node tools/asc-ppo.mjs lage                 testen och deras läge
//   node tools/asc-ppo.mjs skapa                skapa testet, varianterna och ladda upp bilderna (hoppar över det som finns)
//   node tools/asc-ppo.mjs skicka               skicka testet till App Review (eget inskick, rör inte appversionen)
//   node tools/asc-ppo.mjs starta               starta testet när Apple godkänt (ACCEPTED → RUNNING). Under granskningen
//                                               svarar Apple 409 «Can't start experiment, not in a draft state».
// OBS: Apple kopierar dagens bilder in i varje ny variant, så första «skapa» måste köras med --om.
// Varianterna:
//   A «kronor»    först vad tvätten och elbilen kostar (kortet Vad kostar det?, innehåll 1.6), sedan prognosen
//   B «billigast» samma bilder som i dag men «Tvätta när elen är billigast» först
import fs from 'fs';
import path from 'path';
import http from 'http';
import crypto from 'crypto';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PPO = path.join(APP, 'store', 'ppo'), BUTIK = path.join(APP, 'store', 'butik');
const ISS = '08e19ca3-bbeb-4a09-8096-06f1e3eb6e4b', KID = '94H7H2CY53', APPID = '6842198520';
const NAMN = 'Skärmbilder december 2026';
const args = process.argv.slice(2), cmd = args[0] || 'lage';

// ---------- ASC ----------
let key = null;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt() {
  key ||= fs.readFileSync('C:/Users/palss/Downloads/AuthKey_94H7H2CY53.p8', 'utf8');
  const n = Math.floor(Date.now() / 1000);
  const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: n, exp: n + 1200, aud: 'appstoreconnect-v1' });
  return `${h}.${p}.${crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
const API = 'https://api.appstoreconnect.apple.com';
async function call(method, p, body) {
  const r = await fetch(p.startsWith('http') ? p : API + p, { method, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch { /* tomt */ }
  if (!r.ok) { const e = new Error(`${method} ${p} → ${r.status}: ${txt.slice(0, 900)}`); e.status = r.status; throw e; }
  return j;
}
async function alla(p) { const out = []; let next = p; while (next) { const j = await call('GET', next); out.push(...(j.data || [])); next = j.links?.next || null; } return out; }
const rel = (type, id) => ({ data: { type, id } });

// ---------- varianterna ----------
const BILDSET = [
  { typ: 'APP_IPHONE_61', enhet: 'iphone' },
  { typ: 'APP_IPAD_PRO_3GEN_129', enhet: 'ipad' },
];
// filerna i ordning: ppo/<variant>/<enhet>-<nr>-<id>.png byggs av «bilder» (A) och av butik-bilderna (B)
const VARIANTER = [
  { id: 'kronor', namn: 'A Kronor per maskin' },
  { id: 'billigast', namn: 'B Billigast först' },
];

// ---------- bilder ----------
const ENHETER = {
  iphone: { vp: [402, 874], dsf: 3, safe: ['59px', '21px'], css: [402, 874], ra: [1206, 2622], klipp: { x: 0, y: 150, b: 1206 }, ram: { b: 344, topp: 190, radie: 40, kant: 7 }, rubrik: { storlek: 42, topp: 58 } },
  ipad: { vp: [1032, 1376], dsf: 2, safe: ['24px', '20px'], css: [1032, 1376], ra: [2064, 2752], klipp: { x: 332, y: 20, b: 1400 }, ram: { b: 820, topp: 290, radie: 44, kant: 10 }, rubrik: { storlek: 76, topp: 86 } },
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// samma utseende som tools/butiksbilder.mjs (kontrollen), så att bara rubriken och bilden skiljer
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
const RUBRIKER_A = [
  { id: 'tvatt', text: 'Se vad [tvätten] kostar', farg: '#22c55e' },
  { id: 'elbil', text: 'Ladda elbilen när det är [billigast]', farg: '#22c55e' },
];
const butikFil = (enhet, id) => { const f = fs.readdirSync(BUTIK).find((x) => x.startsWith(enhet + '-') && x.endsWith(`-${id}.png`)); if (!f) throw new Error(`saknar store/butik/${enhet}-*-${id}.png`); return path.join(BUTIK, f); };

async function bilder() {
  const WWW = path.resolve(args[1] || path.join(APP, 'www'));
  if (!fs.existsSync(path.join(WWW, 'index.html'))) throw new Error(`${WWW}/index.html saknas – bygg först (node build.mjs)`);
  const PW = process.env.PLAYWRIGHT || 'D:/Qisy/QISYFrontend/QISYFrontend-1/node_modules/playwright';
  const { chromium } = createRequire(import.meta.url)(PW);
  const RA = path.join(PPO, 'ra');
  for (const d of [RA, path.join(PPO, 'kronor'), path.join(PPO, 'billigast')]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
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
  for (const [enhet, E] of Object.entries(ENHETER)) {
    // 1) råa bilder av kortet «Vad kostar det?» med tvätt och elbil vald (riktiga priser och prognos)
    const ctx = await browser.newContext({ viewport: { width: E.vp[0], height: E.vp[1] }, deviceScaleFactor: E.dsf, isMobile: true, hasTouch: true, colorScheme: 'dark', locale: 'sv-SE', timezoneId: 'Europe/Stockholm' });
    const page = await ctx.newPage();
    const fel = [];
    page.on('pageerror', (e) => fel.push(e.message));
    await page.goto(BAS + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate((s) => { const st = document.documentElement.style; st.setProperty('--sat', s[0]); st.setProperty('--sab', s[1]); }, E.safe);
    await page.waitForFunction(() => /\d/.test(document.querySelector('#nu-pris').textContent) && document.querySelector('#dagar').children.length > 0, null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const s = document.querySelector('#nyheter-stang'); if (s && !document.querySelector('#nyheter').hidden) s.click(); });
    for (const R of RUBRIKER_A) {
      await page.click(`#maskiner [data-m="${R.id}"]`);
      await page.waitForTimeout(400);
      await page.evaluate(() => {
        document.querySelector('#toast').hidden = true;
        const e = document.querySelector('#kostnad-kort'), cs = getComputedStyle(document.documentElement);
        const topp = parseFloat(cs.getPropertyValue('--topp')) + parseFloat(cs.getPropertyValue('--annons') || 0);
        window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - topp - 10);
      });
      await page.waitForTimeout(500);
      await page.evaluate(() => { document.querySelector('#toast').hidden = true; });
      await page.screenshot({ path: path.join(RA, `${enhet}-${R.id}.png`) });
    }
    if (fel.length) console.log(`  ${enhet} FEL:`, fel.join(' | '));
    await ctx.close();
    // 2) variant A: två nya bilder med rubrik + dagens fyra första
    const c2 = await browser.newContext({ viewport: { width: E.css[0], height: E.css[1] }, deviceScaleFactor: E.dsf });
    const p2 = await c2.newPage();
    let nr = 0;
    for (const R of RUBRIKER_A) {
      const bild = 'data:image/png;base64,' + fs.readFileSync(path.join(RA, `${enhet}-${R.id}.png`)).toString('base64');
      await p2.setContent(sida(E, R, bild), { waitUntil: 'load' });
      await p2.evaluate(() => document.fonts.ready);
      const h = await p2.evaluate(() => document.querySelector('h1').getBoundingClientRect().bottom);
      if (h > E.ram.topp - 12) throw new Error(`${enhet} «${R.text}»: rubriken når ${Math.round(h)} px, ramen börjar ${E.ram.topp}`);
      await p2.screenshot({ path: path.join(PPO, 'kronor', `${enhet}-${++nr}-${R.id}.png`) });
    }
    for (const id of ['nu', 'basta', 'laget', 'dygn']) fs.copyFileSync(butikFil(enhet, id), path.join(PPO, 'kronor', `${enhet}-${++nr}-${id}.png`));
    await c2.close();
    // 3) variant B: dagens bilder, «billigast» först
    nr = 0;
    for (const id of ['basta', 'nu', 'laget', 'dygn', 'traning', 'sakerhet']) fs.copyFileSync(butikFil(enhet, id), path.join(PPO, 'billigast', `${enhet}-${++nr}-${id}.png`));
  }
  await browser.close(); srv.close();
  for (const v of ['kronor', 'billigast']) console.log(`✓ store/ppo/${v}: ${fs.readdirSync(path.join(PPO, v)).join(' ')}`);
}

// ---------- testet ----------
async function testet() {
  const t = await alla(`/v1/apps/${APPID}/appStoreVersionExperimentsV2?limit=50`);
  return t.find((x) => x.attributes.name === NAMN) || null;
}
async function lage() {
  const t = await alla(`/v1/apps/${APPID}/appStoreVersionExperimentsV2?limit=50`);
  if (!t.length) return console.log('Inga produktsidetester.');
  for (const x of t) {
    const a = x.attributes;
    console.log(`${x.id} «${a.name}» ${a.state} trafik ${a.trafficProportion} % start ${a.startDate || '-'} slut ${a.endDate || '-'}`);
    for (const b of await alla(`/v2/appStoreVersionExperiments/${x.id}/appStoreVersionExperimentTreatments`)) console.log(`  ${b.id} ${b.attributes.name}`);
  }
}
async function laddaUppBild(setId, fil) {
  const buf = fs.readFileSync(fil), fileName = path.basename(fil);
  const r = await call('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName, fileSize: buf.length }, relationships: { appScreenshotSet: rel('appScreenshotSets', setId) } } });
  for (const op of r.data.attributes.uploadOperations) {
    const h = {}; for (const x of op.requestHeaders) h[x.name] = x.value;
    const u = await fetch(op.url, { method: op.method, headers: h, body: buf.subarray(op.offset, op.offset + op.length) });
    if (!u.ok) throw new Error(`uppladdningen av ${fileName}: ${u.status} ${await u.text()}`);
  }
  await call('PATCH', `/v1/appScreenshots/${r.data.id}`, { data: { type: 'appScreenshots', id: r.data.id, attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') } } });
  for (let i = 0; i < 30; i++) {
    await new Promise((res) => setTimeout(res, 3000));
    const st = (await call('GET', `/v1/appScreenshots/${r.data.id}`)).data.attributes.assetDeliveryState;
    if (st?.state === 'COMPLETE') return 'COMPLETE';
    if (st?.state === 'FAILED') return `FAILED ${JSON.stringify(st.errors)}`;
  }
  return 'väntar fortfarande';
}
async function skapa() {
  let t = await testet();
  if (!t) {
    t = (await call('POST', '/v2/appStoreVersionExperiments', { data: { type: 'appStoreVersionExperiments', attributes: { name: NAMN, trafficProportion: 66, platform: 'IOS' }, relationships: { app: rel('apps', APPID) } } })).data;
    console.log(`✓ testet skapat ${t.id} (66 % av besökarna ser en variant, 33 % var)`);
  } else console.log(`- testet finns ${t.id} (${t.attributes.state})`);
  const finns = await alla(`/v2/appStoreVersionExperiments/${t.id}/appStoreVersionExperimentTreatments`);
  for (const V of VARIANTER) {
    let b = finns.find((x) => x.attributes.name === V.namn);
    if (!b) { b = (await call('POST', '/v1/appStoreVersionExperimentTreatments', { data: { type: 'appStoreVersionExperimentTreatments', attributes: { name: V.namn }, relationships: { appStoreVersionExperimentV2: rel('appStoreVersionExperiments', t.id) } } })).data; console.log(`✓ variant ${V.namn}`); }
    const lok = await alla(`/v1/appStoreVersionExperimentTreatments/${b.id}/appStoreVersionExperimentTreatmentLocalizations`);
    let l = lok.find((x) => x.attributes.locale === 'sv');
    if (!l) l = (await call('POST', '/v1/appStoreVersionExperimentTreatmentLocalizations', { data: { type: 'appStoreVersionExperimentTreatmentLocalizations', attributes: { locale: 'sv' }, relationships: { appStoreVersionExperimentTreatment: rel('appStoreVersionExperimentTreatments', b.id) } } })).data;
    const sets = await alla(`/v1/appStoreVersionExperimentTreatmentLocalizations/${l.id}/appScreenshotSets`);
    const mapp = path.join(PPO, V.id);
    for (const B of BILDSET) {
      const filer = fs.readdirSync(mapp).filter((f) => f.startsWith(B.enhet + '-') && f.endsWith('.png')).sort((x, y) => +x.split('-')[1] - +y.split('-')[1]);
      let set = sets.find((s) => s.attributes.screenshotDisplayType === B.typ);
      if (!set) set = (await call('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: B.typ }, relationships: { appStoreVersionExperimentTreatmentLocalization: rel('appStoreVersionExperimentTreatmentLocalizations', l.id) } } })).data;
      const gamla = await alla(`/v1/appScreenshotSets/${set.id}/appScreenshots`);
      if (gamla.length === filer.length && !args.includes('--om')) { console.log(`- ${V.id} ${B.typ}: ${gamla.length} bilder finns`); continue; }
      for (const g of gamla) await call('DELETE', `/v1/appScreenshots/${g.id}`);
      for (const f of filer) console.log(`  ${V.id} ${B.typ} ${f}: ${await laddaUppBild(set.id, path.join(mapp, f))}`);
    }
  }
}
async function skicka() {
  const t = await testet();
  if (!t) throw new Error('inget test – kör skapa först');
  // ett eget inskick bara med testet (appversionen skickas för sig)
  // Ett öppet inskick kan vara en annan sessions appversion – det används aldrig, då skickas den versionen in i förtid.
  const rs = (await call('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: rel('apps', APPID) } } })).data;
  await call('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: rel('reviewSubmissions', rs.id), appStoreVersionExperimentV2: rel('appStoreVersionExperiments', t.id) } } });
  await call('PATCH', `/v1/reviewSubmissions/${rs.id}`, { data: { type: 'reviewSubmissions', id: rs.id, attributes: { submitted: true } } });
  console.log(`✓ skickat till App Review: reviewSubmission ${rs.id}`);
}
async function starta() {
  const t = await testet();
  if (!t) throw new Error('inget test');
  await call('PATCH', `/v2/appStoreVersionExperiments/${t.id}`, { data: { type: 'appStoreVersionExperiments', id: t.id, attributes: { started: true } } });
  console.log(`✓ testet startat ${t.id}`);
}

const K = { bilder, lage, skapa, skicka, starta };
if (!K[cmd]) { console.log('Kommandon: ' + Object.keys(K).join(', ')); process.exit(1); }
await K[cmd]();
