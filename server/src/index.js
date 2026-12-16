// Elprisprognos – servern (Cloudflare Worker + en SQLite-Durable Object + larm varje kvart, gratisnivån).
// Grundregel 5 (servernotiser) och bonus 15 («Vi saknar dig»), 2026-12-15. Appen skickar telefonens pushkod hit när
// någon notis är påslagen, vid start och när elområdet, momsen eller notiserna ändras. Inget konto och inget namn:
// bara pushkoden, elområdet, om priserna visas med moms, om «morgondagens priser» är på, tidszonen och när appen
// senast öppnades. Koder som inte hörts av på 30 dagar glöms.
//
//   POST /token {token, zon, moms, morgon, tz, on, larm}  → sparar koden, sedd = nu; on: false → koden tas bort
//        larm: {under: {s, v} | null, over: {s, v} | null}: s = gränsen i spotpris utan moms (öre), v = som appen visar den
//   POST /av {token}                                → tar bort koden
//   POST /test/plan {nyckel, nu?}                   → vad larmet skulle skicka vid tiden `nu` (skickar inget)
//   POST /test/skicka {nyckel, token, zon?}         → skickar morgondagens pris till en kod, svarar med Apples svar
//   POST /test/stada {nyckel, tokens:[]}            → tar bort testkoder
//   GET  /                                          → {ok, tjanst, koder}
// Notiserna:
//   morgon    «Morgondagens elpriser i SE3»: billigaste och dyraste timmen och snittet, när elprisetjustnu.se har
//             morgondagens priser (13.00–21.00 svensk tid), en gång per dygn och kod med morgon = på.
//   tillbaka  efter 3, 7 och 14 dagar utan att appen öppnats, kl 17–20 i telefonens tid, med morgondagens pris.
//             Sedan tyst. Inte till den som redan får morgon-notisen (den får ändå priserna varje dag).
//   larm      prislarmet (1.9, apprapportens s2): första kvarten av den timme då spotpriset går under eller över
//             gränsen man valt i appen, en gång per timme och kod.
// Hemligheter: APNS_KEY (Apples .p8), TEST_NYCKEL. Variabler: TEAM_ID, APNS_KEY_ID, TOPIC.
import { DurableObject } from 'cloudflare:workers';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const svar = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const TOKEN_RE = /^[0-9a-f]{64,200}$/i;
const ZONER = ['SE1', 'SE2', 'SE3', 'SE4'];
const MIN = 60e3, H = 60 * MIN, DAG = 24 * H;
const TILLBAKA = [3 * DAG, 7 * DAG, 14 * DAG], GLOM = 30 * DAG, LARM = 15 * MIN;
const PRISER = 'https://www.elprisetjustnu.se/api/v1/prices/';

