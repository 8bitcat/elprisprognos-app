// Händelser i App Store (In-App Events) för Elprisprognos via API (kopia av imperium/app/tools/asc-event.mjs 2026-12-15,
// bonus 11). Händelsen syns på produktsidan och i sökresultaten. Nyckeln (94H7H2CY53) läses bara för att signera anropen.
//   node tools/asc-event.mjs lage                  händelserna och deras läge
//   node tools/asc-event.mjs skapa [id]            skapa/uppdatera händelsen, texten och tiderna
//   node tools/asc-event.mjs bilder <id> <mapp>    eventkortet (kort.jpg, 1920×1080) och detaljsidan (sida.jpg, 1080×1920)
//   node tools/asc-event.mjs skicka <id>           skicka händelsen till App Review
// Bilderna: store/event/<id>/ (bild.html + snap.mjs, appbilden med appbild.mjs).
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const ISS = '08e19ca3-bbeb-4a09-8096-06f1e3eb6e4b', KID = '94H7H2CY53', APP = '6842198520';
const key = fs.readFileSync('C:/Users/palss/Downloads/AuthKey_94H7H2CY53.p8', 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt() {
  const n = Math.floor(Date.now() / 1000);
  const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: n, exp: n + 1200, aud: 'appstoreconnect-v1' });
  return `${h}.${p}.${crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
const API = 'https://api.appstoreconnect.apple.com';
async function call(method, p, body) {
  const r = await fetch(p.startsWith('http') ? p : API + p, { method, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text();
  let j = null; try { j = JSON.parse(txt); } catch { /* tomt */ }
  if (!r.ok) { const e = new Error(`${method} ${p} → ${r.status}: ${txt.slice(0, 900)}`); e.status = r.status; throw e; }
  return j;
}
const get = (p) => call('GET', p);
async function alla(p) { const out = []; let next = p; while (next) { const j = await get(next); out.push(...(j.data || [])); next = j.links?.next || null; } return out; }
const steg = async (namn, fn) => { try { const r = await fn(); console.log(`✓ ${namn}${r ? ' – ' + r : ''}`); } catch (e) { console.log(`✗ ${namn}\n  ${e.message}`); process.exitCode = 1; } };

// appens språk i App Store Connect (es-MX har samma texter som es-ES)
const LOC = { sv: 'sv', en: 'en-US', es: 'es-ES', mx: 'es-MX', de: 'de-DE', fr: 'fr-FR', pl: 'pl', it: 'it', pt: 'pt-BR', nl: 'nl-NL', nb: 'no', da: 'da', id: 'id', tr: 'tr', vi: 'vi', ar: 'ar-SA' };
// text per språk: [namn ≤30, kort ≤50, lång ≤120] – Apple tillåter inga emojier
const ES = ['El presupuesto del Estado', 'Fija el presupuesto y las penas de tu país', 'Decide cuánto reciben escuelas, policía, defensa e investigación, lanza obras y elige la pena de 19 delitos.'];
const JUL_ES = ['La tregua de Navidad', 'Doce regalos y una misión navideña cada día', 'Abre un regalo cada día del 20 al 31 de diciembre, cumple la misión del día y gana los cofres en Navidad y Año Nuevo.'];
const VENUS_ES = ['Venus se abre', 'Un mundo nuevo y la especie más fuerte', 'Aterriza en Venus, toma 322 territorios reales del mapa de la NASA, derroca a la Corte de Vesper y halla doce reliquias.'];
export const EVENTS = {
  // Julens elpris (bonus 11, 2026-12-15): händelsen i appen (src/app.js ritaJul, innehåll 1.7.0) – dagens uppdrag, en lucka
  // per dag och dagens gåva (hela prognosen till midnatt). Djuplänken elprisprognos:// finns från 1.3 (Info.plist) och öppnar appen; kortet ligger
  // överst i appen under hela händelsen. Syns från 17 dec, pågår 20 dec 00:00 till 6 jan 24:00 svensk tid.
  jul: {
    ref: 'Julens elpris 2026', lank: 'elprisprognos://jul', badge: 'SPECIAL_EVENT', purpose: 'APPROPRIATE_FOR_ALL_USERS', priority: 'HIGH',
    publish: '2026-12-17T08:00:00Z', start: '2026-12-19T23:00:00Z', slut: '2027-01-06T23:00:00Z',
    text: {
      sv: ['Julens elpris', 'Ett uppdrag och en julgåva varje dag', 'Gör dagens uppdrag, öppna en lucka och se hela elprisprognosen tio dygn framåt gratis till midnatt.'],
    },
  },
  // Händelserna efter jul (apprapportens s8, innehåll 1.9.0): samma mekanik med egna uppdrag och färgteman, src/app.js
  // HANDELSER. Apple visar händelsen högst 14 dagar före start. Bilderna: node store/event/gor.mjs kyla|sportlov.
  kyla: {
    ref: 'Vinterns kallaste veckor 2027', lank: 'elprisprognos://handelse', badge: 'CHALLENGE', purpose: 'APPROPRIATE_FOR_ALL_USERS', priority: 'NORMAL',
    publish: '2027-01-04T08:00:00Z', start: '2027-01-17T23:00:00Z', slut: '2027-01-31T23:00:00Z',
    text: {
      sv: ['Vinterns kallaste veckor', 'Ett uppdrag och en gåva varje dag i kylan', 'Gör dagens uppdrag när kylan pressar elpriset, öppna en lucka och se hela prognosen tio dygn framåt till midnatt.'],
    },
  },
  sportlov: {
    ref: 'Sportlovselen 2027', lank: 'elprisprognos://handelse', badge: 'CHALLENGE', purpose: 'APPROPRIATE_FOR_ALL_USERS', priority: 'NORMAL',
    publish: '2027-02-01T08:00:00Z', start: '2027-02-14T23:00:00Z', slut: '2027-03-07T23:00:00Z',
    text: {
      sv: ['Sportlovselen', 'Bastu, elbil och stugan: ett uppdrag om dagen', 'Planera bastun och elbilsladdningen på sportlovet. Gör dagens uppdrag och se hela prognosen tio dygn fram till midnatt.'],
    },
  },
};
// inga emojier (Apple) och högst 31 dagar
for (const [id, E] of Object.entries(EVENTS)) {
  if (/\p{Extended_Pictographic}/u.test(JSON.stringify(E.text))) throw new Error(`${id}: emojier i texten`);
  if ((new Date(E.slut) - new Date(E.start)) / 864e5 > 31) throw new Error(`${id}: längre än 31 dagar`);
}
for (const [id, E] of Object.entries(EVENTS)) for (const [l, [n, k, lang]] of Object.entries(E.text)) {
  if ([...n].length > 30 || [...k].length > 50 || [...lang].length > 120) throw new Error(`${id} ${l}: ${[...n].length}/30 ${[...k].length}/50 ${[...lang].length}/120`);
}

const finns = async () => alla(`/v1/apps/${APP}/appEvents?limit=50`);
const [, , cmd, a1, a2] = process.argv;
if (cmd === 'lage') {
  for (const e of await finns()) {
    console.log(e.id, e.attributes.referenceName, e.attributes.eventState, e.attributes.badge);
    // bildernas läge per språk (COMPLETE = klar hos Apple)
    const lage = {};
    for (const l of await alla(`/v1/appEvents/${e.id}/localizations?limit=50`)) {
      for (const s of await alla(`/v1/appEventLocalizations/${l.id}/appEventScreenshots?limit=10`)) {
        const k = `${s.attributes.appEventAssetType} ${s.attributes.assetDeliveryState?.state}`;
        (lage[k] ||= []).push(l.attributes.locale);
      }
    }
    for (const [k, v] of Object.entries(lage)) console.log(`  ${k}: ${v.length} (${v.join(' ')})`);
  }
}
if (cmd === 'skapa') {
  // bara länderna där appen finns (Kina m.fl. är otillgängliga och ska inte få händelsen heller)
  const tillg = (await get(`/v1/apps/${APP}/appAvailabilityV2`)).data;
  const terr = (await alla(`/v2/appAvailabilities/${tillg.id}/territoryAvailabilities?limit=200&include=territory`))
    .filter((t) => t.attributes.available).map((t) => t.relationships?.territory?.data?.id).filter(Boolean);
  if (terr.length < 1) throw new Error('inga länder – kolla tillgängligheten');   // Elprisprognos säljs bara i Sverige
  console.log(`länder: ${terr.length}${terr.includes('CHN') ? ' (MED Kina)' : ' (utan Kina)'}`);
  const har = await finns();
  if (a1 && !EVENTS[a1]) throw new Error(`okänd händelse: ${a1}`);
  for (const [id, E] of Object.entries(EVENTS).filter(([id]) => !a1 || id === a1)) {
    let ev = har.find((x) => x.attributes.referenceName === E.ref);
    const attrs = { referenceName: E.ref, ...(E.lank ? { deepLink: E.lank } : {}), badge: E.badge, primaryLocale: 'sv', priority: E.priority, purpose: E.purpose, purchaseRequirement: 'NO_COST_ASSOCIATED',
      territorySchedules: [{ territories: terr, publishStart: E.publish, eventStart: E.start, eventEnd: E.slut }] };
    await steg(`händelse ${id}`, async () => {
      if (ev) { await call('PATCH', `/v1/appEvents/${ev.id}`, { data: { type: 'appEvents', id: ev.id, attributes: attrs } }); return `uppdaterad ${ev.id}`; }
      ev = (await call('POST', '/v1/appEvents', { data: { type: 'appEvents', attributes: attrs, relationships: { app: { data: { type: 'apps', id: APP } } } } })).data;
      return `skapad ${ev.id}`;
    });
    if (!ev) continue;
    const lok = await alla(`/v1/appEvents/${ev.id}/localizations?limit=50`);
    for (const [l, [name, shortDescription, longDescription]] of Object.entries(E.text)) {
      const locale = LOC[l], f = lok.find((x) => x.attributes.locale === locale);
      await steg(`  ${id} ${locale}`, async () => {
        if (f) { await call('PATCH', `/v1/appEventLocalizations/${f.id}`, { data: { type: 'appEventLocalizations', id: f.id, attributes: { name, shortDescription, longDescription } } }); return 'uppdaterad'; }
        await call('POST', '/v1/appEventLocalizations', { data: { type: 'appEventLocalizations', attributes: { locale, name, shortDescription, longDescription }, relationships: { appEvent: { data: { type: 'appEvents', id: ev.id } } } } });
        return 'ny';
      });
    }
  }
}
if (cmd === 'bilder') {
  const E = EVENTS[a1], mapp = a2;
  const ev = (await finns()).find((x) => x.attributes.referenceName === E?.ref);
  if (!ev) throw new Error('händelsen finns inte – kör skapa först');
  const lok = await alla(`/v1/appEvents/${ev.id}/localizations?limit=50`);
  for (const l of lok) {
    for (const [typ, fil] of [['EVENT_CARD', 'kort.jpg'], ['EVENT_DETAILS_PAGE', 'sida.jpg']]) {
      const loc = l.attributes.locale, egen = path.join(mapp, loc, fil), fall = path.join(mapp, fil);
      const f = fs.existsSync(egen) ? egen : fall;
      await steg(`  ${a1} ${loc} ${typ}`, async () => {
        const gamla = await alla(`/v1/appEventLocalizations/${l.id}/appEventScreenshots?limit=10`);
        for (const g of gamla.filter((x) => x.attributes.appEventAssetType === typ)) await call('DELETE', `/v1/appEventScreenshots/${g.id}`);
        const buf = fs.readFileSync(f);
        const res = (await call('POST', '/v1/appEventScreenshots', { data: { type: 'appEventScreenshots', attributes: { fileName: path.basename(f), fileSize: buf.length, appEventAssetType: typ }, relationships: { appEventLocalization: { data: { type: 'appEventLocalizations', id: l.id } } } } })).data;
        for (const op of res.attributes.uploadOperations) {
          const h = Object.fromEntries(op.requestHeaders.map((x) => [x.name, x.value]));
          const r = await fetch(op.url, { method: op.method, headers: h, body: buf.subarray(op.offset, op.offset + op.length) });
          if (!r.ok) throw new Error(`uppladdning ${r.status}`);
        }
        await call('PATCH', `/v1/appEventScreenshots/${res.id}`, { data: { type: 'appEventScreenshots', id: res.id, attributes: { uploaded: true } } });
        return path.relative(mapp, f);
      });
    }
  }
}
if (cmd === 'skicka') {
  const E = EVENTS[a1];
  const ev = (await finns()).find((x) => x.attributes.referenceName === E?.ref);
  if (!ev) throw new Error('händelsen finns inte');
  await steg(`${a1} → App Review`, async () => {
    // ett osänt utkast som redan har händelsen (ett tidigare försök stoppades, t.ex. av MAX_IN_REVIEW_SUBMISSIONS):
    // skicka det i stället för att skapa ett nytt (annars ITEM_PART_OF_ANOTHER_SUBMISSION, 1.6 12-14)
    const utkast = (await alla(`/v1/reviewSubmissions?filter[app]=${APP}&filter[platform]=IOS&limit=50`)).filter((r) => r.attributes.state === 'READY_FOR_REVIEW');
    for (const r of utkast) {
      const items = await alla(`/v1/reviewSubmissions/${r.id}/items?include=appEvent&limit=50`);
      if (items.some((i) => i.relationships?.appEvent?.data?.id === ev.id)) {
        await call('PATCH', `/v1/reviewSubmissions/${r.id}`, { data: { type: 'reviewSubmissions', id: r.id, attributes: { submitted: true } } });
        return `inskickad (${r.id}, utkastet från förra försöket)`;
      }
    }
    const sub = await call('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: { data: { type: 'apps', id: APP } } } } });
    await call('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.data.id } }, appEvent: { data: { type: 'appEvents', id: ev.id } } } } });
    await call('PATCH', `/v1/reviewSubmissions/${sub.data.id}`, { data: { type: 'reviewSubmissions', id: sub.data.id, attributes: { submitted: true } } });
    return `inskickad (${sub.data.id})`;
  });
}
