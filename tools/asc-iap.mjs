// Elprisprognos köp i App Store Connect via App Store Connect API (nyckeln Codemagic, App Manager) – kopierad från
// mobilfabriken/app/tools/asc-iap.mjs. Appens sida av köpen: src/app.js (avsnittet «köp: lås upp prognosen»).
// Nyckelfilen läses bara här för att signera anropen – den skrivs aldrig ut.
//   node tools/asc-iap.mjs lista        vad som finns: produkter, språk, pris, tillgänglighet, bild
//   node tools/asc-iap.mjs prispunkter  Apples prispunkter i SEK för första produkten (nära våra priser)
//   node tools/asc-iap.mjs allt         skapa det som saknas: produkter, språk, pris, Sverige, bild, Review Notes
// De första köpen skickas in tillsammans med en appversion (1.1), se APPSTORE-AUTOMATION.md – och bara på Carls ja.
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const ISS = '08e19ca3-bbeb-4a09-8096-06f1e3eb6e4b', KID = '94H7H2CY53', APP = '6842198520';   // Elprisprognos
const KEYFILE = 'C:/Users/palss/Downloads/AuthKey_94H7H2CY53.p8';
const PNG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'store', 'iap', 'kop.jpg');   // köprutan i appen, iPhone 6,3" (1206×2622 JPEG)
const key = fs.readFileSync(KEYFILE, 'utf8');
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `${h}.${p}.${sig}`;
}
const API = 'https://api.appstoreconnect.apple.com';
async function call(method, path, body) {
  const r = await fetch(path.startsWith('http') ? path : API + path, { method, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text();
  let j = null; try { j = JSON.parse(txt); } catch { /* tomt svar */ }
  if (!r.ok) { const e = new Error(`${method} ${path} → ${r.status}: ${txt.slice(0, 700)}`); e.status = r.status; throw e; }
  return j;
}
async function alla(path) { const out = []; let next = path; while (next) { const j = await call('GET', next); out.push(...(j.data || [])); next = j.links?.next || null; } return out; }
const tyst404 = (p) => p.catch((e) => { if (e.status === 404) return null; throw e; });

const REVIEW = 'Non-consumable, one-time unlocks of the price forecast horizon. Open the gear icon (top right) → "Lås upp prognosen", or tap a locked day ("🔒 Lås upp") in "Dag för dag". FORECAST 4/7/10 DAYS unlock the hourly forecast 4, 7 or 10 days ahead in all four zones; today, tomorrow and the day after tomorrow are always free, and everything is free for the first 14 days after install. The UPGRADE products (4→7, 4→10, 7→10 days) are only offered to users who already own the lower level and cost the difference. "Återställ köp" in the same sheet restores purchases. No subscriptions, nothing random.';
const SKU = 'io.eightbitcat.elprisprognos.';
const LOC = { sv: 'sv' };
// namn ≤ 30, beskrivning ≤ 45 tecken. Priser i SEK (Sverige är basland och enda landet), Apple väljer närmaste prispunkt.
const PRODUKTER = [
  { namn: 'Prognos 4 dygn', sku: SKU + 'prognos4', typ: 'NON_CONSUMABLE', pris: 9, loc: { sv: ['Prognos 4 dygn', 'Elprisprognosen 4 dygn framåt, för alltid.'] } },
  { namn: 'Prognos 7 dygn', sku: SKU + 'prognos7', typ: 'NON_CONSUMABLE', pris: 19, loc: { sv: ['Prognos 7 dygn', 'Elprisprognosen 7 dygn framåt, för alltid.'] } },
  { namn: 'Prognos 10 dygn', sku: SKU + 'prognos10', typ: 'NON_CONSUMABLE', pris: 29, loc: { sv: ['Prognos 10 dygn', 'Hela prognosen, 10 dygn framåt, för alltid.'] } },
  { namn: 'Uppgradering 4 till 7 dygn', sku: SKU + 'uppgradering.4till7', typ: 'NON_CONSUMABLE', pris: 10, loc: { sv: ['Från 4 till 7 dygn', 'Prognosen 7 dygn framåt i stället för 4.'] } },
  { namn: 'Uppgradering 4 till 10 dygn', sku: SKU + 'uppgradering.4till10', typ: 'NON_CONSUMABLE', pris: 20, loc: { sv: ['Från 4 till 10 dygn', 'Prognosen 10 dygn framåt i stället för 4.'] } },
  { namn: 'Uppgradering 7 till 10 dygn', sku: SKU + 'uppgradering.7till10', typ: 'NON_CONSUMABLE', pris: 10, loc: { sv: ['Från 7 till 10 dygn', 'Prognosen 10 dygn framåt i stället för 7.'] } },
  // Plus (apprapportens p6, appen 1.4): låsskärmens widget och Live Activity «Bästa tid». Mittensteget i prisstegen (19 kr).
  { namn: 'Elprisprognos Plus', sku: SKU + 'plus', typ: 'NON_CONSUMABLE', pris: 19, bild: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'store', 'iap', 'plus.jpg'),
    review: 'Non-consumable, one-time purchase (app 1.4+). Unlocks the Lock Screen widgets (circular, rectangular, inline) and the Live Activity "Bästa tid" (cheapest start time with a countdown on the Lock Screen, in the Dynamic Island and in the Apple Watch Smart Stack). Where: gear icon (top right, "Meny") → "Widget, låsskärm och Siri" → "Köp Plus", or tap "📌 Följ på låsskärmen" under "Bästa tid att köra". The Home Screen widget, price alarms and everything else stay free. "Återställ köp" restores it.',
    loc: { sv: ['Elprisprognos Plus', 'Elpriset på låsskärmen och Bästa tid live.'] } },
];
for (const p of PRODUKTER) for (const [l, [n, d]] of Object.entries(p.loc)) { if (n.length > 30 || d.length > 45) throw new Error(`för lång text (${p.sku} ${l}): "${n}" ${n.length}/30, "${d}" ${d.length}/45`); }

// bara läsning: köpens versioner och deras läge (en ändring i ett godkänt köp ger en ny version att granska)
async function versioner() { for (const iap of await befintliga()) { const v = await alla(`/v2/inAppPurchases/${iap.id}/versions?limit=20`).catch((e) => [{ attributes: { state: 'FEL ' + e.status } }]); console.log(iap.attributes.productId, iap.attributes.state, v.map((x) => x.attributes.state + (x.attributes.versionString ? ' ' + x.attributes.versionString : '')).join(' | ')); } }
const befintliga = () => alla(`/v1/apps/${APP}/inAppPurchasesV2?limit=200`);
async function status(iap) {
  const id = iap.id;
  const loc = await alla(`/v2/inAppPurchases/${id}/inAppPurchaseLocalizations?limit=50`);
  const sched = await tyst404(call('GET', `/v2/inAppPurchases/${id}/iapPriceSchedule`));
  const avail = await tyst404(call('GET', `/v2/inAppPurchases/${id}/inAppPurchaseAvailability`));
  const bild = await tyst404(call('GET', `/v2/inAppPurchases/${id}/appStoreReviewScreenshot`));
  let pris = '–', lander = '–';
  if (sched?.data) {
    const mp = await call('GET', `/v1/inAppPurchasePriceSchedules/${sched.data.id}/manualPrices?include=inAppPurchasePricePoint&limit=5`);
    const bas = await tyst404(call('GET', `/v1/inAppPurchasePriceSchedules/${sched.data.id}/baseTerritory`));
    const pp = (mp.included || []).find((x) => x.type === 'inAppPurchasePricePoints');
    pris = `${pp?.attributes?.customerPrice ?? 'satt'} (${bas?.data?.id || '?'})`;
  }
  if (avail?.data) {
    const t = await alla(`/v1/inAppPurchaseAvailabilities/${avail.data.id}/availableTerritories?limit=200`);
    lander = t.length + (avail.data.attributes.availableInNewTerritories ? '+nya' : '') + (t.some((x) => x.id === 'CHN') ? ' MED KINA' : ' utan Kina');
  }
  return { sku: iap.attributes.productId, namn: iap.attributes.name, typ: iap.attributes.inAppPurchaseType, state: iap.attributes.state, sprak: loc.map((l) => l.attributes.locale).sort().join(' ') || '–', pris, lander, bild: bild?.data ? (bild.data.attributes.assetDeliveryState?.state || 'finns') : '–', note: iap.attributes.reviewNote ? 'ja' : '–', id };
}

// Laddar upp en granskningsbild (jpg/png) till en produkt och väntar på Apples besked (COMPLETE eller FAILED + fel).
async function laddaUppBild(id, fil) {
  const buf = fs.readFileSync(fil), fileName = fil.split('/').pop();
  const r = await call('POST', '/v1/inAppPurchaseAppStoreReviewScreenshots', { data: { type: 'inAppPurchaseAppStoreReviewScreenshots', attributes: { fileName, fileSize: buf.length }, relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id } } } } });
  for (const op of r.data.attributes.uploadOperations) {
    const h = {}; for (const x of op.requestHeaders) h[x.name] = x.value;
    const u = await fetch(op.url, { method: op.method, headers: h, body: buf.subarray(op.offset, op.offset + op.length) });
    if (!u.ok) throw new Error(`uppladdningen: ${u.status} ${await u.text()}`);
  }
  await call('PATCH', `/v1/inAppPurchaseAppStoreReviewScreenshots/${r.data.id}`, { data: { type: 'inAppPurchaseAppStoreReviewScreenshots', id: r.data.id, attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') } } });
  for (let i = 0; i < 20; i++) {
    await new Promise((res) => setTimeout(res, 3000));
    const j = await call('GET', `/v1/inAppPurchaseAppStoreReviewScreenshots/${r.data.id}`);
    const st = j.data.attributes.assetDeliveryState;
    if (st?.state === 'COMPLETE') return `COMPLETE (${fileName})`;
    if (st?.state === 'FAILED') return `FAILED ${JSON.stringify(st.errors)} (${fileName})`;
  }
  return 'väntar fortfarande';
}

const cmd = process.argv[2] || 'lista';
if (cmd === 'bild') {   // node asc-iap.mjs bild <fil> [del av produkt-ID] – byter ut (misslyckad) granskningsbild
  const fil = process.argv[3], filt = process.argv[4] || '';
  for (const iap of (await befintliga()).filter((x) => x.attributes.productId.includes(filt))) {
    const bild = await tyst404(call('GET', `/v2/inAppPurchases/${iap.id}/appStoreReviewScreenshot`));
    if (bild?.data) { await call('DELETE', `/v1/inAppPurchaseAppStoreReviewScreenshots/${bild.data.id}`); console.log(`- gammal bild borttagen (${bild.data.attributes.assetDeliveryState?.state})`); }
    console.log(iap.attributes.productId, await laddaUppBild(iap.id, fil));
  }
}
if (cmd === 'versioner') { await versioner(); }
if (cmd === 'noter') {   // node tools/asc-iap.mjs noter – skriver REVIEW som Review Notes på alla köp (även befintliga)
  for (const iap of await befintliga()) {
    await call('PATCH', `/v2/inAppPurchases/${iap.id}`, { data: { type: 'inAppPurchases', id: iap.id, attributes: { reviewNote: REVIEW } } });
    console.log(`~ Review Notes: ${iap.attributes.productId}`);
  }
}
if (cmd === 'lista') {
  const list = await befintliga();
  for (const iap of list) console.log(await status(iap));
  if (!list.length) console.log('(inga produkter än)');
}
if (cmd === 'prispunkter') {
  const list = await befintliga();
  if (!list.length) throw new Error('ingen produkt att läsa prispunkter för');
  const pts = await alla(`/v2/inAppPurchases/${list[0].id}/pricePoints?filter[territory]=SWE&limit=200`);
  const pr = pts.map((p) => +p.attributes.customerPrice).sort((a, b) => a - b);
  console.log(`${pr.length} prispunkter i SEK för ${list[0].attributes.productId}. De under 150 kr:`, pr.filter((x) => x <= 150).join(', '));
}
if (cmd === 'allt') {
  const list = await befintliga();
  const terr = [{ id: 'SWE' }];   // appen finns bara i Sverige
  const png = fs.readFileSync(PNG), md5 = crypto.createHash('md5').update(png).digest('hex');
  for (const P of PRODUKTER) {
    let iap = list.find((x) => x.attributes.productId === P.sku);
    if (!iap) {
      const j = await call('POST', '/v2/inAppPurchases', { data: { type: 'inAppPurchases', attributes: { name: P.namn, productId: P.sku, inAppPurchaseType: P.typ, reviewNote: P.review || REVIEW }, relationships: { app: { data: { type: 'apps', id: APP } } } } });
      iap = j.data; console.log(`+ skapad: ${P.sku} (${iap.id})`);
    } else if (!iap.attributes.reviewNote) {   // (det Carl redan fyllt i rörs inte)
      await call('PATCH', `/v2/inAppPurchases/${iap.id}`, { data: { type: 'inAppPurchases', id: iap.id, attributes: { reviewNote: P.review || REVIEW } } });
      console.log(`~ Review Notes: ${P.sku}`);
    }
    const id = iap.id;
    // språken
    const har = await alla(`/v2/inAppPurchases/${id}/inAppPurchaseLocalizations?limit=50`);
    for (const [l, [name, description]] of Object.entries(P.loc)) {
      const locale = LOC[l], fin = har.find((x) => x.attributes.locale === locale);
      if (!fin) { await call('POST', '/v1/inAppPurchaseLocalizations', { data: { type: 'inAppPurchaseLocalizations', attributes: { locale, name, description }, relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id } } } } }); console.log(`  + ${locale}: ${name}`); }
      else if (fin.attributes.name !== name || fin.attributes.description !== description) console.log(`  (${locale} finns redan: "${fin.attributes.name}" / "${fin.attributes.description}" – lämnas)`);
    }
    // priset: Sverige som basland, Apples prispunkt närmast vårt pris
    const sched = await tyst404(call('GET', `/v2/inAppPurchases/${id}/iapPriceSchedule`));
    if (!sched?.data) {
      const pts = await alla(`/v2/inAppPurchases/${id}/pricePoints?filter[territory]=SWE&limit=200`);
      const pt = pts.map((p) => ({ id: p.id, pris: +p.attributes.customerPrice })).sort((a, b) => Math.abs(a.pris - P.pris) - Math.abs(b.pris - P.pris))[0];
      if (!pt) throw new Error(`inga prispunkter för ${P.sku}`);
      await call('POST', '/v1/inAppPurchasePriceSchedules', { data: { type: 'inAppPurchasePriceSchedules', relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id } }, baseTerritory: { data: { type: 'territories', id: 'SWE' } }, manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] } } }, included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null }, relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: pt.id } } } }] });
      console.log(`  + pris ${pt.pris} kr${pt.pris !== P.pris ? ` (närmaste Apple-pris till ${P.pris})` : ''}`);
    }
    // alla länder, även nya
    const avail = await tyst404(call('GET', `/v2/inAppPurchases/${id}/inAppPurchaseAvailability`));
    if (!avail?.data) { await call('POST', '/v1/inAppPurchaseAvailabilities', { data: { type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: false }, relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id } }, availableTerritories: { data: terr.map((t) => ({ type: 'territories', id: t.id })) } } } }); console.log(`  + ${terr.length} länder`); }
    // granskningsbilden
    const bild = await tyst404(call('GET', `/v2/inAppPurchases/${id}/appStoreReviewScreenshot`));
    if (!bild?.data) console.log('  + granskningsbild:', await laddaUppBild(id, P.bild || PNG));
  }
  console.log('--- läget nu:');
  for (const iap of await befintliga()) console.log(await status(iap));
}