// ---------- tid ----------
const STHLM = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function sthlm(ms) {
  const p = Object.fromEntries(STHLM.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { dag: `${p.year}-${p.month}-${p.day}`, tim: +p.hour, min: +p.minute };
}
const plusDag = (dag, n) => { const d = new Date(`${dag}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const lokalTimme = (nu, tz) => new Date(nu - (tz || 0) * MIN).getUTCHours();   // tz = getTimezoneOffset (minuter)
const hh = (t) => String(t).padStart(2, '0');

// ---------- morgondagens priser (elprisetjustnu.se, kvartspriser → timmar) ----------
async function hamtaDygn(dag, zon) {
  const [y, m, d] = dag.split('-');
  const r = await fetch(`${PRISER}${y}/${m}-${d}_${zon}.json`, { cf: { cacheTtl: 300 } });
  if (!r.ok) return null;
  const rader = await r.json().catch(() => null);
  if (!Array.isArray(rader) || rader.length < 20) return null;
  const tim = new Map();
  for (const x of rader) {
    const t = +String(x.time_start).slice(11, 13);
    if (!tim.has(t)) tim.set(t, []);
    tim.get(t).push(+x.SEK_per_kWh);
  }
  const lista = [...tim].map(([t, v]) => ({ t, p: v.reduce((a, b) => a + b, 0) / v.length }));
  const bil = lista.reduce((a, x) => (x.p < a.p ? x : a)), dyr = lista.reduce((a, x) => (x.p > a.p ? x : a));
  return { dag, zon, bil, dyr, snitt: lista.reduce((a, x) => a + x.p, 0) / lista.length, timmar: lista.map((x) => [x.t, Math.round(x.p * 1e4) / 1e4]) };
}
const ore = (sek, moms) => Math.round(sek * 100 * (moms ? 1.25 : 1));
const momsText = (moms) => (moms ? 'inkl. moms' : 'exkl. moms');
function morgonText(P, moms) {
  return {
    title: `Morgondagens elpriser i ${P.zon}`,
    body: `Billigast kl ${hh(P.bil.t)}–${hh((P.bil.t + 1) % 24)}, ${ore(P.bil.p, moms)} öre. Dyrast kl ${hh(P.dyr.t)}–${hh((P.dyr.t + 1) % 24)}, ${ore(P.dyr.p, moms)} öre. Snitt ${ore(P.snitt, moms)} öre/kWh ${momsText(moms)}.`,
  };
}
function tillbakaText(P, moms, zon) {
  if (!P) return { title: 'Elprisprognos', body: `Se elpriset i ${zon} de närmaste tio dygnen och när det är billigast att tvätta och ladda.` };
  return {
    title: `Elpriset imorgon i ${zon}`,
    body: `Snitt ${ore(P.snitt, moms)} öre/kWh, billigast kl ${hh(P.bil.t)}–${hh((P.bil.t + 1) % 24)} (${ore(P.bil.p, moms)} öre). Öppna appen så planeras veckans notiser.`,
  };
}

// ---------- APNs (samma upplägg som Toy Tycoon, Santa Surfer och Earn Your Time) ----------
let jwt = null, jwtT = 0;
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function apnsJwt(env) {
  const s = Math.floor(Date.now() / 1000);
  if (jwt && s - jwtT < 50 * 60) return jwt;
  const pem = String(env.APNS_KEY || '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const h = enc({ alg: 'ES256', kid: env.APNS_KEY_ID }), k = enc({ iss: env.TEAM_ID, iat: s });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${h}.${k}`));
  jwt = `${h}.${k}.${b64u(sig)}`; jwtT = s;
  return jwt;
}
async function skickaPush(env, token, { title, body }, typ) {
  if (!env.APNS_KEY) return { status: 0, reason: 'ingen APNS_KEY' };
  const r = await fetch(`https://api.push.apple.com/3/device/${token}`, {
    method: 'POST',
    headers: {
      authorization: `bearer ${await apnsJwt(env)}`, 'apns-topic': env.TOPIC, 'apns-push-type': 'alert', 'apns-priority': '5',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 6 * 3600), 'apns-collapse-id': typ, 'content-type': 'application/json',
    },
    body: JSON.stringify({ aps: { alert: { title, body }, sound: 'default' }, typ }),
  });
  if (r.status === 200) return { status: 200 };
  const f = await r.json().catch(() => ({}));
  return { status: r.status, reason: f.reason || '' };
}
const borta = (r) => r.status === 410 || /BadDeviceToken|DeviceTokenNotForTopic|Unregistered/.test(r.reason || '');

const hubOf = (env) => env.HUB.get(env.HUB.idFromName('hub'));

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method === 'GET' && url.pathname === '/') return svar({ ok: true, tjanst: 'Elprisprognos', koder: await hubOf(env).antal() });
    if (req.method !== 'POST') return svar({ ok: false, fel: 'bara POST' }, 405);
    let d;
    try { d = await req.json(); } catch { return svar({ ok: false, fel: 'trasig JSON' }, 400); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return svar({ ok: false, fel: 'trasig JSON' }, 400);
    const hub = hubOf(env);
    if (url.pathname.startsWith('/test/')) {
      if (!env.TEST_NYCKEL || String(d.nyckel || '') !== env.TEST_NYCKEL) return svar({ ok: false, fel: 'fel nyckel' }, 403);
      if (url.pathname === '/test/plan') return svar({ ok: true, plan: await hub.runda(+d.nu || Date.now(), true) });
      if (url.pathname === '/test/skicka') {
        const tok = String(d.token || '');
        if (!TOKEN_RE.test(tok)) return svar({ ok: false, fel: 'token' }, 400);
        const zon = ZONER.includes(d.zon) ? d.zon : 'SE3';
        const P = await hamtaDygn(plusDag(sthlm(Date.now()).dag, 1), zon) || await hamtaDygn(sthlm(Date.now()).dag, zon);
        return svar({ ok: true, apple: await skickaPush(env, tok, P ? morgonText(P, true) : tillbakaText(null, true, zon), 'test') });
      }
      if (url.pathname === '/test/stada') return svar({ ok: true, borttagna: await hub.glom((Array.isArray(d.tokens) ? d.tokens : []).map(String).filter((t) => TOKEN_RE.test(t))) });
      return svar({ ok: false, fel: 'okänd adress' }, 404);
    }
    const token = String(d.token || '');
    if (!TOKEN_RE.test(token)) return svar({ ok: false, fel: 'token' }, 400);
    if (url.pathname === '/token') {
      if (d.on === false) { await hub.glom([token]); return svar({ ok: true, av: true }); }
      const zon = ZONER.includes(d.zon) ? d.zon : 'SE3';
      const tz = Math.max(-840, Math.min(720, Math.round(+d.tz || 0)));
      const gr = (x) => (x && Number.isFinite(+x.s) && Math.abs(+x.s) < 5000 ? { s: +x.s, v: Math.round(+x.v) || 0 } : null);
      await hub.spara(token, zon, d.moms ? 1 : 0, d.morgon ? 1 : 0, tz, Date.now(), gr(d.larm?.under), gr(d.larm?.over));
      return svar({ ok: true });
    }
    if (url.pathname === '/av') { await hub.glom([token]); return svar({ ok: true }); }
    return svar({ ok: false, fel: 'okänd adress' }, 404);
  },
};

