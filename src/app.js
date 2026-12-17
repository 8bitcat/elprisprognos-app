// Elprisprognos – iPhone-appen. Läser den öppna prognosen (8bitcat.github.io/elprisprognos/api/v1/SE3) och dagens
// och morgondagens riktiga priser för alla fyra elområden (elprisetjustnu.se), och visar:
//   • HUVUDET överst (står still): elområde SE1–SE4, med/utan moms och priset just nu i en kompakt rad
//     (Carl 2026-12-04: «ta bort gauge … krympa ner den», «lägg in SE1 SE2 osv … som en liten knapp», samma med moms)
//   • INGEN REKLAM SOM VISAS AV SIG SJÄLV (Carl 2026-12-03, efter Apples andra avvisning om spårningsfrågan). Från 1.2
//     kan man själv välja en belöningsannons som låser upp hela prognosen i 12 timmar (Carl 12-07) – se «belöningsannonsen».
//   • ÖVERSIKTEN först: stapeldiagram 7 dygn framåt (eller alla dygn prognosen räcker), klara priser fyllda och
//     prognosen ljusare och märkt (Carl 12-04: «vi vill gärna se 7 dagar framåt direkt … så man ser att det är prognos»)
//   • dag för dag, bästa tid att köra (Idag/Imorgon/Om 2 dagar) och ett kort om prognosen och hur säker den är.
// Prognosen hämtas per elområde (…/api/v1/<SEn>/); saknas den för ett område visas de klara priserna.
// Allt sparas i telefonen (localStorage), så att appen visar senaste läget även utan nät.
(() => {
  'use strict';
  const CFG = window.ELPRIS || {};
  const $ = (s) => document.querySelector(s);
  const TZ = 'Europe/Stockholm';
  const NS = 'http://www.w3.org/2000/svg';
  const ZONER = ['SE1', 'SE2', 'SE3', 'SE4'];
  const PROGNOSZON = 'SE3';
  const ZONNAMN = {
    SE1: 'elområde 1 (Luleå, norra Sverige)', SE2: 'elområde 2 (Sundsvall, norra Mellansverige)',
    SE3: 'elområde 3 (Stockholm, Göteborg, Mellansverige)', SE4: 'elområde 4 (Malmö, södra Sverige)',
  };

  // ---------- tid (alltid svensk tid, oavsett telefonens tidszon) ----------
  const delar = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function sthlm(d = new Date()) {
    const p = Object.fromEntries(delar.formatToParts(d).map((x) => [x.type, x.value]));
    return { dag: `${p.year}-${p.month}-${p.day}`, tim: +p.hour, min: +p.minute };
  }
  const plusDag = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const veckodag = new Intl.DateTimeFormat('sv-SE', { weekday: 'short', timeZone: TZ });
  const datum = new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'short', timeZone: TZ });
  const middag = (d) => new Date(d + 'T12:00:00+01:00');
  // kl h:m svensk tid dag d som Date (rätt även vid sommartid)
  function klockan(d, h, m = 0) {
    const gissa = Date.parse(`${d}T${hh(h)}:${hh(m)}:00Z`), s0 = sthlm(new Date(gissa));
    const diff = (Date.parse(`${s0.dag}T${hh(s0.tim)}:${hh(s0.min)}:00Z`) - gissa) / 6e4;
    return new Date(gissa - diff * 6e4);
  }
  const vd = (d) => veckodag.format(middag(d)).replace('.', '');
  const stor = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const dagarFram = (d) => Math.round((Date.parse(d + 'T12:00:00Z') - Date.parse(sthlm().dag + 'T12:00:00Z')) / 864e5);
  // «Idag», «Imorgon», «Om 2 dagar (lör)» – Carl 12-04: «lör 23:00 säger inte så mycket, skriv idag, imorgon, om 2 dagar»
  function dagOrd(d, veckodagen = true) {
    const k = dagarFram(d);
    if (k === 0) return 'Idag';
    if (k === 1) return 'Imorgon';
    if (k < 0) return stor(vd(d));
    return veckodagen ? `Om ${k} dagar (${vd(d)})` : `Om ${k} dagar`;
  }
  const hh = (t) => String(t).padStart(2, '0');
  const MAN = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

  // ---------- inställningar och lagring ----------
  const las = (k, d) => { try { const v = localStorage.getItem('elpris.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const spara = (k, v) => { try { localStorage.setItem('elpris.' + k, JSON.stringify(v)); } catch { /* fullt */ } };
  let moms = las('moms', false);
  let zon = ZONER.includes(las('zon', PROGNOSZON)) ? las('zon', PROGNOSZON) : PROGNOSZON;
  let langd = las('langd', 2);
  // när på dygnet maskinen får gå (Carl 12-04: «välja dagtid 06–20, förmiddag, eftermiddag eller kväll, eller natt»)
  const PERIODER = {
    alla: { namn: 'Hela dygnet', ok: () => true },
    dag: { namn: 'dagtid (06–20)', ok: (t) => t >= 6 && t < 20 },
    fm: { namn: 'förmiddagen (06–12)', ok: (t) => t >= 6 && t < 12 },
    em: { namn: 'eftermiddagen (12–18)', ok: (t) => t >= 12 && t < 18 },
    kvall: { namn: 'kvällen (18–22)', ok: (t) => t >= 18 && t < 22 },
    natt: { namn: 'natten (22–06)', ok: (t) => t >= 22 || t < 6 },
  };
  let period = PERIODER[las('period', 'alla')] ? las('period', 'alla') : 'alla';
  let spann = las('spann', 7);                 // 7 = sju dygn, 0 = alla dygn prognosen räcker
  // Totalpriset (s3, 1.9): spotpris + elavtalets påslag + nätavgift (överföring) + energiskatt, allt med moms. Siffrorna
  // står på elfakturorna; energiskatten är 36 öre/kWh exkl. moms 2026 i större delen av landet. ore() = det man ser
  // (spot, spot med moms eller totalt), oreD() = skillnader och fel (utan de fasta avgifterna), tillSek() = tillbaka.
  const TOT0 = { pa: false, nat: 25, skatt: 36, pas: 5 };
  let total = { ...TOT0, ...(las('total', null) || {}) };
  const totalPa = () => !!total.pa;
  const faktor = () => (moms || totalPa() ? 1.25 : 1);
  const tillagg = () => (totalPa() ? total.nat + total.skatt + total.pas : 0);
  const ore = (sek) => Math.round((sek * 100 + tillagg()) * faktor());
  const oreD = (sek) => Math.round(sek * 100 * faktor());
  const tillSek = (v) => (v / faktor() - tillagg()) / 100;
  const prisSort = () => (totalPa() ? 'totalpris' : moms ? 'spotpris inkl. moms' : 'spotpris exkl. moms');
  const prognosFor = () => D.senaste?.[zon] || null;
  const harPrognos = () => !!prognosFor()?.timmar?.[prognosFor().huvudmodell?.timme]?.length;

  // ---------- data ----------
  // { senaste: { SE1: {…}, … }, traff: { SE1: {…}, … }, priser: { SE1: { 'YYYY-MM-DD': [rader] }, … }, hamtad }
  let D = las('cache3', null) || {};
  try { localStorage.removeItem('elpris.cache'); localStorage.removeItem('elpris.cache2'); } catch { /* ok */ }   // äldre format
  // prognosens API per elområde: …/api/v1/SE3/ → …/api/v1/SE1/ osv. Finns ingen prognos för området (404) visas
  // bara de klara priserna, och den dyker upp av sig själv när filerna publiceras.
  const apiFor = (z) => String(CFG.api || '').replace(/SE\d\/?$/, `${z}/`);
  async function hamta(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  async function hamtaPriser(dag, z) {
    const [y, m, d] = dag.split('-');
    try { return await hamta(`${CFG.priser}${y}/${m}-${d}_${z}.json`); } catch { return null; }
  }
  let hamtar = false;
  async function uppdatera() {
    if (hamtar) return;
    hamtar = true;
    const idag = sthlm().dag, imorgon = plusDag(idag, 1);
    try {
      const [prog, ...p] = await Promise.all([
        Promise.all(ZONER.map((z) => Promise.all([
          hamta(apiFor(z) + 'senaste.json').then(bantaSenaste).catch(() => null),
          hamta(apiFor(z) + 'traffsakerhet.json').then(bantaTraff).catch(() => null),
        ]))),
        ...ZONER.flatMap((z) => [hamtaPriser(idag, z), hamtaPriser(imorgon, z)]),
      ]);
      const [paverkan, traning] = await Promise.all([
        hamta(String(CFG.api || '').replace(/SE\d\/?$/, 'paverkan.json')).catch(() => null),
        hamta(apiFor('SE3') + 'traning.json').catch(() => null),
      ]);
      const sakerhet = await hamta(String(CFG.api || '').replace(/SE\d\/?$/, 'sakerhet.json')).catch(() => null);
      const forraVeckan = await hamta(apiFor('SE3') + 'forra_veckan.json').then((f) => (f?.per_dygn?.length ? { fran: f.fran, till: f.till, per_dygn: f.per_dygn.map((r) => ({ d: r.d, pris: r.pris, fore: r.fore })), fel: f.fel } : null)).catch(() => null);
      const app = await hamta(String(CFG.api || '').replace(/api\/v1\/SE\d\/?$/, 'app/installningar.json')).catch(() => null);
      const senaste = {}, traff = {};
      ZONER.forEach((z, i) => {
        senaste[z] = prog[i][0] || D.senaste?.[z] || null;
        traff[z] = prog[i][1] || D.traff?.[z] || null;
      });
      const priser = {};
      ZONER.forEach((z, i) => {
        priser[z] = {};
        for (const [j, dag] of [idag, imorgon].entries()) {
          const ny = p[i * 2 + j];
          if (ny) priser[z][dag] = ny; else if (D.priser?.[z]?.[dag]) priser[z][dag] = D.priser[z][dag];
        }
      });
      const nagot = prog.some((x) => x[0]) || p.some(Boolean);
      D = { senaste, traff, priser, paverkan: paverkan || D.paverkan, traning: traning || D.traning, sakerhet: sakerhet || D.sakerhet, app: app || D.app, forraVeckan: forraVeckan || D.forraVeckan, hamtad: nagot ? new Date().toISOString() : D.hamtad };
      spara('cache3', D);
      rita();
      hamtaProdukter();
    } finally { hamtar = false; }
  }
  // prognosfilen har alla modeller och kvartar; appen behöver bara huvudmodellens timmar
  function bantaSenaste(s) {
    const m = s?.huvudmodell?.timme;
    if (!m || !s.timmar?.[m]?.length) return null;
    return { utfardad: s.utfardad, huvudmodell: { timme: m }, timmar: { [m]: s.timmar[m].map((r) => ({ start: r.start, slut: r.slut, p10: r.p10, p50: r.p50, p90: r.p90, h: r.h })) } };
  }
  // träffsäkerheten är stor; appen behöver bara dygnsfelet. «kalla: backtest» = mätt i efterhand på historiken
  function bantaTraff(t) {
    const s = t?.skarpt || {};
    if (!s.dygn) return null;
    return { period: s.period, dygn: s.dygn, kalla: s.kalla || t.kalla || 'skarpt' };
  }

  // Alla timmar från i dag och framåt i valt elområde: riktigt pris där det finns, annars prognosen (bara SE3,
  // p50 med band p10–p90). Riktiga priser per kvart sparas också, för priset just nu och dygnsdiagrammen.
  function serie({ alla: utanLas = false } = {}) {
    const timmar = new Map(), kvartar = [];
    if (harPrognos()) {
      const s = prognosFor(), modell = s.huvudmodell.timme;
      for (const r of (s?.timmar?.[modell] || [])) {
        timmar.set(r.start.slice(0, 13), { start: r.start, slut: r.slut, dag: r.start.slice(0, 10), tim: +r.start.slice(11, 13), pris: r.p50, p10: r.p10, p90: r.p90, h: r.h, riktigt: false });
      }
    }
    for (const [dag, rader] of Object.entries(D.priser?.[zon] || {})) {
      const perTimme = new Map();
      for (const r of rader) {
        kvartar.push({ start: r.time_start, slut: r.time_end, dag, pris: r.SEK_per_kWh });
        const k = r.time_start.slice(0, 13);
        (perTimme.get(k) || perTimme.set(k, []).get(k)).push(r);
      }
      for (const [k, rs] of perTimme) {
        const m = rs.reduce((a, r) => a + r.SEK_per_kWh, 0) / rs.length;
        const f = timmar.get(k);
        timmar.set(k, { start: rs[0].time_start, slut: rs[rs.length - 1].time_end, dag, tim: +k.slice(11, 13), pris: m, p10: m, p90: m, h: f?.h ?? 0, riktigt: true, prognos: f?.pris });
      }
    }
    const idag = sthlm().dag;
    const alla = [...timmar.values()].filter((r) => r.dag >= idag).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    kvartar.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    // köpen: prognosdygn längre fram än man låst upp visas inte (klara priser visas alltid)
    const tak = utanLas ? Infinity : synligaDygn(), lasta = new Set();
    const lista = alla.filter((r) => { if (r.riktigt || dagarFram(r.dag) <= tak) return true; lasta.add(r.dag); return false; });
    return { lista, kvartar, lasta: [...lasta] };
  }
  const medel = (xs) => xs.reduce((a, x) => a + x, 0) / (xs.length || 1);
  function farg(p, snitt) { const k = p / Math.max(0.01, snitt); return k < 0.85 ? 'var(--gron)' : k > 1.15 ? 'var(--rod)' : 'var(--gul)'; }

  // ---------- priset just nu (kompakt rad i huvudet) ----------
  function ritaNu(S) {
    const nu = Date.now(), idag = sthlm().dag;
    const kv = S.kvartar.find((k) => Date.parse(k.start) <= nu && nu < Date.parse(k.slut))
      || S.lista.find((k) => Date.parse(k.start) <= nu && nu < Date.parse(k.slut));
    $('#nu-enhet').textContent = totalPa() ? 'öre/kWh totalt' : 'öre/kWh';
    if (!kv) { $('#nu-pris').textContent = '–'; $('#nu-text').textContent = D.hamtad ? 'Inget pris för just nu' : 'Hämtar priserna …'; return; }
    const p = ore(kv.pris);
    $('#nu-pris').textContent = p;
    const dygn = S.kvartar.filter((k) => k.dag === idag).map((k) => ore(k.pris));
    let ord = '';
    if (dygn.length) {
      const snitt = Math.round(medel(dygn)), lo = Math.min(...dygn), hi = Math.max(...dygn);
      // pekaren på den lilla skalan: dygnets billigaste kvart längst till vänster, dyraste längst till höger
      $('#mini-pek').style.left = `${hi > lo ? Math.min(100, Math.max(0, ((p - lo) / (hi - lo)) * 100)) : 50}%`;
      const sp = S.kvartar.filter((k) => k.dag === idag).map((k) => k.pris), kvot = kv.pris / Math.max(0.001, medel(sp));   // spotpriset: avgifterna jämnar ut
      ord = ' · ' + (kvot < 0.85 ? '<b style="color:var(--gron)">billigt</b>' : kvot > 1.15 ? '<b style="color:var(--rod)">dyrt</b>' : '<b>normalt</b>') + ` mot snittet ${snitt}`;
    }
    const kvar = S.lista.filter((r) => r.riktigt && Date.parse(r.start) > nu);
    const bil = kvar.reduce((a, r) => (!a || r.pris < a.pris ? r : a), null);
    const bilTxt = bil ? `<br>Billigast: <b>${bil.dag === idag ? '' : 'imorgon '}${hh(bil.tim)}:00</b>, ${ore(bil.pris)} öre` : '';
    $('#nu-text').innerHTML = `Nu ${kv.start.slice(11, 16)}–${kv.slut.slice(11, 16)}${ord}${bilTxt}`;
  }

  // ---------- diagram ----------
  // a4 (1.8): staplarna växer fram när man själv byter något (elområde, timmar, tid på dygnet, 7/alla dygn), men inte
  // när priserna uppdateras i bakgrunden. a7: dygnen man just låst upp ritas in ett i taget.
  let animera = false, nyaDygn = new Set();
  function medAnimation(fn) { animera = !matchMedia('(prefers-reduced-motion: reduce)').matches; try { fn(); } finally { animera = false; } }
  function el(namn, attr = {}, text) { const e = document.createElementNS(NS, namn); for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; }
  function niceSteg(max) { for (const s of [10, 20, 25, 50, 100, 200, 250, 500]) if (max / s <= 5) return s; return 1000; }
  function yAxel(svg, { V, B, y, min, max }) {
    const steg = niceSteg(oreD(max - Math.min(0, min)));
    for (let v = Math.ceil(ore(min) / steg) * steg; v <= ore(max); v += steg) {
      const yy = y(tillSek(v));
      svg.append(el('line', { class: 'rutnat', x1: V, x2: B, y1: yy, y2: yy }), el('text', { class: 'axel', x: V - 4, y: yy + 3, 'text-anchor': 'end' }, v));
    }
  }

  // Ett timdiagram över flera dygn, som översikten och «Bästa tid» delar. En stapel per timme; färg och klass per
  // timme bestäms av den som ritar. Dygnsgränser, dygnsnamn och nu-linjen ritas här.
  function timDiagram({ rader, dagar, H = 178, etikett, stapel, fore, efter, band = false }) {
    const n = dagar.length;
    const B = 340, V = 26, U = 18, T = 14;
    // band = skalan rymmer felmarginalen (p10–p90) också
    const upp = (r) => (band && !r.riktigt ? Math.max(r.pris, r.p90 ?? r.pris) : r.pris);
    const ner = (r) => (band && !r.riktigt ? Math.min(r.pris, r.p10 ?? r.pris) : r.pris);
    const max = Math.max(0.3, ...rader.map(upp)) * 1.06, min = Math.min(0, ...rader.map(ner));
    const y = (v) => H - U - ((v - min) / (max - min)) * (H - U - T);
    const t0 = Date.parse(rader[0].start) - rader[0].tim * 36e5, t1 = t0 + n * 864e5;
    const x = (t) => V + ((t - t0) / (t1 - t0)) * (B - V);
    const svg = el('svg', { viewBox: `0 0 ${B} ${H}`, role: 'img', 'aria-label': etikett, class: animera ? 'vaxer' : '' });
    const G = { svg, x, y, B, H, V, U, T, t0, n, min, max };
    fore?.(G);
    yAxel(svg, { V, B, y, min, max });
    for (const r of rader) {
      const x0 = x(Date.parse(r.start)), x1 = x(Date.parse(r.slut));
      const s = stapel(r);
      const ny = nyaDygn.has(r.dag), forsening = ny ? [...nyaDygn].sort().indexOf(r.dag) * 0.22 : 0;
      svg.append(el('rect', { class: (s.klass || '') + (ny ? ' ny-dygn' : ''), x: x0 + 0.25, width: Math.max(0.5, x1 - x0 - 0.5), y: y(Math.max(0, r.pris)), height: Math.max(0.5, Math.abs(y(0) - y(r.pris))), fill: s.fill, ...(ny ? { style: `animation-delay:${forsening}s` } : {}) }));
    }
    dagar.forEach((d, i) => {
      const xa = x(t0 + i * 864e5), xb = x(t0 + (i + 1) * 864e5);
      if (i) svg.append(el('line', { class: 'dygnsgrans', x1: xa, x2: xa, y1: T - 2, y2: H - U }));
      const k = dagarFram(d);
      const namn = k === 0 ? 'Idag' : k === 1 && n <= 7 ? 'Imorgon' : stor(vd(d));
      svg.append(el('text', { class: 'axel dagaxel' + (d === oppen ? ' vald' : ''), x: (xa + xb) / 2, y: H - 4, 'text-anchor': 'middle' }, namn));
    });
    efter?.(G);
    const xn = x(Date.now());
    if (xn > V && xn < B) svg.append(el('line', { class: 'nu-linje', x1: xn, x2: xn, y1: T - 2, y2: H - U }));
    return { svg, G };
  }
  // dygnen som översikten och «Bästa tid» visar: 7 eller alla som finns
  function valdaDagar(S) {
    const alla = [...new Set(S.lista.map((r) => r.dag))];
    return { alla, dagar: alla.slice(0, spann === 7 ? Math.min(7, alla.length) : alla.length) };
  }

  // Översikten: klara priser fyllda, prognosen ljusare på en tonad bakgrund med texten «Prognos», och
  // felmarginalen (p10–p90: 8 av 10 timmar hamnar inom) som ett band med kanter, så att man ser hur den växer ju
  // längre fram det gäller (Carl 12-04: «lägg till uppe och nedre kanalerna så man ser felmarginalen»).
  let oppen = las('oppen', null), nyOppnad = null;   // nyOppnad: dygnet man just tryckt fram (a5: fälls ut)
  function ritaOversikt(S) {
    const { alla, dagar } = valdaDagar(S);
    $('#spann-alla').textContent = `${Math.max(alla.length, 1)} dygn`;
    $('#spann').hidden = alla.length <= 7;
    const rader = S.lista.filter((r) => dagar.includes(r.dag));
    // p3 (1.8): de låsta dygnen syns i diagrammet som ett randat fält «🔒 6 dygn till», så att den som är ny ser att
    // prognosen räcker längre än de gratis dygnen. I 7-dygnsvyn bara så många som ryms.
    const lastaHar = (S.lasta || []).filter((d) => !dagar.includes(d));
    const lastaI = spann === 7 ? lastaHar.slice(0, Math.max(0, 7 - dagar.length)) : lastaHar;
    const dagarD = [...dagar, ...lastaI], n = dagarD.length;
    $('#oversikt-rubrik').textContent = harPrognos() ? `Elpriset ${n} dygn framåt` : `Elpriset i ${zon}`;
    $('#forklaring').querySelectorAll('.bara-prognos').forEach((e) => { e.hidden = !harPrognos(); });
    const mal = $('#oversikt-diagram'), info = $('#oversikt-info');
    if (!rader.length) {   // a9: grå platshållare medan priserna hämtas
      if (D.hamtad) { mal.replaceChildren(); info.textContent = 'Inga priser än.'; } else { mal.innerHTML = '<div class="skelett" style="height:150px"></div>'; info.textContent = 'Hämtar priserna …'; }
      return;
    }
    const sn = medel(rader.map((r) => r.pris));
    const prog = rader.filter((r) => !r.riktigt && r.p10 != null && r.p90 != null);
    let svg, G, kant;
    // kant('p90') = punkterna för bandets överkant (trappsteg per timme), räknade i diagrammets skala
    const ritat = timDiagram({
      rader, dagar: dagarD, band: true, etikett: `Elpriset per timme ${n} dygn framåt`,
      stapel: (r) => ({ klass: r.riktigt ? 'stapel-klar' : 'stapel-prog', fill: farg(r.pris, sn) }),
      fore: ({ svg: s0, x, y, B, H, U, V, t0 }) => {
        svg = s0;
        // m2: dygnet som är öppet i listan markeras i diagrammet
        const io = dagar.indexOf(oppen);
        if (io >= 0) svg.append(el('rect', { class: 'dygn-markering', x: x(t0 + io * 864e5), y: 0, width: (B - V) / n, height: H - U, rx: 3 }));
        kant = (k) => prog.flatMap((r) => [Date.parse(r.start), Date.parse(r.slut)].map((t) => `${x(t).toFixed(1)},${y(r[k]).toFixed(1)}`));
        const forsta = rader.find((r) => !r.riktigt);
        const xp = forsta ? x(Date.parse(forsta.start)) : B;
        if (forsta) {
          svg.append(el('rect', { class: 'progyta', x: xp, y: 0, width: B - xp, height: H - U }));
          svg.append(el('text', { class: 'progtext', x: xp + 4, y: 10 }, 'PROGNOS →'));
        }
        // «KLART PRIS» bara när det får plats före prognosytan (före kl 13 är bara idag klart)
        if (rader[0].riktigt && xp - V > 62) svg.append(el('text', { class: 'klartext', x: V + 2, y: 10 }, 'KLART PRIS'));
        // felmarginalen: fyllningen bakom staplarna, kanterna ovanpå (efter)
        if (prog.length) svg.append(el('polygon', { class: 'felband', points: [...kant('p90'), ...kant('p10').reverse()].join(' ') }));
      },
      efter: ({ x, B, H, U, T, t0 }) => {
        if (prog.length) svg.append(el('polyline', { class: 'felkant', points: kant('p90').join(' ') }), el('polyline', { class: 'felkant', points: kant('p10').join(' ') }));
        if (lastaI.length) {
          const xa = x(t0 + dagar.length * 864e5), mitt = (xa + B) / 2, yy = (H - U + T) / 2;
          const defs = el('defs'), pat = el('pattern', { id: 'rand-o', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
          pat.append(el('rect', { class: 'rand', width: 2.5, height: 6 })); defs.append(pat); svg.prepend(defs);
          svg.append(el('rect', { class: 'last-falt', x: xa + 1, y: T - 2, width: B - xa - 1, height: H - U - T + 2, rx: 4, fill: 'url(#rand-o)' }));
          svg.append(el('text', { class: 'last-text', x: mitt, y: yy, 'text-anchor': 'middle' }, `🔒 ${S.lasta.length} dygn till`));
          if (B - xa > 70) svg.append(el('text', { class: 'last-under', x: mitt, y: yy + 13, 'text-anchor': 'middle' }, 'Tryck för att låsa upp'));
        }
      },
    });
    ({ svg, G } = ritat);
    // tryck på ett dygn i diagrammet = öppna det i listan; på det randade fältet = köpet
    svg.addEventListener('click', (e) => {
      const r = svg.getBoundingClientRect(), xx = ((e.clientX - r.left) / r.width) * G.B;
      const i = Math.floor(((xx - G.V) / (G.B - G.V)) * n);
      if (i < 0 || i >= n) return;
      spara('diagramTryckt', true);
      if (i >= dagar.length) { oppnaKop('diagram'); return; }
      oppen = dagar[i]; spara('oppen', oppen); nyOppnad = oppen;
      ritaDagar(S); ritaOversikt(S);
      const rad = $(`.dag[data-d="${oppen}"]`);
      if (rad) window.scrollTo({ top: rad.getBoundingClientRect().top + window.scrollY - toppHojd() - annonsHojd() - 12, behavior: 'smooth' });
      betygOgonblick('diagram'); S8('dag_oppnad');
    });
    mal.replaceChildren(svg);
    // m2: första gången visar en liten hand att diagrammet går att trycka på
    if (!las('diagramTryckt', false)) mal.insertAdjacentHTML('beforeend', '<div class="hand-tips" aria-hidden="true">👆 Tryck på ett dygn</div>');

    const per = dagar.map((d) => ({ d, s: medel(rader.filter((r) => r.dag === d).map((r) => r.pris)) }));
    const bil = per.reduce((a, p) => (p.s < a.s ? p : a)), dyr = per.reduce((a, p) => (p.s > a.s ? p : a));
    info.innerHTML = harPrognos()
      ? `Billigaste dygnet: <b>${dagOrd(bil.d)}</b>, snitt ${ore(bil.s)} öre. Dyraste: <b>${dagOrd(dyr.d)}</b>, ${ore(dyr.s)} öre. Tryck på ett dygn för timmarna.`
      : `Prognosen för ${zon} är inte klar än. Här visas de klara priserna för idag${dagar.length > 1 ? ' och imorgon' : ''}; morgondagens kommer runt kl 13.`;
    info.insertAdjacentHTML('beforeend', kopRad(S));
    nyaDygn = new Set();
  }

  // ett dygn: staplar (riktiga priser per kvart) eller linje med band (prognos per timme)
  function diagram(mal, { staplar = [], prognos = [], nuLinje = false }) {
    const B = 340, H = 150, V = 24, U = 16;
    const alla = [...staplar.map((s) => s.pris), ...prognos.map((r) => r.p90)];
    const max = Math.max(0.3, ...alla) * 1.08, min = Math.min(0, ...alla, ...prognos.map((r) => r.p10));
    const y = (v) => H - U - ((v - min) / (max - min)) * (H - U - 6);
    const dygnStart = Date.parse((staplar[0] || prognos[0])?.start);
    const x = (t) => V + ((t - dygnStart) / 864e5) * (B - V);
    const svg = el('svg', { viewBox: `0 0 ${B} ${H}`, role: 'img', class: animera ? 'vaxer' : '' });
    yAxel(svg, { V, B, y, min, max });
    for (const t of [0, 6, 12, 18]) svg.append(el('text', { class: 'axel', x: x(dygnStart + t * 36e5), y: H - 3, 'text-anchor': 'start' }, hh(t)));
    if (staplar.length) {
      const sn = medel(staplar.map((s) => s.pris));
      for (const s of staplar) {
        const x0 = x(Date.parse(s.start)), x1 = x(Date.parse(s.slut));
        svg.append(el('rect', { x: x0 + 0.3, width: Math.max(0.6, x1 - x0 - 0.6), y: y(Math.max(0, s.pris)), height: Math.max(0.5, Math.abs(y(0) - y(s.pris))), rx: 0.8, fill: farg(s.pris, sn) }));
      }
      svg.append(el('line', { class: 'snitt', x1: V, x2: B, y1: y(sn), y2: y(sn) }));
    }
    if (prognos.length) {
      const pts = prognos.flatMap((r) => [[Date.parse(r.start), r], [Date.parse(r.slut), r]]);
      const upp = pts.map(([t, r]) => `${x(t)},${y(r.p90)}`), ner = pts.map(([t, r]) => `${x(t)},${y(r.p10)}`).reverse();
      svg.append(el('polygon', { class: 'band', points: [...upp, ...ner].join(' ') }));
      svg.append(el('polyline', { class: 'prognos', points: pts.map(([t, r]) => `${x(t)},${y(r.pris)}`).join(' ') }));
    }
    if (nuLinje) { const xn = x(Date.now()); if (xn > V && xn < B) svg.append(el('line', { class: 'nu-linje', x1: xn, x2: xn, y1: 4, y2: H - U })); }
    mal.replaceChildren(svg);
  }

  // ---------- dag för dag ----------
  function ritaDagar(S) {
    const idag = sthlm().dag;
    const dagar = [...new Set(S.lista.map((r) => r.dag))];
    const per = dagar.map((d) => {
      const tim = S.lista.filter((r) => r.dag === d);
      return { d, tim, snitt: medel(tim.map((r) => r.pris)), min: Math.min(...tim.map((r) => r.pris)), max: Math.max(...tim.map((r) => r.pris)), riktigt: tim.every((r) => r.riktigt), h: Math.max(...tim.map((r) => r.h || 0)) };
    });
    if (!per.length && !D.hamtad) { $('#dagar').innerHTML = '<div class="skelett rad"></div>'.repeat(4); return; }   // a9
    const tak = Math.max(0.3, ...per.map((p) => p.max));
    const total = medel(per.map((p) => p.snitt));
    const fel = felPerH();
    const L = S.lasta || [];
    $('#dagar').innerHTML = per.map((p) => {
      const pos = (v) => Math.max(0, Math.min(100, (v / tak) * 100));
      const f = fel[p.h];
      const k = dagarFram(p.d);
      return `<div class="dag${p.riktigt ? '' : ' ar-prognos'}" data-d="${p.d}"><button class="dag-rad">
        <span class="dag-namn">${k <= 1 ? dagOrd(p.d) : `Om ${k} dagar`}<small>${vd(p.d)} ${datum.format(middag(p.d)).replace(/\.$/, '')}</small></span>
        <span class="stapel"><i style="left:${pos(p.min)}%;right:${100 - pos(p.max)}%;background:${farg(p.snitt, total)}"></i><b style="left:${pos(p.snitt)}%;background:${farg(p.snitt, total)}"></b></span>
        <span class="dag-pris">${ore(p.snitt)}<small>${p.riktigt ? 'klart pris' : f ? 'prognos ± ' + f + ' öre' : 'prognos'}</small></span>
      </button>${oppen === p.d ? `<div class="dag-mer${nyOppnad === p.d ? ' fall' : ''}"><div class="diagram"></div><p class="liten"></p></div>` : ''}</div>`;
    }).join('') + (L.length ? (() => {   // u3/p3 (1.8): en låst rad för alla låsta dygn i stället för en per dygn
      const a = dagarFram(L[0]), b = dagarFram(L[L.length - 1]), kort = (d) => `${vd(d)} ${datum.format(middag(d)).replace(/\.$/, '')}`;
      return `<div class="dag last"><button class="dag-rad" data-kop="1">
        <span class="dag-namn">Om ${a === b ? a : `${a}–${b}`} dagar<small>${kort(L[0])}${a === b ? '' : ' – ' + kort(L[L.length - 1])}</small></span>
        <span class="stapel last-stapel"></span>
        <span class="dag-pris">🔒<small>${L.length} dygn · lås upp</small></span></button></div>`;
    })() : '');
    nyOppnad = null;
    const o = per.find((p) => p.d === oppen);
    if (o) {
      const box = $(`.dag[data-d="${o.d}"] .dag-mer`);
      const kv = S.kvartar.filter((k) => k.dag === o.d);
      if (o.riktigt && kv.length) diagram(box.querySelector('.diagram'), { staplar: kv, nuLinje: o.d === idag });
      else diagram(box.querySelector('.diagram'), { prognos: o.tim });
      const bil = o.tim.reduce((a, r) => (r.pris < a.pris ? r : a)), dyr = o.tim.reduce((a, r) => (r.pris > a.pris ? r : a));
      box.querySelector('.liten').innerHTML = `Billigast ${hh(bil.tim)}:00 (${ore(bil.pris)} öre), dyrast ${hh(dyr.tim)}:00 (${ore(dyr.pris)} öre).`
        + (o.riktigt ? '' : ' <span class="etikett">Prognos</span> Det skuggade bandet: 8 av 10 timmar brukar hamna inom det.');
    }
  }

  // ---------- bästa tid ----------
  const EXEMPEL = {
    1: 'Till exempel diskmaskinen eller en snabbtvätt.', 2: 'Till exempel tvättmaskinen.',
    3: 'Till exempel tvätt och torktumlare efter varandra.', 4: 'Till exempel bastun, eller att ladda elbilen en bit.',
    8: 'Till exempel att ladda elbilen full över natten.',
  };
  // fönstren för vald längd och tid på dygnet: { fram, nuF, perDag (dygnets billigaste start), basta } eller { fel }
  function bastaFonster(S, L = langd, pk = period, allaDygn = false) {
    const timStart = new Date(); timStart.setMinutes(0, 0, 0);
    // samma dygn som översikten (7 eller alla), så att förslaget och diagrammet stämmer med det man ser ovanför
    const dagar = allaDygn ? [...new Set(S.lista.map((r) => r.dag))] : valdaDagar(S).dagar;
    const fram = S.lista.filter((r) => Date.parse(r.slut) > timStart.getTime() && dagar.includes(r.dag));
    const P = PERIODER[pk];
    if (fram.length < L) return { fel: 'Inte tillräckligt med priser än.' };
    const alla = [];
    for (let i = 0; i + L <= fram.length; i++) {
      const del = fram.slice(i, i + L);
      // bara sammanhängande timmar (sommartid kan ge hål)
      if (Date.parse(del[L - 1].start) - Date.parse(del[0].start) !== (L - 1) * 36e5) continue;
      alla.push({ start: del[0], slut: del[L - 1], pris: medel(del.map((r) => r.pris)), riktigt: del.every((r) => r.riktigt), iPerioden: del.every((r) => P.ok(r.tim)) });
    }
    if (!alla.length) return { fel: 'Inte tillräckligt med priser än.' };
    const nuF = alla[0];                     // «starta nu» jämförs alltid med just nu, oavsett vald tid på dygnet
    const fonster = alla.filter((f) => f.iPerioden);
    if (!fonster.length) return { fel: `${L} ${L === 1 ? 'timme' : 'timmar'} får inte plats under ${P.namn}. Välj en kortare tid eller en annan del av dygnet.` };
    const perDag = new Map();
    for (const f of fonster) { const d = f.start.dag; if (!perDag.has(d) || f.pris < perDag.get(d).pris) perDag.set(d, f); }
    return { fram, dagar, nuF, perDag, basta: fonster.reduce((a, f) => (f.pris < a.pris ? f : a)) };
  }
  // p4 (1.8): finns en billigare start bland de låsta dygnen? Prognosen ligger redan i telefonen, så appen vet svaret
  // men säger bara hur mycket billigare och hur långt bort – inte när. { ore, kr (för M), dagar } eller null.
  function lastAntydan(S, L, pk, basta, M = null) {
    if (!S.lasta?.length || !lasPa() || !basta) return null;
    const A = bastaFonster(serie({ alla: true }), L, pk, true);
    if (A.fel || !S.lasta.includes(A.basta.start.dag)) return null;
    const skillnad = ore(basta.pris) - ore(A.basta.pris);
    if (skillnad < 5) return null;
    return { ore: skillnad, kr: M ? (skillnad * M.kwh) / 100 : 0, dagar: dagarFram(A.basta.start.dag) };
  }
  function ritaBasta(S) {
    $('#langd-exempel').textContent = EXEMPEL[langd] || '';
    const L = langd, ut = $('#basta'), mal = $('#basta-diagram'), P = PERIODER[period];
    mal.replaceChildren();
    const B = bastaFonster(S);
    if (B.fel) { ut.innerHTML = `<p class="liten">${B.fel}</p>`; return; }
    const { fram, dagar, nuF, perDag, basta } = B;
    const rad = (f, topp) => {
      const sparar = ore(nuF.pris) - ore(f.pris);
      const vad = (f.riktigt ? '<span class="etikett klart">Klart pris</span>' : '<span class="etikett">Prognos</span>')
        + (f === nuF ? ' Det är nu' : sparar > 0 ? ` ${sparar} öre/kWh billigare än att starta nu` : '');
      return `<div class="basta${topp ? ' topp' : ''}"><div class="nar">${topp ? '<small>Billigast</small>' : ''}${dagOrd(f.start.dag)} kl ${hh(f.start.tim)}–${hh((f.slut.tim + 1) % 24)}</div>`
        + `<div class="pris">${ore(f.pris)}<small> öre</small></div><div class="vad">${vad}</div></div>`;
    };
    const antyd = lastAntydan(S, L, period, basta);
    ut.innerHTML = rad(basta, true) + (nativ() && Date.parse(basta.slut.slut) > Date.now() ? `<button class="knapp live-knapp" data-live>📌 Följ på låsskärmen${harPlus ? '' : ' <span class="plus-marke">Plus</span>'}</button>` : '') + (antyd ? `<button class="antydan" data-kop="basta">🔒 En start som är <b>${antyd.ore} öre/kWh billigare</b> finns om ${antyd.dagar} dagar – lås upp och se</button>` : '')
      + [...perDag.values()].filter((f) => f !== basta).map((f) => rad(f, false)).join('');
    ritaNotisKort();

    // Diagrammet (Carl 12-04: «se elpriset 7 dagar framåt men allt är grått utom de timmar du föreslår»):
    // alla timmar grå, dygnets bästa start ljusgrön och den billigaste av alla grön med en etikett ovanför.
    const timmarI = (f) => fram.filter((r) => Date.parse(r.start) >= Date.parse(f.start.start) && Date.parse(r.start) <= Date.parse(f.slut.start));
    const bastaTim = new Set(timmarI(basta).map((r) => r.start));
    const dagsTim = new Set([...perDag.values()].flatMap((f) => timmarI(f).map((r) => r.start)));
    const rader = S.lista.filter((r) => dagar.includes(r.dag));
    const { svg } = timDiagram({
      rader, dagar, H: 150, etikett: `Billigaste starttiderna för ${L} ${L === 1 ? 'timme' : 'timmar'}`,
      stapel: (r) => bastaTim.has(r.start) ? { klass: 'stapel-basta', fill: 'var(--gron)' }
        : dagsTim.has(r.start) ? { klass: 'stapel-forslag', fill: 'var(--gron)' }
          : { klass: P.ok(r.tim) ? 'stapel-gra' : 'stapel-gra utanfor', fill: 'var(--gra)' },
      fore: ({ svg, x, H, U, T }) => {
        // en grön kolumn bakom varje förslag (minst 4 punkter bred, så att 1 timme syns), starkare för den billigaste
        for (const f of [...perDag.values()]) {
          const tim = timmarI(f), x0 = x(Date.parse(tim[0].start)), x1 = x(Date.parse(tim[tim.length - 1].slut));
          const w = Math.max(4, x1 - x0), xa = (x0 + x1) / 2 - w / 2;
          svg.append(el('rect', { class: f === basta ? 'kolumn-basta' : 'kolumn-forslag', x: xa, y: T, width: w, height: H - U - T, rx: 1.5 }));
        }
      },
      efter: ({ svg, x }) => {
        const tim = timmarI(basta), x0 = x(Date.parse(tim[0].start)), x1 = x(Date.parse(tim[tim.length - 1].slut));
        const xm = Math.min(Math.max((x0 + x1) / 2, 60), 306);
        svg.append(el('text', { class: 'basta-etikett', x: xm, y: 10, 'text-anchor': 'middle' }, `▼ Billigast ${hh(basta.start.tim)}–${hh((basta.slut.tim + 1) % 24)}`));
      },
    });
    mal.replaceChildren(svg);
  }

  // ---------- Vad kostar det? (utbyggnaden 1.6, Carl 2026-12-14 «Expandera») ----------
  // Tio vanliga maskiner och en egen: vad en körning kostar i spotpris om man startar nu, och vad den kostar vid den
  // billigaste starten de dygn man ser (samma dygn som översikten, hela dygnet). Låsta prognosdygn räknas inte med,
  // men kortet säger till när det finns fler dygn att se, så att köpen blir värda mer, inte mindre.
  const MASKINER = [
    { id: 'tvatt', ikon: '🧺', namn: 'Tvätt 60°', kwh: 1.0, t: 2 },
    { id: 'tork', ikon: '🌀', namn: 'Torktumlare', kwh: 2.0, t: 2 },
    { id: 'disk', ikon: '🍽️', namn: 'Diskmaskin', kwh: 1.0, t: 2 },
    { id: 'ugn', ikon: '🍞', namn: 'Ugn, en timme', kwh: 1.2, t: 1 },
    { id: 'bastu', ikon: '🧖', namn: 'Bastu', kwh: 9, t: 2 },
    { id: 'varmvatten', ikon: '🚿', namn: 'Varmvattenberedare', kwh: 6, t: 2 },
    { id: 'elbil', ikon: '🚗', namn: 'Elbil, 20 mil', kwh: 36, t: 4 },
    { id: 'hybrid', ikon: '🔌', namn: 'Laddhybrid, full', kwh: 10, t: 3 },
    { id: 'elcykel', ikon: '🚲', namn: 'Elcykel, full', kwh: 0.5, t: 3 },
    { id: 'batteri', ikon: '🔋', namn: 'Hemmabatteri 10 kWh', kwh: 10, t: 3 },
  ];
  let maskin = las('maskin', null);
  let egen = las('egen', { kw: 3, t: 2 });
  const kr = (v) => (v >= 10 ? Math.round(v).toString() : v.toFixed(2).replace('.', ',')) + ' kr';
  const maskinFor = (id) => (id === 'egen' ? { id: 'egen', ikon: '⚙️', namn: 'Egen maskin', kwh: egen.kw * egen.t, t: egen.t } : MASKINER.find((m) => m.id === id));
  function ritaKostnad(S) {
    const val = $('#maskiner');
    val.innerHTML = [...MASKINER, { id: 'egen', ikon: '⚙️', namn: 'Egen' }].map((m) => `<button class="maskin${m.id === maskin ? ' vald' : ''}" data-m="${m.id}"><span>${m.ikon}</span>${esc(m.namn)}</button>`).join('');
    const ut = $('#kostnad'), M = maskin && maskinFor(maskin);
    $('#egen-rad').hidden = maskin !== 'egen';
    $('#egen-kw').textContent = String(egen.kw).replace('.', ',');
    $('#egen-t').textContent = egen.t;
    if (!M) { ut.innerHTML = '<p class="liten">Välj en maskin ovan.</p>'; return; }
    const B = bastaFonster(S, M.t, 'alla');
    if (B.fel) { ut.innerHTML = `<p class="liten">${B.fel}</p>`; return; }
    const kost = (f) => (ore(f.pris) * M.kwh) / 100;
    const nu = kost(B.nuF), bast = kost(B.basta), spar = nu - bast;
    const nar = `${dagOrd(B.basta.start.dag)} kl ${hh(B.basta.start.tim)}–${hh((B.basta.slut.tim + 1) % 24)}`;
    const antyd = lastAntydan(S, M.t, 'alla', B.basta, M);
    const mer = antyd && antyd.kr >= 0.5 ? `<button class="antydan" data-kop="kostnad">🔒 Du kan spara <b>${kr(antyd.kr)} till</b> om ${antyd.dagar} dagar – lås upp och se</button>`
      : S.lasta?.length && lasPa() ? `<button class="lank" data-kop="kostnad">🔒 ${S.lasta.length} dygn till kan vara billigare – lås upp prognosen</button>` : '';
    ut.innerHTML = `<div class="kostnad-rad"><div><small>Starta nu</small><b>${kr(nu)}</b></div><div class="bast"><small>Billigast: ${nar}</small><b>${kr(bast)}</b></div></div>`
      + `<p class="liten">${M.ikon} ${esc(M.namn)}: ${String(+M.kwh.toFixed(1)).replace('.', ',')} kWh på ${M.t} ${M.t === 1 ? 'timme' : 'timmar'}, ${totalPa() ? `totalpris i ${zon} med nätavgift, energiskatt, påslag och moms` : `spotpris i ${zon} ${moms ? 'inkl.' : 'exkl.'} moms, utan nätavgift och energiskatt`}.${totalPa() ? '' : ' <button class="lank" data-total="1">Räkna med totalpris</button>'}`
      + (spar >= 0.01 ? ` Du sparar <b>${kr(spar)}</b> per gång${B.basta.riktigt ? '' : ' enligt prognosen'}, ungefär <b>${kr(spar * 52)}</b> om året med en körning i veckan.` : ' Just nu är det lika billigt att starta direkt.')
      + `</p>${mer}`;
    if (spar >= 5) marke('sparsam');
    loggaSpar(M.id, spar);
  }

  // ---------- sparmärken och färgteman (utbyggnaden 1.6) ----------
  // Tolv märken för sådant som gör att man sparar pengar med appen. Varje tredje märke låser upp ett färgtema;
  // alla tolv ger Guld. Allt sparas bara i telefonen.
  const MARKEN = [
    { id: 'forsta', ikon: '🧮', namn: 'Första kalkylen', hur: 'Räkna ut vad en maskin kostar' },
    { id: 'alla', ikon: '🏠', namn: 'Hela huset', hur: 'Räkna på alla tio maskinerna' },
    { id: 'egen', ikon: '⚙️', namn: 'Egen maskin', hur: 'Räkna på en egen maskin' },
    { id: 'sparsam', ikon: '💰', namn: 'Sparsam', hur: 'Hitta en start som sparar minst 5 kr' },
    { id: 'natt', ikon: '🌙', namn: 'Nattuggla', hur: 'Leta bästa tid på natten' },
    { id: 'atta', ikon: '⏳', namn: 'Långkörare', hur: 'Leta bästa tid för 8 timmar' },
    { id: 'prognos', ikon: '🔭', namn: 'Framsynt', hur: 'Öppna ett dygn längre fram än imorgon' },
    { id: 'laget', ikon: '🌬️', namn: 'Vad händer?', hur: 'Se vad som påverkar elpriset nu' },
    { id: 'zoner', ikon: '🗺️', namn: 'Hela Sverige', hur: 'Titta på alla fyra elområdena' },
    { id: 'notis', ikon: '🔔', namn: 'Påmind', hur: 'Slå på en notis' },
    { id: 'vecka', ikon: '📅', namn: 'En vecka', hur: 'Öppna appen sju olika dagar' },
    { id: 'manad', ikon: '🏆', namn: 'Elprisproffs', hur: 'Öppna appen 30 olika dagar' },
  ];
  const TEMAN = [
    { id: 'bla', namn: 'Blå', farg: '#3b82f6', kravs: 0 },
    { id: 'nordljus', namn: 'Nordljus', farg: '#0d9488', kravs: 3 },
    { id: 'skymning', namn: 'Skymning', farg: '#ea580c', kravs: 6 },
    { id: 'lavendel', namn: 'Lavendel', farg: '#7c3aed', kravs: 9 },
    { id: 'guld', namn: 'Guld', farg: '#b7791f', kravs: 12 },
    { id: 'jul', namn: 'Jul', farg: '#c81e3a', kravs: 0, jul: 3 },      // händelsernas teman: tre öppnade luckor
    { id: 'frost', namn: 'Frost', farg: '#0284c7', kravs: 0, jul: 3 },
    { id: 'fjall', namn: 'Fjäll', farg: '#15803d', kravs: 0, jul: 3 },
  ];
  const temaUpplast = las('temaUpplast', {}) || {};   // { jul: '2026-12-22' } – händelsens tema stannar när den är slut
  { const l = las('julLuckor', null); if (l?.id === 'jul2026' && Object.keys(l.dagar || {}).length >= 3 && !temaUpplast.jul) { temaUpplast.jul = 'x'; spara('temaUpplast', temaUpplast); } }
  const temaOppet = (t) => (t.jul ? !!temaUpplast[t.id] || (JUL()?.tema === t.id && julAntal() >= t.jul) : antalMarken() >= t.kravs);
  const tagna = las('marken', {}) || {};
  const antalMarken = () => MARKEN.filter((m) => tagna[m.id]).length;
  let tema = las('tema', 'bla');
  function sattTema() {
    const T = TEMAN.find((t) => t.id === tema && temaOppet(t));
    if (T && T.id !== 'bla') document.documentElement.style.setProperty('--bla', T.farg);
    else document.documentElement.style.removeProperty('--bla');
  }
  // Lappen (a3 + u6, 1.8): tonar in och ut, och ligger överst på skärmen när ett ark är öppet, så att den aldrig
  // täcker arkens «Stäng» och «Klar» (apprapporten 16 dec).
  let toastTimer = null, toastBort = null;
  function toast(t, ms = 3500) {
    const e = $('#toast'); e.textContent = t;
    e.classList.toggle('uppe', !!document.querySelector('.ark:not([hidden])') || !!guideEl);
    clearTimeout(toastBort); e.hidden = false;
    requestAnimationFrame(() => e.classList.add('syns'));
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.classList.remove('syns'); toastBort = setTimeout(() => { e.hidden = true; }, 220); }, ms);
  }
  // Arken (a2, 1.8): glider upp med tonad bakgrund när de öppnas (CSS) och ner när de stängs
  function visaArk(a) { if (!a.hidden && !a.classList.contains('stanger')) return; a.classList.remove('stanger'); a.hidden = false; $('#toast').classList.add('uppe'); }
  function stangArk(a) {
    if (a.hidden || a.classList.contains('stanger')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { a.hidden = true; return; }
    a.classList.add('stanger');
    setTimeout(() => { if (a.classList.contains('stanger')) { a.hidden = true; a.classList.remove('stanger'); } }, 230);
  }
  function marke(id) {
    if (tagna[id] || !MARKEN.some((m) => m.id === id)) return;
    tagna[id] = new Date().toISOString().slice(0, 10); spara('marken', tagna);
    const m = MARKEN.find((x) => x.id === id), n = antalMarken(), T = TEMAN.find((t) => t.kravs === n && !t.jul);
    S8('marke_' + id);
    nyttMarke = id;
    toast(`${m.ikon} Nytt sparmärke: ${m.namn}`);
    ritaMarken();
    if (T && T.kravs > 0) setTimeout(() => nyttTema(T, `Du har ${n} sparmärken, så färgtemat ${T.namn} är ditt.`), 1200);
  }
  // nytt färgtema upplåst (a8): en egen ruta med «Prova» i stället för en rad i lappen
  function nyttTema(T, text) {
    if (guideEl || document.querySelector('.ark:not([hidden])')) { setTimeout(() => nyttTema(T, text), 4000); return; }
    $('#tema-prov').style.background = T.farg;
    $('#tema-rubrik').textContent = `Nytt färgtema: ${T.namn}`;
    $('#tema-text').textContent = text;
    $('#tema-prova').dataset.tema = T.id;
    visaArk($('#tema-ark'));
    S8('tema_ruta');
  }
  let nyttMarke = null;
  function ritaMarken() {
    const n = antalMarken();
    $('#marken-antal').textContent = `${n} av ${MARKEN.length}`;
    $('#marken').innerHTML = MARKEN.map((m) => `<div class="marke${tagna[m.id] ? ' tagen' : ''}${m.id === nyttMarke ? ' vand' : ''}"><span>${tagna[m.id] ? m.ikon : '🔒'}</span><b>${esc(m.namn)}</b><small>${esc(m.hur)}</small></div>`).join('');
    nyttMarke = null;
    $('#teman').innerHTML = TEMAN.map((t) => {
      const oppet = temaOppet(t);
      if (t.jul && !oppet && JUL()?.tema !== t.id) return '';
      return `<button class="tema${t.id === tema ? ' vald' : ''}" data-tema="${t.id}" ${oppet ? '' : 'disabled'}><i style="background:${t.farg}"></i>${esc(t.namn)}<small>${oppet ? (t.id === tema ? 'Valt' : 'Välj') : t.jul ? `${t.jul} luckor` : `${t.kravs} märken`}</small></button>`;
    }).join('');
    $('#marken-text').textContent = n === MARKEN.length ? 'Alla tolv märken! Guldtemat är ditt.' : `Varje tredje märke låser upp ett nytt färgtema. ${MARKEN.length - n} kvar till Guld.`;
  }
  // olika dagar appen öppnats (för En vecka och Elprisproffs)
  (() => {
    const o = las('oppnad', { n: 0, sist: '' }), d = sthlm().dag;
    if (o.sist !== d) { o.n += 1; o.sist = d; spara('oppnad', o); }
    setTimeout(() => { if (o.n >= 7) marke('vecka'); if (o.n >= 30) marke('manad'); }, 1500);
  })();
  const sedda = new Set(las('seddaZoner', []));
  function sagZon(z) { sedda.add(z); spara('seddaZoner', [...sedda]); if (ZONER.every((x) => sedda.has(x))) marke('zoner'); }

  // ---------- om prognosen: säkerhet ----------
  function modellTraff() {
    const t = D.traff?.[zon], m = prognosFor()?.huvudmodell?.timme;
    if (!t?.dygn) return null;
    // en ny huvudmodell (v4 12-02) har få skarpa mätningar: per prognoslängd används den när den mätts minst 10
    // morgnar, annars förra huvudmodellen (ensemble3) – annars blev det «± 9» för imorgon och inget för resten
    const reserv = t.dygn.ensemble3 || Object.values(t.dygn)[0] || [];
    const egen = t.dygn[m] || [];
    const dygn = reserv.map((r) => { const e = egen.find((x) => x.h === r.h); return e && (e.antal || 0) >= 10 ? e : r; });
    return dygn.length ? { dygn, period: t.period || {}, kalla: t.kalla } : null;
  }
  function felPerH() {
    const mt = modellTraff(), ut = {};
    if (!harPrognos()) return ut;
    for (const r of mt?.dygn || []) ut[r.h] = oreD(r.medelfel);
    return ut;
  }
  function ritaOm() {
    $('#om-zon').hidden = harPrognos();
    $('#om-zon').textContent = `Prognosen för ${zon} är inte klar än. Här visas de klara priserna.`;
    const mt = modellTraff();
    if (!mt?.dygn?.length) { $('#sakerhet-text').textContent = harPrognos() ? 'Träffsäkerheten hämtas …' : ''; $('#sakerhet').replaceChildren(); return; }
    const per = mt.period;
    const n = Math.max(...mt.dygn.map((r) => r.antal || 0));
    const sedan = per.fran ? datum.format(middag(per.fran)).replace(/\.$/, '') : 'starten';
    $('#sakerhet-text').textContent = `Så mycket har dygnets snittpris i ${zon} i genomsnitt missat, beroende på hur många dygn i förväg prognosen gjordes. `
      + (mt.kalla === 'backtest' ? `Mätt i efterhand på ${n} dygn av historiken sedan ${sedan}; de skarpa mätningarna tar över allteftersom.` : `Mätt på ${n} morgnar sedan ${sedan}.`);
    const tak = Math.max(...mt.dygn.map((r) => oreD(r.medelfel)));
    $('#sakerhet').innerHTML = mt.dygn.map((r) => `<div class="sak"><span>${r.h === 1 ? '1 dygn' : r.h + ' dygn'}</span>
      <span class="stapel"><i style="right:${100 - (oreD(r.medelfel) / tak) * 100}%"></i></span><span>± ${oreD(r.medelfel)} öre</span></div>`).join('');
  }


  // ---------- läget: det som påverkar priset (api/v1/paverkan.json, validerat mot historiken) ----------
  const NIVANAMN = { mycket: 'Mycket stor påverkan', stor: 'Stor påverkan', viss: 'Viss påverkan', normal: 'Normalt', positiv: 'Sänker priset' };
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function ritaLaget() {
    // raden står alltid kvar (samma höjd), så att reklamen under huvudet aldrig hamnar över den
    const P = D.paverkan;
    if (!P?.faktorer?.length) { $('#laget-faktorer').textContent = D.hamtad ? 'Läget: inte tillgängligt just nu' : 'Läget hämtas …'; $('#laget-varning').textContent = ''; return; }
    // u1 (1.8): «⚠ 3 ›» sa inte vad siffran betydde – nu står det i klartext vad som höjer priset
    const upp = P.faktorer.filter((f) => ['mycket', 'stor', 'viss'].includes(f.niva));
    $('#laget-faktorer').innerHTML = upp.length
      ? `<span class="lg-antal ${esc(P.samlat || 'viss')}">⚠ ${upp.length} höjer priset</span><span class="lg-namn">${upp.map((f) => `${esc(f.ikon)} ${esc(f.namn)}<i class="prick ${esc(f.niva)}"></i>`).join(' · ')}</span><span class="lg-pil">›</span>`
      : '<span class="lg-antal positiv">✓ Inget ovanligt höjer priset</span><span class="lg-namn"></span><span class="lg-pil">›</span>';
    $('#laget-varning').textContent = '';
  }
  function ritaPaverkan() {
    const P = D.paverkan;
    if (!P) return;
    const pr = P.prognos;
    if (pr) {
      const e = Math.round(pr.mot_normalt * 100);
      const farg = e >= 10 ? 'var(--rod)' : e <= -10 ? 'var(--gron)' : 'var(--text)';
      $('#pv-prognos').innerHTML = `Vår prognos för de närmaste ${pr.dygn} dygnen i SE3: <b>${ore(pr.snitt)} öre/kWh</b> i snitt, `
        + `<b style="color:${farg}">${e > 0 ? e + ' % över' : e < 0 ? -e + ' % under' : 'i nivå med'}</b> det normala för månaden (${ore(pr.normalt)} öre).`;
    }
    $('#pv-lista').innerHTML = (P.handelser || []).map((h) => `<div class="hl ${esc(h.niva)}">
      <span class="niva">${esc(h.ikon)} ${NIVANAMN[h.niva] || ''}</span><b>${esc(h.rubrik)}</b><p>${esc(h.text)}</p>
      ${h.detaljer?.length ? `<ul>${h.detaljer.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
      ${h.historik ? `<p class="hist">${esc(h.historik)}</p>` : ''}</div>`).join('');
    const va = P.validering;
    $('#pv-validering').textContent = va ? `Färgerna kommer ur historiken, inte ur en gissning: för var och en av faktorerna har vi tittat på hur högt `
      + `elpriset faktiskt låg de ${va.dagar} dagarna sedan ${datum.format(middag(va.fran)).replace(/\.$/, '')} ${va.fran.slice(0, 4)}, jämfört med det `
      + `normala för månaden. Rött = priset låg i snitt minst 60 % högre, orange 30–60 %, gult 10–30 %, grönt minst 10 % lägre. `
      + `Allt det här finns redan med i prognosen.` : '';
    $('#pv-nyheter').innerHTML = P.nyheter?.length ? '<h3>I nyheterna</h3>' + P.nyheter.map((n, i) => `<button class="nyhet" data-i="${i}">${esc(n.titel)}<small>${esc(n.kalla || '')}${n.tid ? ' · ' + esc(n.tid.slice(0, 10)) : ''}</small></button>`).join('') : '';
  }

  // ---------- så blir prognosen bättre (api/v1/SE3/traning.json) ----------
  function talKort(n) {
    if (n >= 1e6) return `${(n / 1e6).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} milj.`;
    return n.toLocaleString('sv-SE');
  }
  // Så träffsäker är prognosen (Carl 12-03): välj elområde och imorgon / 7 / 10 dygn. Stort tal = hur mycket timpriset
  // i snitt missar (procent). Staplarna = resan från en enkel regel till idag, för SE3 som alla områden bygger på.
  // Inga modellnamn i appen: där vi lade till den andra modellen står det «Uppgraderad modell».
  let trZon = null, trH = las('trH', 10), trEnhet = las('trEnhet', 'procent');
  function trafftal(z, n) {
    const Z = D.sakerhet?.zoner?.[z];
    if (!Z) return null;
    const skarp = Z.skarpt_timme_procent?.rader;
    const rader = skarp?.length ? skarp : Z.jamforbar?.timme_procent;
    const v = (rader || []).filter((r) => r.h <= n);
    if (!v.length) return null;
    return { procent: v.reduce((a, r) => a + r.procent, 0) / v.length, skarpt: !!skarp?.length, fran: Z.skarpt_timme_procent?.fran, period: Z.jamforbar };
  }
  function ritaTraning() {
    const T = D.traning, sek = $('#traning');
    if (!T?.resa?.length) { sek.hidden = true; return; }
    sek.hidden = false;
    const z = trZon || zon, n = trH, N = String(n);
    const Zs = D.sakerhet?.zoner?.[z], egen = z !== 'SE3' && Zs?.resa?.length;
    // i öre (Carl 12-03: «vi också visa i ören»): SE3 jämförs skarpt på samma timmar, övriga i efterhand
    const iOre = trEnhet === 'ore' && (egen || Zs?.resa_ore?.length);
    document.querySelectorAll('#tr-zon [data-z]').forEach((b) => b.classList.toggle('vald', b.dataset.z === z));
    document.querySelectorAll('#tr-h [data-h]').forEach((b) => b.classList.toggle('vald', +b.dataset.h === n));
    $('#tr-enhet').textContent = iOre ? 'Visa i procent' : 'Visa i öre';
    $('#tr-enhet').hidden = !(egen || Zs?.resa_ore?.length);
    const nar = n === 1 ? 'för imorgon' : `i snitt ${n} dygn framåt`;
    const datumText = (d) => datum.format(middag(d)).replace(/\.$/, '');
    const period = (P) => `${MAN[+P.fran.slice(5, 7) - 1]} ${P.fran.slice(0, 4)}–${MAN[+P.till.slice(5, 7) - 1]} ${P.till.slice(0, 4)}`;
    // staplarna följer valt elområde (Carl 12-03): SE1/SE2/SE4 har sin egen resa, mätt i efterhand som det stora talet
    const steg = (iOre ? (egen ? Zs.resa : Zs.resa_ore).filter((r) => r.ore?.[N] != null)
      : (egen ? Zs.resa : T.resa).filter((r) => r.h?.[N] != null));
    const varde = (r) => (iOre ? r.ore[N] : r.h[N]);
    const visa = (v) => (iOre ? `± ${oreD(v)} öre` : `${Math.round(v)} %`);
    if (iOre) {
      const sist = steg[steg.length - 1];
      $('#tr-procent').textContent = sist ? `± ${oreD(varde(sist))}` : '–';
      $('#tr-under').textContent = sist ? `öre/kWh missar timpriset i ${z} ${nar}` + (egen ? `, mätt i efterhand på ${period(Zs.jamforbar)}.` : `, mätt skarpt sedan ${datumText(sist.fran)}.`) : '';
    } else {
      const t = trafftal(z, n);
      $('#tr-procent').textContent = t ? `${Math.round(t.procent)} %` : '–';
      $('#tr-under').textContent = t ? `så mycket missar timpriset i ${z} ${nar}` + (t.skarpt ? `, mätt skarpt sedan ${datumText(t.fran)}.` : `, mätt i efterhand på ${period(t.period)}.`) : '';
    }
    // resan: en stapel per steg, värdet ovanför och namnet under
    const B = 340, H = 170, V = 6, U = 30, Tp = 16;
    const max = Math.max(...steg.map(varde)) * 1.12;
    const bw = (B - V * 2) / Math.max(steg.length, 1);
    const svg = el('svg', { viewBox: `0 0 ${B} ${H}`, role: 'img', 'aria-label': 'Prognosfelet från första modellen till idag' });
    steg.forEach((r, i) => {
      const v = varde(r), x0 = V + i * bw, hh2 = ((H - U - Tp) * v) / max, y0 = H - U - hh2;
      svg.append(el('rect', { class: 'resa-stapel' + (r.typ === 'skarpt' || r.typ === 'idag' ? ' idag' : ''), x: x0 + 5, y: y0, width: bw - 10, height: hh2, rx: 3 }));
      svg.append(el('text', { class: 'resa-varde', x: x0 + bw / 2, y: y0 - 4, 'text-anchor': 'middle' }, visa(v)));
      const ord = r.namn.split(' ');
      const rad1 = ord.length > 1 && r.namn.length > 9 ? ord[0] : r.namn, rad2 = rad1 === r.namn ? '' : ord.slice(1).join(' ');
      svg.append(el('text', { class: 'resa-namn', x: x0 + bw / 2, y: H - U + 12, 'text-anchor': 'middle' }, rad1));
      if (rad2) svg.append(el('text', { class: 'resa-namn', x: x0 + bw / 2, y: H - U + 22, 'text-anchor': 'middle' }, rad2));
    });
    $('#traning-diagram').replaceChildren(svg);
    const forst = steg[0] && varde(steg[0]), sist = steg.length && varde(steg[steg.length - 1]);
    const idag = steg.find((r) => r.typ === 'skarpt');
    const fran = forst && sist ? `Från ${visa(forst)} med en enkel regel till ${visa(sist)} idag (${nar}, ${z}). ` : '';
    if (iOre && !egen) {
      $('#traning-text').textContent = fran + `Alla steg är mätta skarpt på samma timmar sedan ${datumText(idag?.fran || steg[0].fran)}. `
        + 'Felet i öre följer prisnivån: när elen är dyr, som nu i vinter, blir missarna fler öre.';
    } else if (egen) {
      const dy = (Zs.jamforbar?.dygn || []).filter((r) => r.h <= n), oreFel = dy.length ? dy.reduce((a, r) => a + r.medelfel, 0) / dy.length : null;
      $('#traning-text').textContent = fran + `${z}:s prognos räknas från SE3-prognosen, och alla steg är mätta i efterhand på samma period. `
        + (iOre || oreFel == null ? '' : (z === 'SE4' ? '' : `${z} har ofta låga priser, så några öres miss blir många procent: `)
          + `${z === 'SE4' ? 'I' : 'i'} öre missar dygnets snittpris i snitt ± ${oreD(oreFel)} öre.`);
    } else {
      $('#traning-text').textContent = fran
        + 'Stegen fram till version 4 är mätta på samma period i efterhand; «Idag» är felet i de skarpa prognoserna'
        + (idag?.fran ? ` sedan ${datumText(idag.fran)}.` : '.');
    }
    $('#tr-varv').textContent = talKort(T.varv);
    $('#tr-trad').textContent = talKort(T.trad);
    $('#tr-tid').textContent = talKort(T.berakningstimmar || T.rakntid_timmar);
  }

  // ---------- notiser: när elpriset är som lägst och som högst (Carl 12-03) ----------
  // Lokala notiser (@capacitor/local-notifications), schemalagda i telefonen ur de klara priserna för idag och
  // imorgon i valt elområde. Planeras om varje gång priserna hämtas; ingen server behövs.
  // Notiserna (Carl 12-03): lägst/högst under dygnet, billig och dyr dag på väg (prognosen), morgondagens priser
  // klara (kl 13.30, med vad prognosen sa) och bästa tiden för min maskin (15 min före dygnets billigaste start för
  // vald längd och tid på dygnet). Allt planeras på telefonen varje gång appen öppnas eller priserna uppdateras
  // (id 7000–7999 byts ut varje gång). Fasta klockslag, så att en notis som redan visats aldrig planeras igen.
  const LN = () => plug('LocalNotifications');
  const NOTISER = ['lag', 'hog', 'billig', 'dyr', 'morgon', 'maskin'];
  const notis = Object.fromEntries(NOTISER.map((k) => [k, las('notis_' + k, k === 'lag' ? las('notisLag', false) : k === 'hog' ? las('notisHog', false) : false)]));
  async function planeraNotiser(S) {
    const N = LN();
    if (!N) return;
    try {
      const vantar = (await N.getPending())?.notifications || [];
      const vara = vantar.filter((n) => n.id >= 7000 && n.id < 8000).map((n) => ({ id: n.id }));
      if (vara.length) await N.cancel({ notifications: vara });
      if (!nagonNotis()) return;
      const nu = Date.now(), ut = [], idag = sthlm().dag;
      const lagg = (id, title, body, at, extra = {}) => { if (at.getTime() > nu + 30e3) ut.push({ id, title, body, schedule: { at }, extra }); };   // extra.mal: vart trycket leder (m4)
      // kom tillbaka (1.6): planeras om vid varje start, så den kommer bara om appen inte öppnats på åtta dagar –
      // då har de vanliga notiserna tagit slut, eftersom de bara planeras en vecka framåt
      if (!pushAktiv()) lagg(7950, 'Vad kostar tvätten den här veckan?', 'Elprisprognos visar nu vad tvätt, bastu och elbil kostar och när det är billigast. Öppna appen så planeras veckans notiser.', klockan(plusDag(idag, 8), 18), { mal: 'kostnad' });
      // dygnets lägsta och högsta timme (klara priser)
      const klara = [...new Set(S.lista.filter((r) => r.riktigt).map((r) => r.dag))];
      klara.forEach((d, i) => {
        const tim = S.lista.filter((r) => r.riktigt && r.dag === d);
        if (tim.length < 20) return;
        const bil = tim.reduce((a, r) => (r.pris < a.pris ? r : a)), dyr = tim.reduce((a, r) => (r.pris > a.pris ? r : a));
        if (notis.lag) lagg(7000 + i * 2, 'Elpriset är som lägst nu', `${ore(bil.pris)} öre/kWh i ${zon} till kl ${hh((bil.tim + 1) % 24)}. Dags för tvätt, disk eller laddning.`, new Date(Date.parse(bil.start)), { mal: 'dag', dag: d });
        if (notis.hog) lagg(7001 + i * 2, 'Elpriset är som högst nu', `${ore(dyr.pris)} öre/kWh i ${zon} till kl ${hh((dyr.tim + 1) % 24)}. Vänta med det som drar mycket el.`, new Date(Date.parse(dyr.start)), { mal: 'dag', dag: d });
      });
      // billig och dyr dag på väg: dygnets snitt mot snittet för alla dygn framåt, kl 18 två dagar före
      const dygn = [...new Set(S.lista.map((r) => r.dag))].map((d) => ({ d, k: dagarFram(d), s: medel(S.lista.filter((r) => r.dag === d).map((r) => r.pris)), riktigt: S.lista.filter((r) => r.dag === d).every((r) => r.riktigt) }));
      const ref = medel(dygn.map((x) => x.s));
      const orsak = D.paverkan?.handelser?.find((h) => ['mycket', 'stor'].includes(h.niva))?.rubrik;
      for (const x of dygn) {
        if (x.k < 2 || x.riktigt) continue;
        // texten läses två dagar före dygnet: veckodag och datum, inte «om N dagar»
        const nar = klockan(plusDag(x.d, -2), 18), namn = `${vd(x.d)}dag ${datum.format(middag(x.d)).replace(/\.$/, '')}`;
        if (notis.billig && x.s < ref * 0.75) lagg(7100 + x.k, `Billig el på väg: ${namn}`, `Vår prognos för ${zon}: snitt ${ore(x.s)} öre/kWh på ${namn}, mot ${ore(ref)} öre i snitt de närmaste dygnen. Spara tvätt och laddning till dess.`, nar, { mal: 'dag', dag: x.d });
        if (notis.dyr && x.s > ref * 1.3) lagg(7200 + x.k, `Dyr el på väg: ${namn}`, `Vår prognos för ${zon}: snitt ${ore(x.s)} öre/kWh på ${namn}, mot ${ore(ref)} öre i snitt de närmaste dygnen.${orsak ? ` ${orsak}.` : ''}`, nar, { mal: 'dag', dag: x.d });
      }
      // morgondagens priser klara: kl 13.30 varje dag, med vad prognosen sa för dygnet efter
      if (notis.morgon && !pushAktiv()) {   // med servernotiser kommer den från servern, med de riktiga priserna
        for (let i = 0; i < 7; i++) {
          const d = plusDag(idag, i), dEfter = plusDag(d, 1);
          if (i === 0 && D.priser?.[zon]?.[dEfter]?.length) continue;   // redan klara idag
          const tim = S.lista.filter((r) => r.dag === dEfter && !r.riktigt);
          const sa = tim.length >= 20 ? ` Vår prognos sa snitt ${ore(medel(tim.map((r) => r.pris)))} öre/kWh.` : '';
          lagg(7400 + i, 'Morgondagens elpriser är klara', `Se timmarna för ${zon} och när det är billigast att köra.${sa}`, klockan(d, 13, 30), { mal: 'dag', dag: dEfter });
        }
      }
      // bästa tiden för min maskin: 15 min före dygnets billigaste start; mitt i natten (22–07) i stället kl 21.30 kvällen före
      if (notis.maskin) {
        const B = bastaFonster(S);
        if (!B.fel) {
          // en notis per tillfälle: hamnar två förslag på samma kväll (natten) tas det billigaste
          const per = new Map();
          for (const f of B.perDag.values()) {
            const start = Date.parse(f.start.start), t = sthlm(new Date(start - 15 * 6e4)), natt = t.tim >= 22 || t.tim < 7;
            const k = natt ? (t.tim >= 22 ? t.dag : plusDag(t.dag, -1)) : f.start.start;
            if (!per.has(k) || f.pris < per.get(k).pris) per.set(k, f);
          }
          for (const f of per.values()) {
            const start = Date.parse(f.start.start), t = sthlm(new Date(start - 15 * 6e4));
            const natt = t.tim >= 22 || t.tim < 7;
            const at = natt ? klockan(t.tim >= 22 ? t.dag : plusDag(t.dag, -1), 21, 30) : new Date(start - 15 * 6e4);
            const nar = `kl ${hh(f.start.tim)}–${hh((f.slut.tim + 1) % 24)}`;
            lagg(7300 + Math.max(0, dagarFram(f.start.dag)), natt ? `Billigast i natt ${nar}` : `Billigast om 15 minuter, ${nar}`,
              `${langd} ${langd === 1 ? 'timme' : 'timmar'} för ${ore(f.pris)} öre/kWh i ${zon}${f.riktigt ? '' : ' (prognos)'}. ${EXEMPEL[langd] || ''}`.trim(), at, { mal: 'basta' });
          }
        }
      }
      // prislarmen (s2): i telefonen bara när servern inte skickar dem
      if (!pushAktiv()) larmTider(S).slice(0, 12).forEach(({ k, g, r }, i) => lagg(7500 + i, k === 'under' ? `Elpriset är under ${g} öre nu` : `Elpriset är över ${g} öre nu`,
        `${ore(r.pris)} öre/kWh i ${zon} kl ${hh(r.tim)}–${hh((r.tim + 1) % 24)}. ${k === 'under' ? 'Dags för tvätt, disk eller laddning.' : 'Vänta med det som drar mycket el om du kan.'}`, new Date(Date.parse(r.start)), { mal: 'dag', dag: r.dag }));
      if (ut.length) await N.schedule({ notifications: ut.slice(0, 60) });
    } catch (e) { console.warn('notiser:', e?.message || e); }
  }
  // Notisfrågan efter första Bästa tid (u4, 1.8; RETENTION.md regel 1): appens egen fråga i appens stil, och först
  // på «Ja» kommer iOS-frågan. «Inte nu» frågar igen tidigast om 14 dagar. Bara i appen (lokala notiser finns).
  function ritaNotisKort() {
    const k = $('#notis-kort'), svar = las('notisKortSvar', null);
    const visa = !!LN() && las('bastaProvad', false) && !nagonNotis() && svar !== 'ja' && !(svar && Date.now() - svar < 14 * 864e5);
    k.hidden = !visa;
    if (visa && !k.dataset.sett) { k.dataset.sett = '1'; S8('notiskort_visad'); }
  }
  async function notisKortJa() {
    spara('notisKortSvar', 'ja'); S8('notiskort_ja');
    $('#notis-kort').hidden = true;
    const lag = $('#notis-lag');
    lag.checked = true; await slaPaNotis(lag, 'lag');
    if (!lag.checked) { toast('Notiserna är avstängda för appen. Slå på dem i iPhones Inställningar → Notiser → Elprisprognos.', 6000); return; }
    const m = $('#notis-maskin'); m.checked = true; await slaPaNotis(m, 'maskin');
    toast('🔔 Klart! Du får en notis när elen är billigast. Fler notiser finns under Meny.', 4500);
  }
  // ---------- prislarm vid egen gräns (s2, 1.9) ----------
  // «Säg till när priset går under 50 öre» och «… över 200 öre», i samma pris som appen visar. Med servernotiser
  // skickar servern larmet i tid (den har priserna varje kvart); annars planeras det i telefonen ur de klara priserna
  // för idag och imorgon, första timmen priset går under eller över gränsen.
  const LARM0 = { under: { pa: false, v: 50 }, over: { pa: false, v: 200 } };
  const larm = { under: { ...LARM0.under, ...(las('larm', {})?.under || {}) }, over: { ...LARM0.over, ...(las('larm', {})?.over || {}) } };
  const nagonNotis = () => NOTISER.some((k) => notis[k]) || larm.under.pa || larm.over.pa;
  function ritaLarm() {
    for (const k of ['under', 'over']) {
      $(`#larm-${k}`).checked = larm[k].pa;
      $(`#larm-${k}-v`).textContent = larm[k].v;
      $(`#larm-${k}-text`).textContent = larm[k].pa ? `${larm[k].v} öre/kWh (${prisSort()})` : `Välj en gräns i öre/kWh`;
      $(`#larm-${k}-steg`).hidden = !larm[k].pa;
    }
  }
  function larmTider(S) {
    const ut = [], tim = S.lista.filter((r) => r.riktigt);
    for (const k of ['under', 'over']) {
      if (!larm[k].pa) continue;
      const g = larm[k].v;
      for (let i = 1; i < tim.length; i++) {
        if (Date.parse(tim[i].start) - Date.parse(tim[i - 1].start) !== 36e5) continue;
        const a = ore(tim[i - 1].pris), b = ore(tim[i].pris);
        if (k === 'under' ? a >= g && b < g : a <= g && b > g) ut.push({ k, g, r: tim[i] });
      }
    }
    return ut;
  }
  async function notisLov() {
    const N = LN();
    if (!N) { toast(native() ? 'Notiser kräver den senaste versionen av appen.' : 'Notiser fungerar i iPhone-appen.'); return false; }
    let p = await N.checkPermissions().catch(() => null);
    if (p?.display !== 'granted') { p = await N.requestPermissions().catch(() => null); S8(p?.display === 'granted' ? 'notis_ja' : 'notis_nej'); }
    if (p?.display !== 'granted') { toast('Appen får inte skicka notiser. Slå på det i iPhones Inställningar → Notiser → Elprisprognos.', 6000); return false; }
    return true;
  }
  async function slaPaLarm(k, ruta) {
    if (ruta.checked && !(await notisLov())) ruta.checked = false;
    larm[k].pa = ruta.checked; spara('larm', larm);
    if (ruta.checked) { S8('larm_' + k); marke('notis'); }
    ritaLarm(); planeraNotiser(serie()); pushSynk(); pushSkicka();
  }
  for (const k of ['under', 'over']) $(`#larm-${k}`).addEventListener('change', (e) => slaPaLarm(k, e.target));
  let larmTimer = null;
  document.querySelectorAll('[data-larm]').forEach((b) => b.addEventListener('click', () => {
    const [k, d] = b.dataset.larm.split(':');
    larm[k].v = Math.max(-50, Math.min(900, larm[k].v + +d)); spara('larm', larm); ritaLarm();
    clearTimeout(larmTimer); larmTimer = setTimeout(() => { planeraNotiser(serie()); pushSkicka(); }, 800);
  }));

  // ---------- totalpriset: arket (s3, 1.9) ----------
  const totArk = $('#total-ark');
  const tal = (v) => String(+v.toFixed(1)).replace('.', ',');
  function ritaTotal() {
    for (const k of ['pas', 'nat', 'skatt']) $(`#tot-${k}`).textContent = tal(total[k]);
    const S = serie(), nu = Date.now(), kv = S.kvartar.find((k) => Date.parse(k.start) <= nu && nu < Date.parse(k.slut));
    $('#tot-exempel').innerHTML = kv ? `Just nu i ${zon}: <b>${Math.round(kv.pris * 125)} öre</b> spotpris med moms → <b>${Math.round((kv.pris * 100 + total.nat + total.skatt + total.pas) * 1.25)} öre/kWh</b> totalt.` : '';
    $('#tot-pa').textContent = totalPa() ? 'Visa spotpriset i stället' : 'Visa totalpris';
  }
  function oppnaTotal() { ritaTotal(); visaArk(totArk); S8('total_oppnad'); spara('totalSett', true); }
  document.querySelectorAll('[data-tot]').forEach((b) => b.addEventListener('click', () => {
    const [k, d] = b.dataset.tot.split(':');
    total[k] = Math.max(0, Math.min(150, Math.round((total[k] + +d) * 10) / 10)); spara('total', total); ritaTotal();
    if (totalPa()) rita();
  }));
  $('#tot-pa').addEventListener('click', () => {
    total.pa = !totalPa(); if (total.pa) moms = true;
    spara('total', total); spara('moms', moms); S8(total.pa ? 'total_pa' : 'total_av');
    stangArk(totArk); ritaLarm(); medAnimation(rita); pushSkicka();
  });
  $('#tot-stang').addEventListener('click', () => stangArk(totArk));
  totArk.addEventListener('click', (e) => { if (e.target === totArk) stangArk(totArk); });
  $('#total-knapp').addEventListener('click', () => { stangArk($('#ark')); setTimeout(oppnaTotal, 240); });
  async function slaPaNotis(ruta, nyckel) {
    const N = LN(), info = $('#notis-info');
    info.hidden = true;
    if (ruta.checked && N) {
      let p = await N.checkPermissions().catch(() => null);
      if (p?.display !== 'granted') { p = await N.requestPermissions().catch(() => null); S8(p?.display === 'granted' ? 'notis_ja' : 'notis_nej'); }
      if (p?.display !== 'granted') {
        ruta.checked = false;
        info.hidden = false; info.textContent = 'Appen får inte skicka notiser. Slå på det under Inställningar → Notiser → Elprisprognos.';
      }
    } else if (ruta.checked && !N) {
      ruta.checked = false; info.hidden = false;
      info.textContent = native() ? 'Notiser kräver den senaste versionen av appen – uppdatera den i App Store.' : 'Notiser fungerar i iPhone-appen.';
    }
    notis[nyckel] = ruta.checked;
    spara('notis_' + nyckel, ruta.checked);
    if (ruta.checked) marke('notis');
    planeraNotiser(serie());
    pushSynk();
    ritaNotisKort();
  }

  // ---------- servernotiser (grundregel 5 + bonus 15, 1.3) ----------
  // Telefonens pushkod skickas till elprisprognos.8bitcat.io (app/server/) när någon notis är på. Servern skickar
  // «Morgondagens elpriser» med de riktiga priserna när de är klara (ca 13–14) och «Vi saknar dig» efter 3, 7 och 14
  // dagar utan appen. När servern har koden planeras inte de lokala morgon- och kom-tillbaka-notiserna (inga dubbletter).
  // Lovet ges via notisrutorna: LocalNotifications frågar om samma iOS-lov som push behöver.
  const PUSH = 'https://elprisprognos.8bitcat.io';
  const PN = () => plug('PushNotifications');
  let pushKod = las('pushKod', null), pushLyssnar = false;
  const pushAktiv = () => !!(PN() && pushKod && las('pushOk', false));
  async function pushSkicka() {
    if (!pushKod || !PN()) return;
    const pa = nagonNotis();
    // prislarmet till servern: gränsen i spotpris utan moms (öre), och gränsen som den visas i appen (för texten)
    const L = (k) => (larm[k].pa ? { s: Math.round(tillSek(larm[k].v) * 1000) / 10, v: larm[k].v } : null);
    try {
      const r = await fetch(PUSH + '/token', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: pushKod, zon, moms, morgon: !!notis.morgon, tz: new Date().getTimezoneOffset(), on: pa, larm: { under: L('under'), over: L('over') } }) });
      const ok = r.ok && pa;
      if (ok !== las('pushOk', false)) { spara('pushOk', ok); planeraNotiser(serie()); }
    } catch { /* utan nät: nästa start */ }
  }
  async function pushSynk() {
    const P = PN();
    if (!P) return;
    if (!nagonNotis()) { await pushSkicka(); return; }
    try {
      if ((await P.checkPermissions())?.receive !== 'granted') return;
      if (!pushLyssnar) {
        pushLyssnar = true;
        await P.addListener('registration', (t) => { if (t?.value) { pushKod = t.value; spara('pushKod', pushKod); pushSkicka(); } });
        await P.addListener('registrationError', (e) => console.warn('push:', e?.error || e));
        await P.addListener('pushNotificationActionPerformed', (a) => { S8('notis_oppnad'); const typ = a?.notification?.data?.typ; gaTill(typ === 'morgon' ? { mal: 'dag', dag: plusDag(sthlm().dag, 1) } : typ === 'larm' ? { mal: 'topp' } : null); });
      }
      await P.register();
    } catch (e) { console.warn('push:', e?.message || e); }
  }

  // ---------- alla elområden: träffsäkerhet nu och över tid (api/v1/sakerhet.json) ----------
  const ZONFARG = { SE1: '#38bdf8', SE2: '#a78bfa', SE3: '#f59e0b', SE4: '#f43f5e' };
  function ritaZonSakerhet() {
    const Z = D.sakerhet?.zoner;
    if (!Z) { $('#zon-sakerhet').replaceChildren(); $('#zon-tid').replaceChildren(); return; }
    // samma period för alla fyra (jämförbart); annars varje områdes egen mätning
    const rader = (z) => (Z[z]?.jamforbar?.dygn?.length ? Z[z].jamforbar.dygn : Z[z]?.dygn) || [];
    const fel = (z, h) => { const r = rader(z).find((x) => x.h === h); return r ? `± ${oreD(r.medelfel)} öre` : '–'; };
    const jf = Z.SE3?.jamforbar;
    $('#zon-tabell-text').textContent = jf ? `Hur mycket dygnets snittpris i snitt har missat, i öre, mätt på samma period för alla fyra `
      + `(${MAN[+jf.fran.slice(5, 7) - 1]} ${jf.fran.slice(0, 4)}–${MAN[+jf.till.slice(5, 7) - 1]} ${jf.till.slice(0, 4)}), och hur varje område räknas.` : '';
    $('#zon-sakerhet').innerHTML = `<table class="zontab"><tr><th>Område</th><th>1 dygn</th><th>3 dygn</th><th>7 dygn</th><th>10 dygn</th></tr>`
      + ZONER.filter((z) => Z[z]).map((z) => `<tr class="${z === zon ? 'vald' : ''}"><td><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${ZONFARG[z]};margin-right:5px"></i>${z}</td>`
        + [1, 3, 7, 10].map((h) => `<td>${fel(z, h)}</td>`).join('') + `</tr><tr class="metod"><td colspan="5">${esc(Z[z].metod)}</td></tr>`).join('') + '</table>';
    // över tid: felet dygn 1–3 per månad och område
    const man = [...new Set(ZONER.flatMap((z) => (Z[z]?.manader || []).map((m) => m.manad)))].sort();
    if (man.length < 2) { $('#zon-tid').replaceChildren(); return; }
    const B = 340, H = 150, V = 28, U = 16, T = 8;
    const alla = ZONER.flatMap((z) => (Z[z]?.manader || []).map((m) => m.kort).filter((v) => v != null));
    const max = Math.max(0.1, ...alla) * 1.1;
    const x = (m) => V + (man.indexOf(m) / (man.length - 1)) * (B - V - 6);
    const y = (v) => H - U - (v / max) * (H - U - T);
    const svg = el('svg', { viewBox: `0 0 ${B} ${H}`, role: 'img', 'aria-label': 'Prognosfelet per månad och elområde' });
    const steg = niceSteg(oreD(max));
    for (let v = 0; v <= oreD(max); v += steg) { const yy = y(v / 100 / faktor()); svg.append(el('line', { class: 'rutnat', x1: V, x2: B, y1: yy, y2: yy }), el('text', { class: 'axel', x: V - 4, y: yy + 3, 'text-anchor': 'end' }, v)); }
    man.forEach((m, i) => { if (i % 2 === 0 || i === man.length - 1) svg.append(el('text', { class: 'axel', x: x(m), y: H - 3, 'text-anchor': 'middle' }, MAN[+m.slice(5, 7) - 1])); });
    for (const z of ZONER) {
      const pts = (Z[z]?.manader || []).filter((m) => m.kort != null).map((m) => `${x(m.manad).toFixed(1)},${y(m.kort).toFixed(1)}`);
      if (pts.length > 1) svg.append(el('polyline', { class: 'zonlinje', points: pts.join(' '), stroke: ZONFARG[z], 'stroke-width': z === zon ? 2.8 : 1.6, opacity: z === zon ? 1 : 0.75 }));
    }
    $('#zon-tid').replaceChildren(svg);
    $('#zon-tid-forklaring').innerHTML = ZONER.filter((z) => Z[z]).map((z) => `<span><i style="background:${ZONFARG[z]}"></i>${z}</span>`).join('');
    $('#zon-tid-text').textContent = `Medelfelet för dygnets snittpris 1–3 dygn i förväg, månad för månad sedan ${MAN[+man[0].slice(5, 7) - 1]} ${man[0].slice(0, 4)}, i öre. `
      + 'Felet följer årstiden: när priserna är höga och svänger mycket (som i november) blir felet i öre större. Månaderna före de skarpa prognoserna är mätta i efterhand på historiken, med bara det som var känt varje morgon.';
  }

  // ---------- allt ----------
  function ritaVal() {
    document.querySelectorAll('#zoner [data-z]').forEach((b) => b.classList.toggle('vald', b.dataset.z === zon));
    document.querySelectorAll('#spann [data-n]').forEach((b) => b.classList.toggle('vald', +b.dataset.n === spann));
    document.querySelectorAll('#langder [data-t]').forEach((b) => b.classList.toggle('vald', +b.dataset.t === langd));
    document.querySelectorAll('#perioder [data-p]').forEach((b) => b.classList.toggle('vald', b.dataset.p === period));
    const m = $('#moms'); m.textContent = totalPa() ? 'totalpris' : moms ? 'inkl. moms' : 'exkl. moms'; m.setAttribute('aria-pressed', String(moms || totalPa())); m.classList.toggle('vald', moms || totalPa());
  }
  function rita() {
    const S = serie();
    ritaVal(); ritaNu(S); ritaLaget(); ritaOversikt(S); ritaDagar(S); ritaBasta(S); ritaKostnad(S); ritaMarken(); ritaTraning(); ritaOm(); ritaZonSakerhet(); ritaKop(); ritaJul();
    ritaKorthet(); ritaLarm(); ritaHistorik(); ritaSpar(); ritaPlus(); delaWidget(); if (D.hamtad) sparaBesok();
    planeraNotiser(S);
    const u = (prognosFor() || D.senaste?.SE3)?.utfardad;
    $('#uppdaterad').textContent = (u ? `Senaste prognosen gjordes ${datum.format(middag(u.slice(0, 10))).replace(/\.$/, '')} kl ${u.slice(11, 16)}. ` : '')
      + (D.hamtad ? `Hämtad ${new Date(D.hamtad).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })}.` : '');
    $('#omrade-text').textContent = (totalPa() ? `Totalpris i ${ZONNAMN[zon]}: spotpris + ${total.pas} öre påslag + ${total.nat} öre nätavgift + ${String(total.skatt).replace('.', ',')} öre energiskatt, allt med 25 % moms.` : `Spotpris i ${ZONNAMN[zon]} ${moms ? 'med 25 % moms men ' : ''}utan nätavgift och energiskatt.`) + ' Riktiga priser: Nord Pool via elprisetjustnu.se.';
  }

  // ---------- inbyggda delar ----------
  const native = () => !!window.Capacitor?.isNativePlatform?.();
  const plug = (n) => (native() ? window.Capacitor?.Plugins?.[n] || null : null);
  function annonsHojd() { return 0; }
  function toppHojd() { return $('#topp').offsetHeight; }

  // ---------- betygsfrågan (Carl 2026-12-07, steg 2 för fler nedladdningar) ----------
  // Apples egen ruta «Gillar du Elprisprognos?» (SKStoreReviewController via @capacitor-community/in-app-review,
  // appen 1.1+, samma mönster som Pixelcitys js/core/betyg.js). Den visas bara när användaren har öppnat appen minst
  // tre olika dagar och just tittat på prognosen (öppnat ett dygn, valt 7/alla dygn eller fått bästa tiden för en
  // maskin) för minst tredje gången, aldrig medan ett ark är öppet, och högst var 120:e dag. Apple visar den dessutom
  // högst tre gånger om året. I 1.0 (utan tillägget) och på webben händer ingenting.
  const BETYG_DAGAR = 120;
  const betyg = las('betyg', {}) || {};          // { dagar: antal olika dagar, sist: 'YYYY-MM-DD', tittat, senast: ms, n }
  if (betyg.sist !== sthlm().dag) { betyg.dagar = (betyg.dagar | 0) + 1; betyg.sist = sthlm().dag; spara('betyg', betyg); }
  function betygOgonblick(orsak) {
    betyg.tittat = (betyg.tittat | 0) + 1;
    spara('betyg', betyg);
    const P = plug('InAppReview') || window.__betygTest || null;   // (__betygTest: provkörningen i webbläsaren)
    if (!P?.requestReview || !harPrognos()) return false;
    if ((betyg.dagar | 0) < 3 || betyg.tittat < 3) return false;                    // inte för en ny användare
    if (betyg.senast && Date.now() - betyg.senast < BETYG_DAGAR * 864e5) return false;   // högst var 120:e dag
    if (document.querySelector('.ark:not([hidden])')) return false;
    betyg.senast = Date.now(); betyg.n = (betyg.n | 0) + 1; betyg.orsak = String(orsak || '').slice(0, 12);
    spara('betyg', betyg);
    setTimeout(() => { try { P.requestReview()?.catch?.(() => {}); S8('betyg_fragad'); } catch { /* ok */ } }, 1500);
    return true;
  }

  // ---------- köp: lås upp prognosen (Carl 2026-12-03) ----------
  // Allt är gratis i 14 dagar från första starten. Sedan är de klara priserna och prognosen för imorgon gratis, och
  // prognosen längre fram låses upp med ett engångsköp: 4 dygn 9 kr, 7 dygn 19 kr, 10 dygn 29 kr. Den som köpt en
  // kortare nivå betalar mellanskillnaden (uppgraderingsköp). Köpen följer Apple-kontot (Återställ köp).
  // Avstängt tills app/installningar.json säger "betalning": true («vi ska kunna slå på det lite senare»), och inget
  // låses om butiken (StoreKit via @capgo/native-purchases, finns från version 1.1) eller Apples priser saknas.
  const SKU = 'io.eightbitcat.elprisprognos.';
  const PLUS = SKU + 'plus';   // Plus (p6, 1.4): låsskärmens widget och Live Activity «Bästa tid»
  const nativ = () => plug('ElprisNativ');
  let harPlus = !!las('plus', false);
  let widgetSist = '', widgetTimer = null;
  const KOP = [
    { sku: SKU + 'prognos4', niva: 4, fran: 0 }, { sku: SKU + 'prognos7', niva: 7, fran: 0 }, { sku: SKU + 'prognos10', niva: 10, fran: 0 },
    { sku: SKU + 'uppgradering.4till7', niva: 7, fran: 4 }, { sku: SKU + 'uppgradering.4till10', niva: 10, fran: 4 },
    { sku: SKU + 'uppgradering.7till10', niva: 10, fran: 7 },
  ];
  // anonym statistik till stats.8bitcat.io (grundregel 10, 2026-12-13): slumpat id, vilka dagar appen används, händelser
  const S8 = (h) => { try { window.stats8?.h(h); } catch { /* ok */ } };
  try { const f = las('forstaStart', null); window.stats8?.start('elprisprognos', { version: `${CFG.version} (${CFG.webVersion})`, befintlig: !!f, forsta: f ? new Date(f) : undefined }); } catch { /* ok */ }
  const forstaGangen = !las('forstaStart', null);   // ny installation → guiden visas (grundregel 1)
  if (forstaGangen) spara('forstaStart', new Date().toISOString());
  let kopt = las('kopt', { niva: 0 });
  let butikPriser = null;   // sku → Apples prissträng («9,00 kr»), när produkterna är hämtade
  const butik = () => plug('NativePurchases');
  // TestFlight-läget (Carl 2026-12-08): i ett TestFlight-bygge (window.__testflight, sätts av MainViewController i
  // AppDelegate.swift) är låset på utan provperiod och annonserna är Googles testannonser, oavsett vad som gäller för
  // App Store-användarna. Kan ändras med "testflight": {…} i app/installningar.json.
  const testflight = () => window.__testflight === true;
  const kopInst = () => ({ betalning: false, provdagar: 14, gratisDygn: 2, ...(D.app || {}),
    ...(testflight() ? { betalning: true, provdagar: 0, annonsTest: true, ...(D.app?.testflight || {}) } : {}) });
  // i TestFlight-läget räknas köpen bort (de skulle dölja annonsknappen), utom med "testflight": {"kop": true}
  const niva = () => (testflight() && !kopInst().kop ? 0 : kopt.niva);
  const provKvar = () => kopInst().provdagar - Math.floor((Date.now() - Date.parse(las('forstaStart', new Date().toISOString()))) / 864e5);
  const kopPa = () => !!(kopInst().betalning && butik() && butikPriser);
  // ---------- belöningsannonsen (Carl 2026-12-07: «låsa upp dagarna framåt om man kollar på en belöningsannons? så
  // får man dem upplåsta i 12 timmar») ----------
  // AdMob-enheten «Reward» (package.json elpris.admob.belonning, @capacitor-community/admob, appen 1.2+). Hela
  // prognosen, 10 dygn, är upplåst i annonsTimmar (12) från att annonsen är sedd. Googles SDK märker enhets-id:t som
  // spårning, så Apples spårningsfråga krävs – den ställs först när man själv trycker «Titta på en annons» (appen är
  // då garanterat aktiv; 1.0 avvisades när frågan vid start inte syntes på iPad), sedan Googles samtycke (EU).
  // Säger man nej blir annonsen inte personanpassad (npa). Stängs av med "annons": false i app/installningar.json.
  const annonser = () => plug('AdMob') || window.__annonsTest || null;   // (__annonsTest: provkörningen i webbläsaren)
  const annonsPa = () => !!(kopInst().annons !== false && annonser() && CFG.admob?.belonning);
  const lasPa = () => !!(kopInst().betalning && (kopPa() || annonsPa()));
  // testannonser (Googles test-enhet) medan vi provar i TestFlight: "annonsTest": true i app/installningar.json
  const annonsTest = () => CFG.admob?.test !== false || kopInst().annonsTest === true;
  const annonsEnhet = () => (annonsTest() ? 'ca-app-pub-3940256099942544/1712485313' : CFG.admob.belonning);
  let annonsTill = +las('annonsTill', 0) || 0;
  const annonsAktiv = () => Date.now() < annonsTill;
  let annonsStartad = false, annonsVisas = false;
  const klock = (ms) => new Date(ms).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
  let annonsSlut = null;
  function planeraAnnonsSlut() {   // när de 12 timmarna gått låses dygnen igen utan att appen behöver startas om
    clearTimeout(annonsSlut);
    if (annonsAktiv()) annonsSlut = setTimeout(() => { rita(); ritaKop(); }, annonsTill - Date.now() + 1000);
  }
  // hur många dygn framåt prognosen visas (Infinity = allt)
  function synligaDygn() {
    if (!lasPa() || niva() >= 10 || provKvar() > 0 || annonsAktiv() || julGavaAktiv()) return Infinity;
    return Math.max(niva(), kopInst().gratisDygn);
  }
  function kopRad(S) {
    if (!lasPa() || niva() >= 10) return '';
    if (annonsAktiv() && provKvar() <= 0) return ` <span class="liten-rad">Hela prognosen är upplåst till kl ${klock(annonsTill)}.</span>`;
    if (julGavaAktiv() && provKvar() <= 0) return ' <span class="liten-rad">🎁 Dagens gåva: hela prognosen är upplåst till midnatt.</span>';
    if (S.lasta?.length && kopKortSyns()) return '';   // p3: köpkortet direkt under ersätter knappen
    if (S.lasta?.length) return `<button class="knapp primar las-upp" data-kop="knapp">🔒 ${S.lasta.length} dygn till är låsta${billigast() ? ` – lås upp från ${billigast()}` : ''}</button>`;
    const k = provKvar();
    return k > 0 ? ` <span class="liten-rad">Hela prognosen är gratis i ${k} ${k === 1 ? 'dag' : 'dagar'} till.</span>` : '';
  }
  async function hamtaProdukter() {
    const P = butik();
    if (!P || !kopInst().betalning || butikPriser) return;
    try {
      const r = await P.getProducts({ productIdentifiers: [...KOP.map((k) => k.sku), PLUS], productType: 'inapp' });
      const m = {};
      for (const x of r?.products || []) if (x?.identifier) m[x.identifier] = String(x.priceString || '');
      if (Object.keys(m).length) { butikPriser = m; rita(); ritaKop(); ritaPlus(); }
    } catch { /* butiken svarar inte: inget låses */ }
  }
  function sattNiva(n) { if (n !== kopt.niva) { kopt = { niva: n }; spara('kopt', kopt); rita(); } ritaKop(); }
  // det som Apple-kontot äger nu (återbetalt räknas inte); sänker bara nivån när Apple faktiskt svarat
  async function lasKopen({ aterstall = false } = {}) {
    const P = butik();
    if (!P) return null;
    if (aterstall) await P.restorePurchases();
    const r = await P.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
    let n = 0;
    for (const tx of r?.purchases || []) { const k = KOP.find((x) => x.sku === tx?.productIdentifier); if (k && !tx.revocationDate) n = Math.max(n, k.niva); }
    sattPlus((r?.purchases || []).some((tx) => tx?.productIdentifier === PLUS && !tx.revocationDate));
    // p1: ett köp som syns hos Apple men inte kom in via kopa() (purchaseProduct kastade fel eller svarade aldrig)
    if (n > kopt.niva && !aterstall && !kopPagar) S8('kop_ny_' + n);
    if (n > kopt.niva) { const f = synligaSet(); kopt = { niva: n }; spara('kopt', kopt); firaKop(f, n); return n; }
    sattNiva(n);
    return n;
  }
  const kopStatus = (t) => { $('#kop-status').textContent = t; $('#kop-kort-status').textContent = t; };
  async function kopa(k) {
    const P = butik();
    if (!P || !k) return;
    kopStatus('Öppnar App Store …');
    S8('kop_tryckt_' + k.niva); kopPagar = true;
    try {
      await P.purchaseProduct({ productIdentifier: k.sku, productType: 'inapp', quantity: 1 });
      S8('kop'); S8('kop_' + k.niva);
      if (k.niva > kopt.niva) { const f = synligaSet(); kopt = { niva: k.niva }; spara('kopt', kopt); firaKop(f, k.niva); } else ritaKop();
      kopStatus(tackText());
    } catch (e) {
      const m = String(e?.message || e || '');
      S8(/pending|deferred/i.test(m) ? 'kop_vantar' : /cancel/i.test(m) ? 'kop_avbrutet' : 'kop_fel');
      kopStatus(/pending|deferred/i.test(m) ? 'Köpet väntar på godkännande och kommer in när det är klart.' : /cancel/i.test(m) ? '' : 'Köpet gick inte igenom. Försök igen om en stund.');
      // köpet kan ha gått igenom ändå (nätet, StoreKit): fråga Apple vad kontot äger
      setTimeout(() => { lasKopen().catch(() => {}); }, 2500);
    } finally { kopPagar = false; }
  }
  let kopPagar = false;
  // p2: säg vad man faktiskt ser – prognosen räcker upp till 10 dygn från morgonens körning, så på kvällen kan det
  // vara 9 dygn framåt. Tacket säger till och med vilket datum.
  function tackText() {
    const S = serie(), sista = S.lista.length ? S.lista[S.lista.length - 1].dag : null;
    return sista ? `Tack! Nu ser du prognosen till och med ${vd(sista)} ${datum.format(middag(sista)).replace(/\.$/, '')}, ${dagarFram(sista)} dygn framåt.` : 'Tack! Prognosen är upplåst.';
  }
  // a7: köpkortet fälls ihop och de nya dygnen ritas in i diagrammet ett i taget
  const synligaSet = () => new Set(serie().lista.map((r) => r.dag));
  function firaKop(fore, till) {
    const kort = $('#kop-kort');
    if (!kort.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) { kort.style.maxHeight = kort.scrollHeight + 'px'; requestAnimationFrame(() => kort.classList.add('fall-ihop')); }
    setTimeout(() => {
      kort.classList.remove('fall-ihop'); kort.style.maxHeight = '';
      const S = serie({ alla: true });
      nyaDygn = new Set(S.lista.map((r) => r.dag).filter((d) => !fore.has(d) && dagarFram(d) <= (till >= 10 ? 99 : till)));
      medAnimation(() => rita());
      ritaKop();
      stangArk($('#kop-ark'));
      setTimeout(() => toast(tackText(), 5000), 300);
    }, 380);
  }
  // köpen man kan göra från nivån man har (4/7/10 dygn eller uppgraderingar), lägst först
  const kopVal = () => KOP.filter((x) => x.fran === niva() && x.niva > niva() && butikPriser?.[x.sku]);
  const billigast = () => (kopPa() ? butikPriser[kopVal()[0]?.sku] || '' : '');
  const kopKnapp = (x, n) => `<button class="knapp kop-knapp${x.niva === 10 ? ' primar' : ''}" data-sku="${x.sku}"><span>${n ? `Uppgradera till ${x.niva === 10 ? 'hela prognosen' : x.niva + ' dygn'}` : x.niva === 10 ? 'Hela prognosen, upp till 10 dygn' : `Prognos ${x.niva} dygn framåt`}</span><b>${esc(butikPriser[x.sku])}</b></button>`;
  // Köpkortet under diagrammet (Carl 2026-12-13: «lägg istället tydligt att man kan köpa prognosen»): syns så fort
  // köpen är på och allt inte är upplåst, även under provperioden, med priserna direkt på knapparna.
  function ritaKopKort() {
    const kort = $('#kop-kort'), n = niva(), val = kopVal();
    kort.hidden = !(lasPa() && kopPa() && n < 10 && val.length);
    if (kort.hidden) return;
    const k = provKvar(), g = kopInst().gratisDygn;
    const gratis = g === 2 ? 'Idag, imorgon och i övermorgon är alltid gratis' : `Prognosen ${g} dygn framåt är alltid gratis`;
    $('#kop-kort-rubrik').textContent = n ? `Se prognosen längre fram` : 'Se hela prognosen, upp till 10 dygn framåt';
    if (!kort.dataset.sett) { kort.dataset.sett = '1'; S8('kop_kort_sett'); }
    $('#kop-kort-text').textContent = n ? `Du ser prognosen ${n} dygn framåt. Uppgradera så ser du längre fram, för alltid.`
      : k > 0 ? `Just nu är hela prognosen gratis i ${k} ${k === 1 ? 'dag' : 'dagar'} till. Sedan: ${gratis.charAt(0).toLowerCase() + gratis.slice(1)}, och resten låser du upp för alltid med ett engångsköp.`
        : `${gratis}. Lås upp fler dygn för alltid med ett engångsköp.`;
    $('#kop-kort-val').innerHTML = val.map((x) => kopKnapp(x, n)).join('');
  }
  function ritaKop() {
    ritaKopKort();
    $('#reklam-text').textContent = 'Appen visar ingen reklam och sparar inga uppgifter om dig. Den skickar anonym statistik (ett slumpat id och vilka dagar appen används) för att bli bättre.';
    const pa = lasPa();
    $('#kop-inst').hidden = !pa;
    if (!pa) return;
    const n = niva(), k = provKvar(), timmar = kopInst().annonsTimmar || 12;
    const gratis = kopInst().gratisDygn === 2 ? 'Idag, imorgon och i övermorgon är alltid gratis.' : `Prognosen ${kopInst().gratisDygn} dygn framåt är alltid gratis.`;
    const lage = n >= 10 ? 'Du har låst upp hela prognosen, upp till 10 dygn framåt. Tack!'
      : k > 0 ? `Provperiod: hela prognosen är gratis i ${k} ${k === 1 ? 'dag' : 'dagar'} till.`
        : annonsAktiv() ? `Hela prognosen är upplåst till kl ${klock(annonsTill)} tack vare annonsen.`
          : n ? `Du har låst upp prognosen ${n} dygn framåt.` : gratis;
    $('#kop-inst-text').textContent = lage;
    $('#kop-inst-knapp').hidden = n >= 10;
    const satt = [];
    if (n < 10 && annonsPa()) satt.push(`Titta på en kort annons så ser du hela prognosen, upp till 10 dygn, i ${timmar} timmar.`);
    if (n < 10 && kopPa()) satt.push('Med ett engångsköp ser du prognosen längre fram för alltid, i alla elområden och på alla dina enheter med samma Apple-ID.');
    $('#kop-text').textContent = `${lage} ${satt.join(' ')}`;
    const visaAnnonsKnapp = n < 10 && annonsPa() && !annonsVisas;
    $('#kop-annons').hidden = !visaAnnonsKnapp;
    $('#kop-annons').innerHTML = `<span>▶ ${annonsAktiv() ? `Titta på en till – ${timmar} timmar från nu` : 'Titta på en annons'}</span><b>${timmar} tim gratis</b>`;
    $('#kop-val').innerHTML = kopVal().map((x) => kopKnapp(x, n)).join('');
    $('#kop-aterstall').hidden = !kopPa();
  }
  // p1: kop_visad_<varifrån> (knapp, kort, rader, diagram, basta, kostnad, inst, jul)
  function oppnaKop(fran = 'okant') { if (!lasPa()) return; S8('kop_visad_' + String(fran).replace(/[^a-z]/g, '').slice(0, 12)); kopStatus(''); ritaKop(); visaArk($('#kop-ark')); }
  const kopKortSyns = () => lasPa() && kopPa() && niva() < 10 && kopVal().length > 0;

  // annonsen: spårningsfrågan och samtycket bara första gången, sedan hämtas och visas en belöningsannons
  async function startaAnnonser(A) {
    if (annonsStartad) return;
    let info = await A.requestConsentInfo?.().catch(() => null);               // Googles samtycke (EU/EES)
    if (info?.status === 'REQUIRED' && info.isConsentFormAvailable) info = await A.showConsentForm().catch(() => info);
    if (info?.privacyOptionsRequirementStatus === 'REQUIRED') { spara('annonsval', true); $('#annonsval').hidden = false; }
    const t = await A.trackingAuthorizationStatus?.().catch(() => null);       // Apples spårningsfråga (ATT)
    if (t?.status === 'notDetermined') await A.requestTrackingAuthorization().catch(() => {});
    await A.initialize({ initializeForTesting: annonsTest() });
    annonsStartad = true;
  }
  async function visaAnnons() {
    const A = annonser();
    if (!A || annonsVisas) return;
    annonsVisas = true; ritaKop();
    kopStatus('Hämtar annonsen …');
    try {
      await startaAnnonser(A);
      const t = await A.trackingAuthorizationStatus?.().catch(() => null);
      await A.prepareRewardVideoAd({ adId: annonsEnhet(), isTesting: annonsTest(), npa: t?.status !== 'authorized' });
      kopStatus('');
      await A.showRewardVideoAd();                         // klar när annonsen är sedd (avbruten = fel)
      annonsTill = Date.now() + (kopInst().annonsTimmar || 12) * 3600e3;
      spara('annonsTill', annonsTill);
      planeraAnnonsSlut();
      rita();
      kopStatus(`Klart! Hela prognosen är upplåst till kl ${klock(annonsTill)}.`);
    } catch (e) {
      const m = `${e?.code || ''} ${e?.message || e || ''}`;
      kopStatus(/CANCEL|dismissed before/i.test(m) ? 'Annonsen stängdes innan den var slut, så inget låstes upp.'
        : String(e?.code) === '1' || /no fill|no ad to show|not ready|failed to load/i.test(m) ? 'Det finns ingen annons just nu. Försök igen om en stund.'
          : 'Annonsen gick inte att visa just nu. Försök igen om en stund.');
    } finally {
      annonsVisas = false; ritaKop();
    }
  }

  // ---------- knappar ----------
  document.querySelectorAll('#zoner [data-z]').forEach((b) => b.addEventListener('click', () => {
    zon = b.dataset.z; spara('zon', zon); trZon = null;
    oppen = null; spara('oppen', null);
    medAnimation(rita); sagZon(zon); pushSkicka();
  }));
  // Vad kostar det?, sparmärken och teman (1.6)
  $('#maskiner').addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    maskin = b.dataset.m; spara('maskin', maskin); S8('maskin_' + maskin);
    const provade = new Set(las('provade', [])); provade.add(maskin); spara('provade', [...provade]);
    nyttSett();
    ritaKostnad(serie());
    marke('forsta');
    if (maskin === 'egen') marke('egen');
    if (MASKINER.every((m) => provade.has(m.id))) marke('alla');
    betygOgonblick('maskin');
  });
  document.querySelectorAll('[data-egen]').forEach((b) => b.addEventListener('click', () => {
    const [k, d] = b.dataset.egen.split(':');
    if (k === 'kw') egen.kw = Math.min(11, Math.max(0.5, Math.round((egen.kw + +d) * 2) / 2));
    else egen.t = Math.min(8, Math.max(1, egen.t + +d));
    spara('egen', egen); ritaKostnad(serie());
  }));
  $('#kostnad').addEventListener('click', (e) => { if (e.target.closest('[data-kop]')) oppnaKop('kostnad'); if (e.target.closest('[data-total]')) oppnaTotal(); });
  $('#basta').addEventListener('click', (e) => { if (e.target.closest('[data-kop]')) oppnaKop('basta'); if (e.target.closest('[data-live]')) startaLive(); });
  $('#teman').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tema]');
    if (!b || b.disabled) return;
    tema = b.dataset.tema; spara('tema', tema); S8('tema_' + tema); sattTema(); ritaMarken();
  });
  // «Nytt»-märket och nyhetsrutan försvinner när man provat det nya eller stängt rutan
  function nyttSett() { spara('nytt160', true); document.querySelectorAll('.nytt').forEach((x) => { x.hidden = true; }); $('#nyheter').hidden = true; }
  if (las('nytt160', false)) nyttSett();
  $('#nyheter-stang').addEventListener('click', nyttSett);
  $('#nyheter-visa').addEventListener('click', () => { $('#kostnad-kort').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  // s3: knappen växlar exkl. moms → inkl. moms → totalpris → exkl. moms. Första gången totalpriset väljs öppnas arket.
  $('#moms').addEventListener('click', () => {
    if (totalPa()) { total.pa = false; moms = false; }
    else if (!moms) moms = true;
    else if (las('totalSett', false)) total.pa = true;
    else { oppnaTotal(); return; }
    spara('moms', moms); spara('total', total); medAnimation(rita); pushSkicka();
  });
  document.querySelectorAll('#spann [data-n]').forEach((b) => b.addEventListener('click', () => {
    spann = +b.dataset.n; spara('spann', spann); ritaVal(); const S = serie(); medAnimation(() => { ritaOversikt(S); ritaBasta(S); });
    betygOgonblick('spann');
  }));
  document.querySelectorAll('#perioder [data-p]').forEach((b) => b.addEventListener('click', () => {
    period = b.dataset.p; spara('period', period); spara('bastaProvad', true); if (period === 'natt') marke('natt'); ritaVal(); const S = serie(); medAnimation(() => ritaBasta(S)); if (notis.maskin) planeraNotiser(S);
    betygOgonblick('period');
  }));
  document.querySelectorAll('#langder [data-t]').forEach((b) => b.addEventListener('click', () => {
    langd = +b.dataset.t; spara('langd', langd); spara('bastaProvad', true); if (langd === 8) marke('atta'); ritaVal(); const S = serie(); medAnimation(() => ritaBasta(S)); if (notis.maskin) planeraNotiser(S);
    betygOgonblick('langd');
  }));
  $('#dagar').addEventListener('click', (e) => {
    if (e.target.closest('[data-kop]')) return oppnaKop('rader');
    const d = e.target.closest('.dag-rad')?.parentElement?.dataset.d;
    if (!d) return;
    const stanger = oppen === d, mer = $(`.dag[data-d="${d}"] .dag-mer`);
    oppen = stanger ? null : d; spara('oppen', oppen); nyOppnad = oppen;
    const om = () => { const S = serie(); ritaDagar(S); ritaOversikt(S); };
    if (stanger && mer && !matchMedia('(prefers-reduced-motion: reduce)').matches) { mer.classList.add('ihop'); setTimeout(om, 190); } else om();
    if (oppen) S8('dag_oppnad');
    if (oppen) betygOgonblick('dygn');
    if (oppen && dagarFram(oppen) >= 2) marke('prognos');
  });
  const ark = $('#ark');
  $('#installningar').addEventListener('click', () => { visaArk(ark); S8('meny'); });
  const stang = () => stangArk(ark);
  $('#stang').addEventListener('click', stang);
  ark.addEventListener('click', (e) => { if (e.target === ark) stang(); });
  $('#integritet').addEventListener('click', () => window.open(CFG.integritet, '_blank'));
  // «Fler spel från 8bitcat» (grundregel 9): listan kommer från appar.8bitcat.io/flerspel (bara våra spel som är ute,
  // App Store direkt). Den inbyggda listan med egna ikoner är bara reserv utan nät. Betygsätt-knappen (grundregel 8)
  // länkar, frågar aldrig själv. Dela-knappen delar alltid appens riktiga App Store-länk.
  const APP_ID = '6842198520';
  const FS_LANK = (id) => `https://apps.apple.com/se/app/id${id}?pt=129555837&ct=elprisprognos-flerspel&mt=8`;
  const FS_RESERV = [
    ['6818844405', 'pixelcity', 'Pixelcity: Familj & husdjur'], ['6839119728', 'mobilfabriken', 'Mobilfabriken: Tycoon'],
    ['6840295031', 'imperium', 'Imperium: Lagar & Nationer'], ['6843512242', 'eldvakt', 'Last Fire: Survive the Night'],
    ['6843474604', 'moondust', 'Moon Dust Inc'], ['6843678986', 'jupiterincident.lite', '2011 Jupiter Incident Lite'],
    ['6844266864', 'sifferkriget', 'Add & Conquer'], ['6845551031', 'flodstaden', 'Survive the Sea'], ['6845627013', 'kurvkungen', 'Kurvkungen'],
  ].map(([id, b, namn]) => ({ id, bundle: `io.eightbitcat.${b}`, namn, ikon: `flerspel/${id}.jpg`, url: FS_LANK(id) }));
  const FS_VISA = 12;
  let fsAlla = false, fsLista = FS_RESERV;
  const ritaFlerspel = () => {
    const visa = fsAlla ? fsLista : fsLista.slice(0, FS_VISA);
    $('#flerspel').innerHTML = visa.map((a, i) => `<button class="fs" data-i="${i}"><img src="${esc(a.ikon || '')}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span>${esc(a.namn)}</span></button>`).join('');
    const k = $('#flerspel-alla');
    k.hidden = fsAlla || fsLista.length <= FS_VISA;
    k.textContent = `Visa alla ${fsLista.length} spel`;
  };
  ritaFlerspel();
  window.flerspel8?.hamta({ app: 'elprisprognos', bundle: CFG.bundle, reserv: FS_RESERV })
    .then((l) => { if (Array.isArray(l) && l.length) { fsLista = l; ritaFlerspel(); } })
    .catch(() => { /* reserven står kvar */ });
  $('#flerspel-alla').addEventListener('click', () => { fsAlla = true; ritaFlerspel(); });
  $('#flerspel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    const a = b && fsLista[+b.dataset.i];
    if (a) { S8('flerspel'); window.open(a.url || FS_LANK(a.id), '_blank'); }
  });
  $('#dela').addEventListener('click', async () => {
    S8('dela');
    const r = await window.flerspel8?.dela({ id: APP_ID, titel: 'Elprisprognos', text: 'Se elpriset 10 dygn framåt och när det är billigast att tvätta och ladda bilen – Elprisprognos:' });
    if (r === 'kopierad') toast('Länken till appen är kopierad');
  });
  $('#betygsatt').addEventListener('click', () => { S8('betygsatt'); window.open(`https://apps.apple.com/app/id${APP_ID}?action=write-review`, '_blank'); });
  for (const k of NOTISER) { const r = $('#notis-' + k); r.checked = notis[k]; r.addEventListener('change', (e) => slaPaNotis(e.target, k)); }
  document.querySelectorAll('#tr-zon [data-z]').forEach((b) => b.addEventListener('click', () => { trZon = b.dataset.z; ritaTraning(); }));
  document.querySelectorAll('#tr-h [data-h]').forEach((b) => b.addEventListener('click', () => { trH = +b.dataset.h; spara('trH', trH); ritaTraning(); }));
  $('#tr-enhet').addEventListener('click', () => { trEnhet = trEnhet === 'ore' ? 'procent' : 'ore'; spara('trEnhet', trEnhet); ritaTraning(); });
  const pv = $('#paverkan-ark');
  const oppnaPv = () => { if (!D.paverkan) return; ritaPaverkan(); visaArk(pv); pv.querySelector('.ark-inner').scrollTop = 0; };
  $('#laget').addEventListener('click', () => { S8('laget_oppnat'); oppnaPv(); marke('laget'); });
  $('#laget-varning').addEventListener('click', oppnaPv);
  const stangPv = () => stangArk(pv);
  $('#pv-stang').addEventListener('click', stangPv);
  pv.addEventListener('click', (e) => {
    if (e.target === pv) return stangPv();
    const n = e.target.closest('.nyhet');
    if (n) { const l = D.paverkan?.nyheter?.[+n.dataset.i]?.lank; if (/^https:\/\//.test(l || '')) window.open(l, '_blank'); }
  });
  const kopArk = $('#kop-ark');
  $('#kop-val').addEventListener('click', (e) => { const b = e.target.closest('[data-sku]'); if (b) kopa(KOP.find((x) => x.sku === b.dataset.sku)); });
  $('#kop-annons').addEventListener('click', visaAnnons);
  $('#kop-kort-val').addEventListener('click', (e) => { const b = e.target.closest('[data-sku]'); if (b) kopa(KOP.find((x) => x.sku === b.dataset.sku)); });
  $('#kop-kort-aterstall').addEventListener('click', () => $('#kop-aterstall').click());
  // ändra samtycket till annonserna (GDPR) – knappen syns när Google sagt att valet krävs
  if (las('annonsval', false) && annonser()) $('#annonsval').hidden = false;
  $('#annonsval').addEventListener('click', async () => { const A = annonser(); if (!A) return; try { await A.requestConsentInfo(); await A.showPrivacyOptionsForm(); } catch { /* ok */ } });
  $('#kop-aterstall').addEventListener('click', async () => {
    kopStatus('Återställer …');
    try { const n = await lasKopen({ aterstall: true }); kopStatus(n ? `Klart: prognosen ${n} dygn framåt är upplåst.` : 'Det finns inga köp att återställa på det här Apple-ID:t.'); } catch { kopStatus('Det gick inte att återställa just nu.'); }
  });
  $('#kop-stang').addEventListener('click', () => stangArk(kopArk));
  kopArk.addEventListener('click', (e) => { if (e.target === kopArk) stangArk(kopArk); });
  // nytt färgtema (a8) och notisfrågan (u4)
  const temaArk = $('#tema-ark');
  $('#tema-prova').addEventListener('click', (e) => { tema = e.target.dataset.tema; spara('tema', tema); S8('tema_' + tema); sattTema(); ritaMarken(); stangArk(temaArk); });
  $('#tema-inte').addEventListener('click', () => stangArk(temaArk));
  temaArk.addEventListener('click', (e) => { if (e.target === temaArk) stangArk(temaArk); });
  $('#notis-ja').addEventListener('click', notisKortJa);
  $('#notis-nej').addEventListener('click', () => { spara('notisKortSvar', Date.now()); S8('notiskort_nej'); $('#notis-kort').hidden = true; });
  $('#kop-inst-knapp').addEventListener('click', () => { stangArk(ark); setTimeout(() => oppnaKop('inst'), 240); });
  $('#oversikt-info').addEventListener('click', (e) => { if (e.target.closest('[data-kop]')) oppnaKop('knapp'); });
  $('#version').textContent = `Version ${CFG.version || ''} (${CFG.webVersion || ''})${testflight() ? ' · TestFlight-läge' : ''} · prognos från 8bitcat.github.io/elprisprognos`;

  // ---------- självuppdatering (Carl 2026-12-03: «gör så att vi kan uppdatera appen inifrån, så vi inte måste
  // släppa ny app») ----------
  // @capgo/capacitor-updater i manuellt läge, samma väg som Smartphone Empire: senaste GitHub-releasen i
  // 8bitcat/elprisprognos-app (tools/paket.mjs lägger upp den) säger vilken innehållsversion som gäller. Är den nyare
  // än den som körs laddas zip-paketet ner i bakgrunden, med GitHubs sha256 som kontrollsumma, och används från
  // nästa start. Inställningarna i localStorage ligger kvar. Svarar ett nytt paket inte med notifyAppReady inom 15 s
  // rullar pluginet tillbaka till det förra. Appen går aldrig bakåt, och ett nytt App Store-bygge nollställer allt.
  const UPD = plug('CapacitorUpdater');
  const nyare = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  async function letaUppdatering() {
    if (!UPD || !CFG.uppdatering) return;
    try {
      const r = await fetch(CFG.uppdatering, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return;
      const rel = await r.json();
      const v = String(rel.tag_name || '').replace(/^v/, '');
      if (!v || !nyare(v, CFG.webVersion)) return;
      const zip = (rel.assets || []).find((a) => a.name === `elprisprognos-${v}.zip`);
      const sum = /^sha256:([0-9a-f]{64})$/.exec(zip?.digest || '')?.[1];
      if (!zip || !sum) return;
      const lista = (await UPD.list())?.bundles || [];
      let paket = lista.find((b) => b.version === v && b.status !== 'error');
      if (!paket) paket = await UPD.download({ url: zip.browser_download_url, version: v, checksum: sum });
      if (paket?.id) await UPD.next({ id: paket.id });
    } catch (e) { console.warn('uppdatering:', e?.message || e); }
  }

  // ---------- Händelserna: Julens elpris och de som följer (bonus 11 2026-12-15, apprapportens s8 1.9) ----------
  // En händelse i månaden, var och en med In-App Event i App Store. Varje dag ett uppdrag i appens egna delar och en
  // lucka i kalendern. Den som gör dagens uppdrag får dagens gåva: hela prognosen 10 dygn framåt till midnatt (den som
  // redan köpt allt får bara luckan). Tre luckor låser upp händelsens färgtema för alltid. Datumen kan styras utan
  // bygge: "handelse": {id, start, slut} i installningar.json ändrar händelsen med samma id (eller den första).
  const HANDELSER = [
    { id: 'jul2026', namn: 'Julens elpris', ikon: '🎄', klass: 'jul', tema: 'jul', temaNamn: 'julfärgen', start: '2026-12-20', slut: '2027-01-06', uppdrag: [
      { text: 'Öppna ett dygn under Dag för dag och se timmarna', sel: '#dagar .dag-rad', mal: '#dagar' },
      { text: 'Välj hur länge maskinen ska gå under Bästa tid att köra', sel: '#langder .flik', mal: '#langder' },
      { text: 'Räkna ut vad en maskin kostar under Vad kostar det?', sel: '#maskiner .maskin', mal: '#maskiner' },
      { text: 'Tryck på Läget och se vad som påverkar elpriset just nu', sel: '#laget', mal: '#laget' },
      { text: 'Välj en tid på dygnet under Bästa tid att köra', sel: '#perioder .flik', mal: '#perioder' },
      { text: 'Byt elområde och jämför priset', sel: '#zoner [data-z]', mal: '#zoner' },
    ] },
    { id: 'kyla2027', namn: 'Vinterns kallaste veckor', ikon: '❄️', klass: 'kyla', tema: 'frost', temaNamn: 'frostfärgen', start: '2027-01-18', slut: '2027-01-31', uppdrag: [
      { text: 'Tryck på Läget och se hur kylan påverkar elpriset', sel: '#laget', mal: '#laget' },
      { text: 'Räkna ut vad varmvattenberedaren kostar under Vad kostar det?', sel: '#maskiner [data-m="varmvatten"]', mal: '#maskiner' },
      { text: 'Öppna ett dygn längre fram och se om kylan släpper', sel: '#dagar .dag-rad', mal: '#dagar' },
      { text: 'Leta bästa tid på natten under Bästa tid att köra', sel: '#perioder [data-p="natt"]', mal: '#perioder' },
      { text: 'Titta på historiken: hur dyr var förra veckan?', sel: '#hist-val [data-hv]', mal: '#historik' },
      { text: 'Byt elområde och jämför kylan i norr och söder', sel: '#zoner [data-z]', mal: '#zoner' },
      { text: 'Räkna ut vad en timme i ugnen kostar', sel: '#maskiner [data-m="ugn"]', mal: '#maskiner' },
    ] },
    { id: 'sportlov2027', namn: 'Sportlovselen', ikon: '⛷️', klass: 'sportlov', tema: 'fjall', temaNamn: 'fjällfärgen', start: '2027-02-15', slut: '2027-03-07', uppdrag: [
      { text: 'Räkna ut vad bastun kostar efter skidåkningen', sel: '#maskiner [data-m="bastu"]', mal: '#maskiner' },
      { text: 'Räkna ut vad det kostar att ladda elbilen inför resan', sel: '#maskiner [data-m="elbil"]', mal: '#maskiner' },
      { text: 'Välj 8 timmar under Bästa tid att köra och ladda över natten', sel: '#langder [data-t="8"]', mal: '#langder' },
      { text: 'Byt elområde och se priset där du åker skidor', sel: '#zoner [data-z]', mal: '#zoner' },
      { text: 'Öppna ett dygn under Dag för dag och se timmarna', sel: '#dagar .dag-rad', mal: '#dagar' },
      { text: 'Tryck på Läget och se vad som påverkar elpriset', sel: '#laget', mal: '#laget' },
      { text: 'Räkna ut vad torktumlaren kostar för blöta skidkläder', sel: '#maskiner [data-m="tork"]', mal: '#maskiner' },
    ] },
  ];
  // händelsen som pågår idag (eller null), med datumen från installningar.json om de finns
  function JUL() {
    const o = D.app?.handelse, d = sthlm().dag;
    const lista = HANDELSER.map((h, i) => (o && (o.id === h.id || (!o.id && i === 0)) ? { ...h, ...o, id: h.id } : h));
    return lista.find((h) => d >= h.start && d <= h.slut) || null;
  }
  function julPagar() { return !!JUL(); }
  function julLuckor() { const J = JUL(), l = las('julLuckor', null); return J && l && l.id === J.id ? l : { id: J?.id || '', dagar: {} }; }
  function julAntal() { return Object.keys(julLuckor().dagar).length; }
  function julGavaAktiv() { return Date.now() < (+las('julGava', 0) || 0); }
  const julDag = () => Math.round((Date.parse(sthlm().dag) - Date.parse(JUL().start)) / 864e5);
  const julIdag = () => { const U = JUL().uppdrag; return U[((julDag() % U.length) + U.length) % U.length]; };
  const julKlar = () => !!julLuckor().dagar[sthlm().dag];
  const julGavaGaller = () => lasPa() && niva() < 10;   // gåvan betyder bara något när prognosen är låst
  function ritaJul() {
    const kort = $('#jul-kort'), J = JUL();
    if (!J) { kort.hidden = true; return; }
    const L = julLuckor(), alla = Math.round((Date.parse(J.slut) - Date.parse(J.start)) / 864e5) + 1;
    kort.hidden = false;
    kort.className = `jul-kort handelse-${J.klass}`;
    $('#jul-rubrik').textContent = `${J.ikon} ${J.namn}`;
    const kortDag = (d) => datum.format(middag(d)).replace(/\.$/, '');
    $('#jul-datum').textContent = `${kortDag(J.start)} – ${kortDag(J.slut)}`;
    $('#jul-text').innerHTML = julKlar()
      ? (julGavaGaller() && julGavaAktiv() ? '🎁 Dagens lucka är öppnad: <b>hela prognosen är upplåst till midnatt.</b> Nytt uppdrag imorgon.' : '⭐ Dagens lucka är öppnad. Nytt uppdrag imorgon.')
      : `<b>Dagens uppdrag:</b> ${esc(julIdag().text)}.<br>${julGavaGaller() ? 'Gör det och öppna dagens lucka: hela prognosen 10 dygn framåt gratis till midnatt.' : 'Gör det och öppna dagens lucka.'}`;
    $('#jul-luckor').style.gridTemplateColumns = `repeat(${alla % 7 === 0 ? 7 : 9}, 1fr)`;
    $('#jul-luckor').innerHTML = Array.from({ length: alla }, (_, i) => {
      const d = plusDag(J.start, i), idag = d === sthlm().dag;
      return `<span class="lucka${L.dagar[d] ? ' oppen' : ''}${idag ? ' idag' : ''}">${L.dagar[d] ? '⭐' : +d.slice(8)}</span>`;
    }).join('');
    const n = julAntal(), T = J.temaNamn;
    $('#jul-status').textContent = n >= 3 || temaUpplast[J.tema] ? `${n} luckor öppnade. ${stor(T)} finns under Sparmärken.` : `${n} av 3 luckor till ${T}.`;
    $('#jul-knapp').hidden = julKlar();
  }
  function julGjort() {
    if (!julPagar() || julKlar()) return;
    const J = JUL(), L = julLuckor(), idag = sthlm().dag;
    L.dagar[idag] = true; spara('julLuckor', L);
    S8('handelse_uppdrag'); S8('handelse_' + J.id);
    const gava = julGavaGaller();
    if (gava) { spara('julGava', klockan(plusDag(idag, 1), 0).getTime()); S8('handelse_gava'); }
    const n = julAntal();
    toast(gava ? '🎁 Dagens gåva: hela prognosen är upplåst till midnatt' : `⭐ Lucka ${n} öppnad`);
    if (gava) { const f = synligaSet(); setTimeout(() => { nyaDygn = new Set(serie().lista.map((r) => r.dag).filter((d) => !f.has(d))); medAnimation(rita); }, 500); } else setTimeout(rita, 500);
    if (n >= 3 && !temaUpplast[J.tema]) {
      temaUpplast[J.tema] = idag; spara('temaUpplast', temaUpplast);
      setTimeout(() => nyttTema(TEMAN.find((t) => t.id === J.tema), `Tre luckor öppnade! ${stor(J.temaNamn)} är din så länge du vill.`), 2500);
    }
  }
  // dagens uppdrag klaras av när man gör det, var man än trycker ifrån. Fångstfasen (true): #dagar och #maskiner ritar
  // om sig själva med innerHTML i sina egna lyssnare, så i bubbelfasen satt det tryckta elementet inte längre kvar i
  // sidan och closest() hittade inget (apprapporten 16 dec: «Öppna ett dygn» och «Räkna ut vad en maskin kostar»).
  document.addEventListener('click', (e) => {
    if (julPagar() && !julKlar() && !guideEl && e.target.closest(julIdag().sel)) setTimeout(julGjort, 600);
  }, true);
  $('#jul-knapp').addEventListener('click', () => {
    const m = document.querySelector(julIdag().mal);
    if (!m) return;
    if (!m.closest('#topp')) scrollTo({ top: Math.max(0, m.getBoundingClientRect().top + scrollY - toppHojd() - 90), behavior: 'smooth' });
    m.classList.remove('jul-puls'); void m.offsetWidth; m.classList.add('jul-puls');
  });

  // ---------- guiden första gången (grundregel 1 + 1c, Carl 2026-12-15) ----------
  // Pekar steget på en knapp går guiden vidare först när man trycker på just den knappen. Resten av skärmen är
  // nedtonad och tar inte emot tryck (fyra skivor runt hålet). Bara förklarande steg har «Nästa». «Hoppa över» finns
  // alltid, och guiden öppnas igen från inställningarna («Visa guiden igen»).
  const GUIDE = [
    { sel: '.nurad', text: 'Här ser du elpriset just nu och hur det ligger mot dygnets snitt.', nasta: true },
    // u2 (1.8): båda som startade guiden hoppade av här – nu är områdena stora knappar i bubblan, med stadens namn
    { sel: '#zoner', text: 'Var bor du? Välj ditt elområde.', zoner: true },
    { sel: '#dagar .dag-rad', text: 'Tryck på ett dygn för att se priset timme för timme.' },
    { sel: '#langder', text: 'Bästa tid att köra: tryck på hur länge maskinen ska gå, så visar appen när det är billigast.' },
    // u4: guiden slutar vid notisfrågan, som dyker upp efter första Bästa tid (hoppas över om notiser redan är på)
    { sel: '#notis-kort:not([hidden]) .nk-knappar', text: 'Vill du få en notis när elen är billigast? Svara här.' },
    { sel: '#installningar', text: `Under Meny finns notiserna, prislarmet, totalpriset${plug('ElprisNativ') ? ', widgeten, Siri' : ''} och guiden. Tryck på Meny.` },
  ];
  const GUIDE_ZONER = [['SE1', 'Luleå', 'norra Sverige'], ['SE2', 'Sundsvall', 'norra Mellansverige'], ['SE3', 'Stockholm, Göteborg', 'Mellansverige'], ['SE4', 'Malmö', 'södra Sverige']];
  let guideSteg = -1, guideEl = null;
  function guideRita() {
    const s = GUIDE[guideSteg], mal = s && document.querySelector(s.sel);
    if (!guideEl || !mal) return;
    const r = mal.getBoundingClientRect(), p = 6, W = innerWidth, H = innerHeight;
    const x0 = Math.max(0, r.left - p), y0 = Math.max(0, r.top - p), x1 = Math.min(W, r.right + p), y1 = Math.min(H, r.bottom + p);
    const [t, b, l, h, ring] = guideEl.querySelectorAll('.g-skiva, .g-ring');
    Object.assign(t.style, { left: '0', top: '0', width: W + 'px', height: y0 + 'px' });
    Object.assign(b.style, { left: '0', top: y1 + 'px', width: W + 'px', height: Math.max(0, H - y1) + 'px' });
    Object.assign(l.style, { left: '0', top: y0 + 'px', width: x0 + 'px', height: (y1 - y0) + 'px' });
    Object.assign(h.style, { left: x1 + 'px', top: y0 + 'px', width: Math.max(0, W - x1) + 'px', height: (y1 - y0) + 'px' });
    Object.assign(ring.style, { left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
    const bubbla = guideEl.querySelector('.g-bubbla');
    const under = y1 + bubbla.offsetHeight + 24 < H;
    bubbla.style.top = under ? `${y1 + 14}px` : '';
    bubbla.style.bottom = under ? '' : `${H - y0 + 14}px`;
  }
  function guideVisa() {
    const s = GUIDE[guideSteg], mal = document.querySelector(s.sel);
    if (!mal) { guideNasta(); return; }
    if (!mal.closest('#topp')) {   // under huvudet: rulla fram så att det syns mitt på skärmen (a6: mjukt, ringen följer med)
      const y = mal.getBoundingClientRect().top + scrollY - toppHojd() - 90;
      scrollTo({ top: Math.max(0, y), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
    guideEl.querySelector('.g-text').textContent = s.text;
    const val = guideEl.querySelector('.g-val');
    val.hidden = !s.zoner;
    val.innerHTML = s.zoner ? GUIDE_ZONER.map(([z, stad, del]) => `<button class="g-zon${z === zon ? ' vald' : ''}" data-gz="${z}"><b>${z}</b><span>${stad}</span><small>${del}</small></button>`).join('')
      + '<button class="lank g-vetinte" data-gz="SE3">Vet inte? Välj SE3</button>' : '';
    guideEl.querySelector('.g-steg').textContent = `${guideSteg + 1} av ${GUIDE.length}`;
    guideEl.querySelector('.g-nasta').hidden = !s.nasta;
    guideEl.querySelector('.g-ring').classList.toggle('g-puls', !s.nasta);
    requestAnimationFrame(guideRita);
  }
  function guideSlut(hoppade) {
    if (!guideEl) return;
    guideEl.remove(); guideEl = null; guideSteg = -1;
    document.removeEventListener('click', guideKlick, true);
    removeEventListener('scroll', guideRita); removeEventListener('resize', guideRita);
    spara('guideSett', true);
    S8(hoppade ? 'guide_hoppad' : 'intro_klar');
    if (!hoppade) setTimeout(() => toast('Klart! Guiden finns kvar under Meny.'), 400);
  }
  function guideNasta() {
    guideSteg++;
    if (guideSteg >= GUIDE.length) { guideSlut(false); return; }
    S8('guide_' + (guideSteg + 1));
    guideVisa();
  }
  function guideKlick(e) {   // tryck på den utpekade knappen = nästa steg (trycket går fram till knappen)
    const s = GUIDE[guideSteg];
    if (s && !s.nasta && e.target.closest(s.sel)) setTimeout(guideNasta, s.sel === '#installningar' ? 0 : 450);
  }
  function guideStarta() {
    if (guideEl) return;
    ark.hidden = true;
    guideEl = document.createElement('div');
    guideEl.className = 'guide';
    guideEl.innerHTML = `<div class="g-skiva"></div><div class="g-skiva"></div><div class="g-skiva"></div><div class="g-skiva"></div><div class="g-ring"></div>
      <div class="g-bubbla" role="dialog" aria-live="polite"><div class="g-steg"></div><p class="g-text"></p><div class="g-val" hidden></div>
      <div class="g-knappar"><button class="lank g-hoppa">Hoppa över guiden</button><button class="knapp primar g-nasta">Nästa</button></div></div>`;
    document.body.appendChild(guideEl);
    guideEl.querySelector('.g-hoppa').addEventListener('click', () => guideSlut(true));
    // områdesknapparna i bubblan trycker på det riktiga området i huvudet (då går guiden vidare som vanligt)
    guideEl.querySelector('.g-val').addEventListener('click', (e) => { const b = e.target.closest('[data-gz]'); if (b) document.querySelector(`#zoner [data-z="${b.dataset.gz}"]`)?.click(); });
    guideEl.querySelector('.g-nasta').addEventListener('click', guideNasta);
    document.addEventListener('click', guideKlick, true);
    addEventListener('scroll', guideRita, { passive: true }); addEventListener('resize', guideRita);
    guideSteg = -1; guideNasta();
  }
  $('#guide-igen').addEventListener('click', guideStarta);
  window.__guide = guideStarta;   // (provkörningen)
  if (forstaGangen || (!las('guideSett', false) && new URLSearchParams(location.search).has('guide'))) {
    // vänta tills dygnen är ritade, så att stegen har något att peka på
    const vanta = (n) => { if ($('#dagar .dag-rad') || n > 40) guideStarta(); else setTimeout(() => vanta(n + 1), 250); };
    setTimeout(() => vanta(0), 600);
  } else if (!las('guideSett', false)) spara('guideSett', true);   // befintliga användare får ingen guide automatiskt

  // ---------- historik: förra veckan och 30 dygn bakåt (s6, 1.9) ----------
  // Förra veckan i SE3 kommer ur prognosens egen fil (forra_veckan.json: riktigt snittpris per dygn och vad prognosen
  // sa morgonen före). 30 dygn och de andra elområdena hämtas från elprisetjustnu.se när kortet syns, en gång per
  // dygn, och sparas i telefonen (gamla priser ändras aldrig).
  let histVal = las('histVal', 'vecka'), histLaddar = false, histSynlig = false;
  const histForsokt = new Set();   // zon+val som hämtats den här gången (utan nät: inte om och om igen)
  const histCache = las('hist', {}) || {};   // { SE3: { 'YYYY-MM-DD': kr } }
  async function hamtaHistorik(dagar) {
    const idag = sthlm().dag, z = zon, C = (histCache[z] ||= {});
    const saknas = Array.from({ length: dagar }, (_, i) => plusDag(idag, -1 - i)).filter((d) => C[d] == null);
    if (!saknas.length || histLaddar) return;
    histLaddar = true; ritaHistorik();
    try {
      const res = await Promise.all(saknas.map((d) => hamtaPriser(d, z)));
      res.forEach((r, i) => { if (Array.isArray(r) && r.length >= 20) C[saknas[i]] = medel(r.map((x) => x.SEK_per_kWh)); });
      for (const d of Object.keys(C)) if (d < plusDag(idag, -45)) delete C[d];
      spara('hist', histCache);
    } finally { histLaddar = false; ritaHistorik(); }
  }
  function ritaHistorik() {
    document.querySelectorAll('#hist-val [data-hv]').forEach((b) => b.classList.toggle('vald', b.dataset.hv === histVal));
    const n = histVal === 'vecka' ? 7 : 30, idag = sthlm().dag, C = histCache[zon] || {};
    const FV = zon === 'SE3' && histVal === 'vecka' ? D.forraVeckan : null;
    const rader = FV ? FV.per_dygn.map((r) => ({ d: r.d, p: r.pris / 100, f: r.fore != null ? r.fore / 100 : null }))
      : Array.from({ length: n }, (_, i) => plusDag(idag, -n + i)).filter((d) => C[d] != null).map((d) => ({ d, p: C[d], f: null }));
    const mal = $('#hist-diagram'), info = $('#hist-info');
    $('#hist-forklaring').hidden = !FV;
    const behov = histVal === 'manad' || zon !== 'SE3', nyckel = zon + histVal;
    if (behov && histSynlig && !histLaddar && !histForsokt.has(nyckel)) { histForsokt.add(nyckel); setTimeout(() => hamtaHistorik(n), 0); }
    if (rader.length < 2) { mal.innerHTML = histLaddar ? '<div class="skelett" style="height:120px"></div>' : ''; info.textContent = histLaddar ? 'Hämtar priserna bakåt …' : 'Historiken hämtas när det finns nät.'; return; }
    const B = 340, H = 140, V = 26, U = 16, T = 8;
    const max = Math.max(0.3, ...rader.map((r) => Math.max(r.p, r.f ?? 0))) * 1.08, min = Math.min(0, ...rader.map((r) => r.p));
    const y = (v) => H - U - ((v - min) / (max - min)) * (H - U - T);
    const bw = (B - V) / rader.length;
    const svg = el('svg', { viewBox: `0 0 ${B} ${H}`, role: 'img', 'aria-label': 'Elpriset per dygn bakåt', class: animera ? 'vaxer' : '' });
    yAxel(svg, { V, B, y, min, max });
    const sn = medel(rader.map((r) => r.p));
    rader.forEach((r, i) => {
      const x0 = V + i * bw;
      svg.append(el('rect', { class: 'stapel-hist', x: x0 + bw * 0.15, width: bw * 0.7, y: y(Math.max(0, r.p)), height: Math.max(0.5, Math.abs(y(0) - y(r.p))), rx: 1.5, fill: farg(r.p, sn) }));
      if (r.f != null) svg.append(el('line', { class: 'hist-prognos', x1: x0 + bw * 0.05, x2: x0 + bw * 0.95, y1: y(r.f), y2: y(r.f) }));
      const visa = n <= 7 || i % 5 === 0 || i === rader.length - 1;
      if (visa) svg.append(el('text', { class: 'axel', x: x0 + bw / 2, y: H - 3, 'text-anchor': 'middle' }, n <= 7 ? stor(vd(r.d)) : `${+r.d.slice(8)}/${+r.d.slice(5, 7)}`));
    });
    mal.replaceChildren(svg);
    const bil = rader.reduce((a, r) => (r.p < a.p ? r : a)), dyr = rader.reduce((a, r) => (r.p > a.p ? r : a));
    const kort = (d) => `${vd(d)} ${datum.format(middag(d)).replace(/\.$/, '')}`;
    info.innerHTML = `Snitt ${ore(sn)} öre/kWh. Billigast ${kort(bil.d)} (${ore(bil.p)} öre), dyrast ${kort(dyr.d)} (${ore(dyr.p)} öre).`
      + (FV?.fel?.fore ? ` Prognosen morgonen före missade dygnets timpris med i snitt ± ${oreD(FV.fel.fore.ore / 100)} öre.` : '');
    $('#hist-text').textContent = FV ? `Dygnets snittpris i ${zon} ${kort(FV.fran)} – ${kort(FV.till)}, och vad vår prognos sa morgonen före.` : `Dygnets snittpris i ${zon} de senaste ${n} dygnen.`;
  }
  document.querySelectorAll('#hist-val [data-hv]').forEach((b) => b.addEventListener('click', () => {
    histVal = b.dataset.hv; spara('histVal', histVal); S8('historik_' + histVal);
    medAnimation(ritaHistorik);
  }));
  // hämtas först när kortet syns
  const histVakt = new IntersectionObserver((e) => { const syns = e.some((x) => x.isIntersecting); if (syns !== histSynlig) { histSynlig = syns; if (syns) ritaHistorik(); } }, { rootMargin: '300px' });
  histVakt.observe($('#historik'));

  // ---------- månadens sparande (s4, 1.9) ----------
  // Varje gång man räknar på en maskin och den billigaste tiden är billigare än att starta nu sparas skillnaden, en
  // gång per maskin och dygn. Kortet visar summan för månaden och kan delas som en bild med länken till appen.
  const sparlogg = las('sparlogg', {}) || {};   // { 'YYYY-MM': { 'tvatt|YYYY-MM-DD': kr } }
  function loggaSpar(id, kr) {
    if (!(kr >= 0.05)) return;
    const d = sthlm().dag, m = d.slice(0, 7), L = (sparlogg[m] ||= {}), k = `${id}|${d}`;
    if (L[k] != null && L[k] >= kr) return;
    L[k] = Math.round(kr * 100) / 100;
    for (const x of Object.keys(sparlogg)) if (x < plusDag(d, -100).slice(0, 7)) delete sparlogg[x];
    spara('sparlogg', sparlogg); ritaSpar();
  }
  const MANAD = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
  function sparNu() { const m = sthlm().dag.slice(0, 7), L = sparlogg[m] || {}; return { m, kr: Object.values(L).reduce((a, x) => a + x, 0), n: Object.keys(L).length }; }
  function ritaSpar() {
    const { m, kr: summa, n } = sparNu(), k = $('#spar-kort');
    k.hidden = n < 1;
    if (k.hidden) return;
    $('#spar-rubrik').textContent = `Sparat i ${MANAD[+m.slice(5) - 1]}`;
    $('#spar-kr').textContent = kr(summa);
    $('#spar-antal').textContent = `${n} ${n === 1 ? 'kalkyl' : 'kalkyler'}`;
    $('#spar-text').textContent = `Så mycket billigare blir det att köra vid Bästa tid i stället för direkt, för maskinerna du räknat på i ${MANAD[+m.slice(5) - 1]}.`;
  }
  async function delaSpar() {
    const { m, kr: summa } = sparNu(), man = MANAD[+m.slice(5) - 1];
    const text = `Jag har hittat billigare eltider värda ${kr(summa)} i ${man} med Elprisprognos:`;
    S8('spar_dela');
    try {
      const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
      const g = c.getContext('2d'), bla = getComputedStyle(document.documentElement).getPropertyValue('--bla').trim() || '#3b82f6';
      g.fillStyle = '#0b1220'; g.fillRect(0, 0, 1080, 1080);
      g.fillStyle = bla; g.beginPath(); g.arc(540, 430, 300, 0, Math.PI * 2); g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 1;
      g.textAlign = 'center'; g.fillStyle = '#93a1bd'; g.font = '600 46px -apple-system, Helvetica, Arial, sans-serif';
      g.fillText(`Sparat i ${man} med`, 540, 300); g.fillText('Bästa tid att köra', 540, 360);
      g.fillStyle = '#22c55e'; g.font = '800 190px -apple-system, Helvetica, Arial, sans-serif'; g.fillText(kr(summa), 540, 560);
      g.fillStyle = '#e8eefc'; g.font = '700 58px -apple-system, Helvetica, Arial, sans-serif'; g.fillText('⚡ Elprisprognos', 540, 860);
      g.fillStyle = '#93a1bd'; g.font = '500 38px -apple-system, Helvetica, Arial, sans-serif'; g.fillText('Elpriset 10 dygn framåt – App Store', 540, 920);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const fil = blob && new File([blob], 'elprisprognos-sparat.png', { type: 'image/png' });
      if (fil && navigator.canShare?.({ files: [fil] })) { await navigator.share({ files: [fil], text: `${text} https://apps.apple.com/app/id${APP_ID}` }); return; }
    } catch (e) { if (/abort/i.test(String(e?.name || e))) return; }
    const r = await window.flerspel8?.dela({ id: APP_ID, titel: 'Elprisprognos', text });
    if (r === 'kopierad') toast('Länken till appen är kopierad');
  }
  $('#spar-dela').addEventListener('click', delaSpar);
  // ---------- huvudet fälls ihop när man rullar (u1, 1.8) ----------
  // Huvudet tog 236 punkter (28 % av skärmen) hela tiden. Rullar man ner fälls elområdet och Läget ihop, och priset
  // och Meny står kvar. Listans början flyttas inte (--topp mäts bara när huvudet är helt).
  let ihop = false;
  const fallIhop = () => { const ny = guideEl ? false : ihop ? scrollY > 24 : scrollY > 90; if (ny !== ihop) { ihop = ny; $('#topp').classList.toggle('ihop', ihop); } };
  addEventListener('scroll', fallIhop, { passive: true });

  // ---------- nyhetsrutan bara för den som hade appen före 1.6 (m1, 1.8) ----------
  if (!las('nytt160', false)) {
    const f = las('forstaStart', '');
    if (!forstaGangen && f && f < '2026-12-14') $('#nyheter').hidden = false; else nyttSett();
  }

  // ---------- Idag i korthet (m3, 1.8) ----------
  // För den som kommer tillbaka en ny dag: dagens billigaste timme som är kvar, dagens snitt mot igår och om
  // prognosen för de kommande dygnen har ändrats sedan förra besöket. Stängs för dagen.
  { const nu = las('besokNu', null); if (nu && nu.dag !== sthlm().dag) spara('besok', nu); }   // förra besöket = det som sparades en tidigare dag
  const forraBesok = las('besok', null);   // { dag, utf, snitt: {dag: kr} }
  function ritaKorthet() {
    const k = $('#korthet'), idag = sthlm().dag;
    if (!forraBesok || forraBesok.dag === idag || las('korthetStangd', '') === idag || guideEl) { k.hidden = true; return; }
    const S = serie(), rader = [];
    const nu = Date.now(), kvar = S.lista.filter((r) => r.riktigt && r.dag === idag && Date.parse(r.slut) > nu);
    if (kvar.length) { const b = kvar.reduce((a, r) => (r.pris < a.pris ? r : a)); rader.push(`💡 Billigast idag: <b>kl ${hh(b.tim)}–${hh((b.tim + 1) % 24)}</b>, ${ore(b.pris)} öre/kWh`); }
    const snittIdag = medel(S.lista.filter((r) => r.riktigt && r.dag === idag).map((r) => r.pris));
    const igar = las('dygnSnitt', {})?.[zon]?.[plusDag(idag, -1)];
    if (igar != null && snittIdag) {
      const d = oreD(snittIdag - igar);
      rader.push(Math.abs(d) < 3 ? `↔ Ungefär som igår, snitt ${ore(snittIdag)} öre` : `${d < 0 ? '⬇' : '⬆'} ${Math.abs(d)} öre ${d < 0 ? 'billigare' : 'dyrare'} än igår i snitt (${ore(snittIdag)} öre)`);
    }
    const utf = prognosFor()?.utfardad;
    if (utf && forraBesok.utf && utf !== forraBesok.utf && forraBesok.snitt) {
      let storst = null;
      for (const d of [...new Set(S.lista.filter((r) => !r.riktigt).map((r) => r.dag))]) {
        const gammal = forraBesok.snitt[d]; if (gammal == null) continue;
        const ny = medel(S.lista.filter((r) => r.dag === d).map((r) => r.pris)), diff = oreD(ny - gammal);
        if (!storst || Math.abs(diff) > Math.abs(storst.diff)) storst = { d, diff };
      }
      rader.push(storst && Math.abs(storst.diff) >= 5 ? `🔭 Prognosen har ändrats: ${dagOrd(storst.d).toLowerCase()} blir ${Math.abs(storst.diff)} öre ${storst.diff < 0 ? 'billigare' : 'dyrare'} än vi trodde` : '🔭 Prognosen är uppdaterad sedan sist, utan stora ändringar.');
    }
    k.hidden = !rader.length;
    $('#korthet-lista').innerHTML = rader.map((r) => `<li>${r}</li>`).join('');
    if (rader.length && !k.dataset.sett) { k.dataset.sett = '1'; S8('korthet_visad'); }
  }
  $('#korthet-stang').addEventListener('click', () => { spara('korthetStangd', sthlm().dag); $('#korthet').hidden = true; });
  // spara läget för nästa besök: dygnens snitt (prognos) och dagens snitt (klart pris)
  function sparaBesok() {
    const S = serie({ alla: true }), idag = sthlm().dag, snitt = {};
    for (const d of new Set(S.lista.map((r) => r.dag))) snitt[d] = medel(S.lista.filter((r) => r.dag === d).map((r) => r.pris));
    const utf = prognosFor()?.utfardad;
    if (utf) spara('besokNu', { dag: idag, utf, snitt });
    const ds = las('dygnSnitt', {}) || {};
    const klar = S.lista.filter((r) => r.riktigt && r.dag === idag);
    if (klar.length >= 20) { ds[zon] = { ...(ds[zon] || {}), [idag]: medel(klar.map((r) => r.pris)) }; for (const z of Object.keys(ds)) for (const d of Object.keys(ds[z])) if (d < plusDag(idag, -40)) delete ds[z][d]; spara('dygnSnitt', ds); }
  }

  // ---------- widget, låsskärm, Live Activity och Siri (s1, s5, s7) + Plus (p6), appen 1.4 ----------
  // Allt det här kräver appens egen plugin ElprisNativ (bygget 1.4). I äldre byggen finns den inte och inget syns.
  // Hemskärmens widget är gratis. Plus (engångsköp) låser upp låsskärmens widget och «Följ på låsskärmen» (Live
  // Activity, syns också i Apple Watch Smart Stack). Prislarmet var gratis redan i 1.9 och fortsätter vara det.
  function sattPlus(p) { if (p !== harPlus) { harPlus = p; spara('plus', p); ritaPlus(); delaWidget(); ritaBasta(serie()); } }
  function delaWidget() {
    const N = nativ();
    if (!N) return;
    const j = JSON.stringify({ zon, moms, totalPa: totalPa(), nat: total.nat, skatt: total.skatt, pas: total.pas, plus: harPlus });
    if (j === widgetSist) return;
    clearTimeout(widgetTimer);
    widgetTimer = setTimeout(() => { widgetSist = j; N.dela({ json: j }).catch(() => { widgetSist = ''; }); }, 400);
  }
  function ritaPlus() {
    const box = $('#plus-inst');
    box.hidden = !nativ();
    if (box.hidden) return;
    const pris = butikPriser?.[PLUS];
    $('#plus-text').textContent = harPlus
      ? 'Plus är upplåst. Låsskärmen: håll fingret på låsskärmen → Anpassa → Låsskärm → tryck på widgetraden och välj Elprisprognos. Bästa tid: tryck «📌 Följ på låsskärmen».'
      : 'Elpriset på låsskärmen, och «Bästa tid» med nedräkning på låsskärmen, i Dynamic Island och på Apple Watch. Engångsköp, inget abonnemang.';
    $('#plus-kort').classList.toggle('har', harPlus);
    const k = $('#plus-kop');
    k.hidden = harPlus || !pris || !kopInst().betalning;
    k.textContent = pris ? `Köp Plus för ${pris}` : 'Köp Plus';
  }
  function oppnaPlus(fran) {
    S8('plus_visad_' + fran);
    if (!nativ()) return;
    if (!ark.hidden) { $('#plus-inst').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    visaArk(ark); setTimeout(() => $('#plus-inst').scrollIntoView({ behavior: 'smooth', block: 'center' }), 280);
  }
  async function kopaPlus() {
    const P = butik();
    if (!P) return;
    S8('plus_tryckt'); kopPagar = true;
    $('#plus-status').textContent = 'Öppnar App Store …';
    try {
      await P.purchaseProduct({ productIdentifier: PLUS, productType: 'inapp', quantity: 1 });
      S8('plus_kop'); sattPlus(true);
      $('#plus-status').textContent = '';
      toast('Tack! Plus är upplåst: lägg till widgeten på låsskärmen och följ Bästa tid där.', 5000);
    } catch (e) {
      const m = String(e?.message || e || '');
      S8(/cancel/i.test(m) ? 'plus_avbrutet' : 'plus_fel');
      $('#plus-status').textContent = /pending|deferred/i.test(m) ? 'Köpet väntar på godkännande och kommer in när det är klart.' : /cancel/i.test(m) ? '' : 'Köpet gick inte igenom. Försök igen om en stund.';
      setTimeout(() => { lasKopen().catch(() => {}); }, 2500);
    } finally { kopPagar = false; }
  }
  $('#plus-kop').addEventListener('click', kopaPlus);
  async function startaLive() {
    const N = nativ();
    if (!N) return;
    if (!harPlus) { oppnaPlus('live'); return; }
    const S = serie(), B = bastaFonster(S);
    if (B.fel || !B.basta) return;
    const b = B.basta, L = langd;
    try {
      const r = await N.liveStarta({ titel: `${L} ${L === 1 ? 'timme' : 'timmar'}`, zon, start: Date.parse(b.start.start), slut: Date.parse(b.slut.slut), pris: ore(b.pris), sort: prisSort() });
      S8(r?.ok ? 'live_start' : 'live_fel');
      if (r?.ok) toast(`📌 Bästa tid ${dagOrd(b.start.dag).toLowerCase()} kl ${hh(b.start.tim)} ligger nu på låsskärmen.`);
      else if (r?.orsak === 'av') toast('Live Activities är avstängda. Slå på dem i iPhones Inställningar → Elprisprognos.', 6000);
      else toast('Det gick inte att lägga Bästa tid på låsskärmen (kräver iOS 16.2).', 5000);
    } catch { toast('Det gick inte att lägga Bästa tid på låsskärmen.'); }
  }
  $('#siri-knapp').addEventListener('click', () => { S8('siri'); nativ()?.siri({ typ: 'billigast' }).catch(() => {}); });
  // widgeten, Live Activityn och Siri öppnar appen på rätt ställe
  function gaTillNativ(m) {
    if (!m) return;
    S8('oppnad_' + String(m).slice(0, 12));
    if (m === 'basta') gaTill({ mal: 'basta' });
    else if (m === 'plus') setTimeout(() => oppnaPlus('widget'), 400);
    else setTimeout(() => scrollTo({ top: 0, behavior: 'smooth' }), 300);
  }
  try { nativ()?.addListener?.('mal', (x) => gaTillNativ(x?.mal)); nativ()?.mal?.().then((x) => gaTillNativ(x?.mal)).catch(() => {}); } catch { /* äldre */ }
  try { nativ()?.addListener?.('siri', (x) => { if (x?.klar) { S8('siri_klar'); toast('Klart! Säg «Hej Siri, när är elen billigast?»'); } }); } catch { /* äldre */ }

  // ---------- ett tryck på en notis öppnar rätt ställe (m4, 1.8) ----------
  function gaTill(x) {
    if (!x?.mal) return;
    S8('notis_mal_' + String(x.mal).slice(0, 10));
    setTimeout(() => {
      let m = null;
      if (x.mal === 'dag' && x.dag) {
        const S = serie();
        if (S.lista.some((r) => r.dag === x.dag)) { oppen = x.dag; spara('oppen', oppen); nyOppnad = oppen; ritaDagar(S); ritaOversikt(S); }
        m = $(`.dag[data-d="${x.dag}"]`) || $('#dagar');
      } else if (x.mal === 'basta') m = $('#langder');
      else if (x.mal === 'kostnad') m = $('#kostnad-kort');
      if (m) scrollTo({ top: Math.max(0, m.getBoundingClientRect().top + scrollY - toppHojd() - 16), behavior: 'smooth' });
    }, 500);
  }
  try { LN()?.addListener?.('localNotificationActionPerformed', (a) => { S8('notis_oppnad'); gaTill(a?.notification?.extra); }); } catch { /* äldre */ }

  // ---------- dra ner överst för att hämta nya priser (a9, 1.8) ----------
  {
    const dra = $('#dra'); let y0 = null, drag = 0;
    addEventListener('touchstart', (e) => { y0 = scrollY <= 0 && !guideEl && !document.querySelector('.ark:not([hidden])') ? e.touches[0].clientY : null; drag = 0; }, { passive: true });
    addEventListener('touchmove', (e) => {
      if (y0 == null) return;
      drag = e.touches[0].clientY - y0;
      if (drag > 12) { dra.hidden = false; dra.textContent = drag > 80 ? '↻ Släpp för att uppdatera' : '↓ Dra för att uppdatera'; dra.style.opacity = Math.min(1, drag / 80); }
    }, { passive: true });
    addEventListener('touchend', async () => {
      if (y0 == null) return;
      y0 = null;
      if (drag <= 80) { dra.hidden = true; return; }
      dra.textContent = 'Hämtar nya priser …'; dra.style.opacity = 1;
      S8('dra_uppdatera');
      await uppdatera();
      dra.hidden = true;
      toast(`Uppdaterat kl ${new Date().toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })}`, 2200);
    });
  }

  // huvudets höjd styr var listan börjar (bara när huvudet är helt, så att listan inte hoppar när det fälls ihop)
  const satt = () => { if (!ihop) document.documentElement.style.setProperty('--topp', `${toppHojd()}px`); };
  // border-box: notchens marginal (safe-area) ligger i padding och ändrar inte innehållets storlek
  new ResizeObserver(satt).observe($('#topp'), { box: 'border-box' });
  window.addEventListener('resize', satt);
  satt();

  sattTema();
  rita();
  sagZon(zon);
  satt();
  planeraAnnonsSlut();
  try { UPD?.notifyAppReady(); } catch { /* ok */ }   // paketet startade – annars rullar pluginet tillbaka
  setTimeout(letaUppdatering, 4000);
  try { butik()?.addListener?.('transactionUpdated', () => { lasKopen().catch(() => {}); }); } catch { /* äldre */ }
  setTimeout(() => { hamtaProdukter(); lasKopen().catch(() => {}); }, 2500);
  uppdatera();
  setInterval(() => { if (!document.hidden) ritaNu(serie()); }, 30_000);
  setInterval(() => { if (!document.hidden) uppdatera(); }, 5 * 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { uppdatera(); pushSkicka(); } });
  setTimeout(pushSynk, 1500);   // servernotiserna: koden till servern (sedd = nu) om någon notis är på
})();