// ---------- Hubben: pushkoderna och morgondagens priser i SQLite ----------
// koder  token, zon, moms, morgon, tz (minuter), sedd (ms), morgon_dag (senaste dygnet morgon-notisen gällde),
//        steg (antal tillbaka-notiser sedan appen senast öppnades)
// priser dag, zon, json (hela dygnets sammanfattning)
export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS koder (token TEXT PRIMARY KEY, zon TEXT NOT NULL, moms INTEGER NOT NULL, morgon INTEGER NOT NULL,
        tz INTEGER NOT NULL, sedd INTEGER NOT NULL, morgon_dag TEXT, steg INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS priser (dag TEXT NOT NULL, zon TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (dag, zon));`);
    // prislarmet (1.9): gränserna i öre spotpris utan moms, som appen visar dem, och timmen det senast skickades
    for (const k of ['larm_u REAL', 'larm_o REAL', 'larm_uv INTEGER', 'larm_ov INTEGER', 'larm_sist TEXT']) {
      try { this.sql.exec(`ALTER TABLE koder ADD COLUMN ${k}`); } catch { /* finns redan */ }
    }
  }
  async alarm() {
    try { await this.runda(Date.now(), false); }
    finally { if (this.antal() > 0) await this.ctx.storage.setAlarm(Date.now() + LARM); }
  }
  antal() { return this.sql.exec('SELECT COUNT(*) AS n FROM koder').one().n; }
  async spara(token, zon, moms, morgon, tz, nu, under = null, over = null) {
    // Kontots fem gratis cron-triggers är slut (Cloudflare 10072): hubben väcker sig själv med ett larm varje kvart.
    if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now() + LARM);
    this.sql.exec(`INSERT INTO koder (token, zon, moms, morgon, tz, sedd, steg, larm_u, larm_o, larm_uv, larm_ov) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
      ON CONFLICT(token) DO UPDATE SET zon = excluded.zon, moms = excluded.moms, morgon = excluded.morgon, tz = excluded.tz, sedd = excluded.sedd, steg = 0,
        larm_u = excluded.larm_u, larm_o = excluded.larm_o, larm_uv = excluded.larm_uv, larm_ov = excluded.larm_ov`,
    token, zon, moms, morgon, tz, nu, under?.s ?? null, over?.s ?? null, under?.v ?? null, over?.v ?? null);
  }
  glom(tokens) { let n = 0; for (const t of tokens) n += this.sql.exec('DELETE FROM koder WHERE token = ?', t).rowsWritten; return n; }
  // morgondagens priser för ett elområde: ur tabellen, annars från elprisetjustnu.se (bara 13–21 svensk tid)
  async pris(dag, zon, hamtaNu) {
    const rad = this.sql.exec('SELECT json FROM priser WHERE dag = ? AND zon = ?', dag, zon).toArray()[0];
    if (rad) return JSON.parse(rad.json);
    if (!hamtaNu) return null;
    const P = await hamtaDygn(dag, zon).catch(() => null);
    if (P) this.sql.exec('INSERT OR REPLACE INTO priser (dag, zon, json) VALUES (?, ?, ?)', dag, zon, JSON.stringify(P));
    return P;
  }
  // ett dygns timpriser [[t, kr], …] för larmet: ur tabellen om de finns där, annars hämtas de (alltid, även dagens)
  async timmar(dag, zon) {
    const rad = this.sql.exec('SELECT json FROM priser WHERE dag = ? AND zon = ?', dag, zon).toArray()[0];
    const J = rad ? JSON.parse(rad.json) : null;
    if (J?.timmar) return J.timmar;
    const P = await hamtaDygn(dag, zon).catch(() => null);
    if (P) this.sql.exec('INSERT OR REPLACE INTO priser (dag, zon, json) VALUES (?, ?, ?)', dag, zon, JSON.stringify(P));
    return P?.timmar || null;
  }
  // en runda: vilka som ska ha en notis nu. torr = bara räkna (för /test/plan)
  async runda(nu, torr) {
    const S = sthlm(nu), imorgon = plusDag(S.dag, 1);
    if (!torr) {
      this.sql.exec('DELETE FROM koder WHERE sedd < ?', nu - GLOM);
      this.sql.exec('DELETE FROM priser WHERE dag < ?', plusDag(S.dag, -2));
    }
    const prisTid = S.tim >= 13 && S.tim < 21;
    const P = {};
    for (const z of ZONER) P[z] = await this.pris(imorgon, z, prisTid);
    const ut = [];
    // morgondagens priser
    if (prisTid) {
      for (const r of this.sql.exec('SELECT token, zon, moms FROM koder WHERE morgon = 1 AND (morgon_dag IS NULL OR morgon_dag < ?) LIMIT 2000', imorgon).toArray()) {
        if (P[r.zon]) ut.push({ token: r.token, typ: 'morgon', text: morgonText(P[r.zon], r.moms) });
      }
    }
    // vi saknar dig: 3, 7 och 14 dagar utan appen, kl 17–20 hos telefonen
    for (const r of this.sql.exec('SELECT token, zon, moms, tz, sedd, steg FROM koder WHERE morgon = 0 AND steg < 3 AND sedd < ? LIMIT 2000', nu - TILLBAKA[0]).toArray()) {
      if (nu - r.sedd < TILLBAKA[r.steg]) continue;
      const h = lokalTimme(nu, r.tz);
      if (h < 17 || h >= 20) continue;
      // steg = hur många gränser som passerats, så att en lång tystnad ger en notis och inte flera i rad
      ut.push({ token: r.token, typ: 'tillbaka', steg: TILLBAKA.filter((g) => nu - r.sedd >= g).length, text: tillbakaText(P[r.zon], r.moms, r.zon) });
    }
    // prislarmet: timmen då spotpriset går under eller över gränsen (jämfört med timmen före), en gång per timme
    try {   // ett fel i larmet får aldrig stoppa morgon- och tillbaka-notiserna
    const larmKoder = this.sql.exec('SELECT token, zon, larm_u, larm_o, larm_uv, larm_ov, larm_sist FROM koder WHERE larm_u IS NOT NULL OR larm_o IS NOT NULL LIMIT 2000').toArray();
    if (larmKoder.length) {
      const nyckel = `${S.dag}T${hh(S.tim)}`, T = {}, F = {};
      for (const z of new Set(larmKoder.map((r) => r.zon))) {
        T[z] = await this.timmar(S.dag, z);
        F[z] = S.tim > 0 ? T[z] : await this.timmar(plusDag(S.dag, -1), z);
      }
      for (const r of larmKoder) {
        if (r.larm_sist === nyckel) continue;
        const p = T[r.zon]?.find((x) => x[0] === S.tim)?.[1], f = F[r.zon]?.find((x) => x[0] === (S.tim + 23) % 24)?.[1];
        if (p == null || f == null) continue;
        const nar = `I ${r.zon} kl ${hh(S.tim)}–${hh((S.tim + 1) % 24)}.`;
        if (r.larm_u != null && f * 100 >= r.larm_u && p * 100 < r.larm_u) ut.push({ token: r.token, typ: 'larm', nyckel, text: { title: `Elpriset är under ${r.larm_uv} öre nu`, body: `${nar} Dags för tvätt, disk eller laddning.` } });
        else if (r.larm_o != null && f * 100 <= r.larm_o && p * 100 > r.larm_o) ut.push({ token: r.token, typ: 'larm', nyckel, text: { title: `Elpriset är över ${r.larm_ov} öre nu`, body: `${nar} Vänta med det som drar mycket el om du kan.` } });
      }
    }
    } catch (e) { console.warn('larm:', e?.message || e); }
    if (torr) return ut.map((u) => ({ token: u.token.slice(0, 8) + '…', typ: u.typ, ...u.text }));
    const res = await Promise.all(ut.map((u) => skickaPush(this.env, u.token, u.text, u.typ).catch((e) => ({ status: 0, reason: String(e) }))));
    ut.forEach((u, i) => {
      if (res[i].status === 200) {
        if (u.typ === 'morgon') this.sql.exec('UPDATE koder SET morgon_dag = ? WHERE token = ?', imorgon, u.token);
        else if (u.typ === 'larm') this.sql.exec('UPDATE koder SET larm_sist = ? WHERE token = ?', u.nyckel, u.token);
        else this.sql.exec('UPDATE koder SET steg = ? WHERE token = ?', u.steg, u.token);
      } else if (borta(res[i])) this.glom([u.token]);
    });
    return { skickade: res.filter((r) => r.status === 200).length, fel: res.filter((r) => r.status !== 200).length };
  }
}
