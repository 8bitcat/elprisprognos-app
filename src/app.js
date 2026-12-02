// Elprisprognos – iPhone-appen. Läser den öppna prognosen (8bitcat.github.io/elprisprognos/api/v1/SE3) och dagens
// och morgondagens riktiga priser (elprisetjustnu.se), och visar:
//   • MÄTAREN överst: priset just nu (kvarten), mot dygnets snitt – står still när man rullar
//   • REKLAMEN direkt under mätaren (Carl 2026-12-02: «lägg in så att den visar reklam under mätaren»):
//     en inbyggd AdMob-banner (@capacitor-community/admob) i luckan #annons. Samtycket (EU, Googles UMP) och
//     Apples spårningsfråga (ATT) visas före första annonsen. I webbläsaren visas ingen reklam.
//   • Idag/Imorgon per kvart, bästa tid att köra 1–8 h, de kommande 10 dygnen och hur säker prognosen är.
// Allt sparas i telefonen (localStorage), så att appen visar senaste läget även utan nät.
(() => {
  'use strict';
  const CFG = window.ELPRIS || {};
  const $ = (s) => document.querySelector(s);
  const TZ = 'Europe/Stockholm';
  const NS = 'http://www.w3.org/2000/svg';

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
  function dagNamn(d) {
    const idag = sthlm().dag;
    if (d === idag) return 'Idag';
    if (d === plusDag(idag, 1)) return 'Imorgon';
    const v = veckodag.format(middag(d)).replace('.', '');
    return v.charAt(0).toUpperCase() + v.slice(1);
  }
  const hh = (t) => String(t).padStart(2, '0');

  // ---------- inställningar och lagring ----------
  const las = (k, d) => { try { const v = localStorage.getItem('elpris.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const spara = (k, v) => { try { localStorage.setItem('elpris.' + k, JSON.stringify(v)); } catch { /* fullt */ } };
  let moms = las('moms', false);
  let langd = las('langd', 2);
  let flikDag = 0;
  const ore = (sek) => Math.round(sek * 100 * (moms ? 1.25 : 1));

  // ---------- data ----------
  let D = las('cache', null) || {};          // { senaste, traff, priser: { 'YYYY-MM-DD': [rader] }, hamtad }
  async function hamta(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  async function hamtaPriser(dag) {
    const [y, m, d] = dag.split('-');
    try { return await hamta(`${CFG.priser}${y}/${m}-${d}_SE3.json`); } catch { return null; }
  }
  let hamtar = false;
  async function uppdatera() {
    if (hamtar) return;
    hamtar = true;
    const idag = sthlm().dag, imorgon = plusDag(idag, 1);
    try {
      const [senaste, traff, p0, p1] = await Promise.all([
        hamta(CFG.api + 'senaste.json').catch(() => null),
        hamta(CFG.api + 'traffsakerhet.json').catch(() => null),
        hamtaPriser(idag), hamtaPriser(imorgon),
      ]);
      const priser = {};
      if (p0) priser[idag] = p0; else if (D.priser?.[idag]) priser[idag] = D.priser[idag];
      if (p1) priser[imorgon] = p1; else if (D.priser?.[imorgon]) priser[imorgon] = D.priser[imorgon];
      D = { senaste: senaste || D.senaste, traff: traff ? bantaTraff(traff) : D.traff, priser, hamtad: (senaste || p0) ? new Date().toISOString() : D.hamtad };
      spara('cache', D);
      rita();
    } finally { hamtar = false; }
  }
  // träffsäkerheten är stor; appen behöver bara dygnsfelet och andelen i bandet för huvudmodellen
  function bantaTraff(t) {
    const s = t.skarpt || {};
    return { period: s.period, dygn: s.dygn, band: Object.fromEntries(Object.entries(s.timme || {}).map(([k, v]) => [k, v.map((x) => ({ h: x.h, inom_bandet: x.inom_bandet }))])) };
  }

  // Alla timmar från i dag och framåt: riktigt pris där det finns, annars prognosen (p50 med band p10–p90).
  // Riktiga priser per kvart sparas också, för mätaren och diagrammet.
  function serie() {
    const timmar = new Map(), kvartar = [];
    const s = D.senaste;
    const modell = s?.huvudmodell?.timme;
    for (const r of (s?.timmar?.[modell] || [])) {
      timmar.set(r.start.slice(0, 13), { start: r.start, slut: r.slut, dag: r.start.slice(0, 10), tim: +r.start.slice(11, 13), pris: r.p50, p10: r.p10, p90: r.p90, h: r.h, riktigt: false });
    }
    for (const [dag, rader] of Object.entries(D.priser || {})) {
      const perTimme = new Map();
      for (const r of rader) {
        kvartar.push({ start: r.time_start, slut: r.time_end, dag, pris: r.SEK_per_kWh });
        const k = r.time_start.slice(0, 13);
        (perTimme.get(k) || perTimme.set(k, []).get(k)).push(r);
      }
      for (const [k, rs] of perTimme) {
        const medel = rs.reduce((a, r) => a + r.SEK_per_kWh, 0) / rs.length;
        const slut = rs[rs.length - 1].time_end;
        const f = timmar.get(k);
        timmar.set(k, { start: rs[0].time_start, slut, dag, tim: +k.slice(11, 13), pris: medel, p10: medel, p90: medel, h: f?.h ?? 0, riktigt: true, prognos: f?.pris });
      }
    }
    const lista = [...timmar.values()].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    kvartar.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    return { lista, kvartar };
  }
  const medel = (xs) => xs.reduce((a, x) => a + x, 0) / (xs.length || 1);

  // ---------- mätaren ----------
  function ritaMatare(S) {
    const nu = Date.now();
    const idag = sthlm().dag;
    const kv = S.kvartar.find((k) => Date.parse(k.start) <= nu && nu < Date.parse(k.slut))
      || S.lista.find((k) => Date.parse(k.start) <= nu && nu < Date.parse(k.slut));
    const allt = S.lista.filter((r) => r.dag >= idag);
    const toppPris = Math.max(1, ...allt.map((r) => r.pris), ...S.kvartar.map((k) => k.pris));
    const skalMax = Math.max(100, Math.ceil(ore(toppPris) / 50) * 50);
    $('#skala-max').textContent = skalMax;
    if (!kv) { $('#nu-pris').textContent = '–'; $('#nu-text').textContent = D.hamtad ? 'Inget pris för just nu' : 'Hämtar priserna …'; return; }
    const p = ore(kv.pris);
    $('#nu-pris').textContent = p;
    $('#nu-enhet').textContent = moms ? 'öre/kWh med moms' : 'öre/kWh';
    // markören sitter på bågen: 0 öre längst till vänster, skalans max längst till höger
    const andel = Math.min(1, Math.max(0, p / skalMax));
    $('#nal').setAttribute('cx', (110 - 90 * Math.cos(andel * Math.PI)).toFixed(1));
    $('#nal').setAttribute('cy', (112 - 90 * Math.sin(andel * Math.PI)).toFixed(1));
    const dygn = S.kvartar.filter((k) => k.dag === idag);
    const snitt = dygn.length ? ore(medel(dygn.map((k) => k.pris))) : null;
    const fran = kv.start.slice(11, 16), till = kv.slut.slice(11, 16);
    let ord = '';
    if (snitt !== null) {
      const kvot = p / Math.max(1, snitt);
      ord = kvot < 0.85 ? '<b style="color:var(--gron)">billigt</b>' : kvot > 1.15 ? '<b style="color:var(--rod)">dyrt</b>' : '<b>normalt</b>';
      ord = ` · ${ord} mot dygnets snitt ${snitt}`;
    }
    // billigaste timmen som är kvar (i dag och i morgon om priset finns)
    const kvar = S.lista.filter((r) => r.riktigt && Date.parse(r.start) > nu);
    const bil = kvar.reduce((a, r) => (!a || r.pris < a.pris ? r : a), null);
    const bilTxt = bil ? `<br>Billigaste timmen framöver: <b>${bil.dag === idag ? '' : 'i morgon '}${hh(bil.tim)}:00</b>, ${ore(bil.pris)} öre` : '';
    $('#nu-text').innerHTML = `${fran}–${till}${ord}${bilTxt}`;
  }

  // ---------- diagram ----------
  function el(namn, attr = {}, text) { const e = document.createElementNS(NS, namn); for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; }
  function farg(p, snitt) { const k = p / Math.max(0.01, snitt); return k < 0.85 ? 'var(--gron)' : k > 1.15 ? 'var(--rod)' : 'var(--gul)'; }
  // staplar (riktiga priser per kvart) eller linje med band (prognos per timme)
  function diagram(mal, { staplar = [], prognos = [], nuLinje = false }) {
    const B = 340, H = 150, V = 24, U = 16;
    const alla = [...staplar.map((s) => s.pris), ...prognos.map((r) => r.p90)];
    const max = Math.max(0.5, ...alla) * 1.08, min = Math.min(0, ...alla);
    const y = (v) => H - U - ((v - min) / (max - min)) * (H - U - 6);
    const dygnStart = Date.parse((staplar[0] || prognos[0])?.start);
    const x = (t) => V + ((t - dygnStart) / 864e5) * (B - V);
    const svg = el('svg', { viewBox: `0 0 ${B} ${H}`, role: 'img' });
    const steg = niceSteg(ore(max));
    for (let v = 0; v <= ore(max); v += steg) {
      const yy = y(v / 100 / (moms ? 1.25 : 1));
      svg.append(el('line', { class: 'rutnat', x1: V, x2: B, y1: yy, y2: yy }), el('text', { class: 'axel', x: V - 4, y: yy + 3, 'text-anchor': 'end' }, v));
    }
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
  function niceSteg(max) { for (const s of [10, 20, 25, 50, 100, 200, 250, 500]) if (max / s <= 5) return s; return 1000; }

  function ritaDygn(S) {
    const idag = sthlm().dag, dag = plusDag(idag, flikDag);
    const kv = S.kvartar.filter((k) => k.dag === dag);
    const info = $('#dygn-info');
    if (kv.length) {
      const sn = ore(medel(kv.map((k) => k.pris)));
      const bil = kv.reduce((a, k) => (k.pris < a.pris ? k : a)), dyr = kv.reduce((a, k) => (k.pris > a.pris ? k : a));
      info.innerHTML = `Snitt <b>${sn} öre</b> · billigast ${bil.start.slice(11, 16)} (${ore(bil.pris)}) · dyrast ${dyr.start.slice(11, 16)} (${ore(dyr.pris)})`;
      diagram($('#dygn-diagram'), { staplar: kv, nuLinje: flikDag === 0 });
    } else {
      const tim = S.lista.filter((r) => r.dag === dag);
      if (!tim.length) { info.textContent = D.hamtad ? 'Inga priser för dygnet än.' : 'Hämtar …'; $('#dygn-diagram').replaceChildren(); return; }
      info.innerHTML = `<span class="etikett">Prognos</span> snitt <b>${ore(medel(tim.map((r) => r.pris)))} öre</b> · riktiga priser kommer runt kl 13`;
      diagram($('#dygn-diagram'), { prognos: tim });
    }
  }

  // ---------- bästa tid ----------
  function ritaBasta(S) {
    const nu = Date.now();
    const timStart = new Date(nu); timStart.setMinutes(0, 0, 0);
    const fram = S.lista.filter((r) => Date.parse(r.slut) > timStart.getTime());
    const L = langd, ut = $('#basta');
    if (fram.length < L) { ut.innerHTML = '<p class="liten">Inte tillräckligt med priser än.</p>'; return; }
    const fonster = [];
    for (let i = 0; i + L <= fram.length; i++) {
      const del = fram.slice(i, i + L);
      // bara sammanhängande timmar (sommartid kan ge hål)
      if (Date.parse(del[L - 1].start) - Date.parse(del[0].start) !== (L - 1) * 36e5) continue;
      fonster.push({ start: del[0], slut: del[L - 1], pris: medel(del.map((r) => r.pris)), riktigt: del.every((r) => r.riktigt) });
    }
    const nuF = fonster[0];
    const perDag = new Map();
    for (const f of fonster) { const d = f.start.dag; if (!perDag.has(d) || f.pris < perDag.get(d).pris) perDag.set(d, f); }
    const basta = fonster.reduce((a, f) => (f.pris < a.pris ? f : a));
    const rad = (f, topp) => {
      const sparar = nuF && ore(nuF.pris) - ore(f.pris);
      const vad = (f.riktigt ? '<span class="etikett klart">Klart pris</span>' : '<span class="etikett">Prognos</span>')
        + (sparar > 0 && f !== nuF ? ` ${sparar} öre/kWh billigare än att starta nu` : f === nuF ? ' Det är nu' : '');
      return `<div class="basta${topp ? ' topp' : ''}"><div class="nar">${topp ? 'Billigast: ' : ''}${dagNamn(f.start.dag)} ${hh(f.start.tim)}:00–${hh((f.slut.tim + 1) % 24)}:00</div>`
        + `<div class="pris">${ore(f.pris)} öre</div><div class="vad">${vad}</div></div>`;
    };
    ut.innerHTML = rad(basta, true) + [...perDag.values()].slice(0, 7).filter((f) => f !== basta).map((f) => rad(f, false)).join('');
  }

  // ---------- 10 dygn ----------
  let oppen = las('oppen', null);
  function ritaDagar(S) {
    const idag = sthlm().dag;
    const dagar = [...new Set(S.lista.map((r) => r.dag))].filter((d) => d > idag).slice(0, 10);
    const per = dagar.map((d) => {
      const tim = S.lista.filter((r) => r.dag === d);
      return { d, tim, snitt: medel(tim.map((r) => r.pris)), min: Math.min(...tim.map((r) => r.pris)), max: Math.max(...tim.map((r) => r.pris)), riktigt: tim.every((r) => r.riktigt), h: Math.max(...tim.map((r) => r.h || 0)) };
    });
    const tak = Math.max(0.5, ...per.map((p) => p.max));
    const total = medel(per.map((p) => p.snitt));
    const fel = felPerH();
    $('#dagar').innerHTML = per.map((p) => {
      const pos = (v) => `${Math.max(0, Math.min(100, (v / tak) * 100))}%`;
      const f = fel[p.h];
      return `<div class="dag" data-d="${p.d}"><button class="dag-rad">
        <span class="dag-namn">${dagNamn(p.d)}<small>${datum.format(middag(p.d))}</small></span>
        <span class="stapel"><i style="left:${pos(p.min)};right:${100 - parseFloat(pos(p.max))}%;background:${farg(p.snitt, total)}"></i><b style="left:${pos(p.snitt)};background:${farg(p.snitt, total)}"></b></span>
        <span class="dag-pris">${ore(p.snitt)}<small>${p.riktigt ? 'klart pris' : f ? '± ' + f : 'öre'}</small></span>
      </button>${oppen === p.d ? '<div class="dag-mer"><div class="diagram"></div><p class="liten"></p></div>' : ''}</div>`;
    }).join('');
    const o = per.find((p) => p.d === oppen);
    if (o) {
      const box = $(`.dag[data-d="${o.d}"] .dag-mer`);
      if (o.riktigt) diagram(box.querySelector('.diagram'), { staplar: S.kvartar.filter((k) => k.dag === o.d) });
      else diagram(box.querySelector('.diagram'), { prognos: o.tim });
      const bil = o.tim.reduce((a, r) => (r.pris < a.pris ? r : a)), dyr = o.tim.reduce((a, r) => (r.pris > a.pris ? r : a));
      box.querySelector('.liten').innerHTML = `Billigast ${hh(bil.tim)}:00 (${ore(bil.pris)} öre), dyrast ${hh(dyr.tim)}:00 (${ore(dyr.pris)} öre).`
        + (o.riktigt ? '' : ' Det skuggade bandet: 8 av 10 timmar brukar hamna inom det.');
    }
  }

  // ---------- säkerhet ----------
  function modellTraff() {
    const t = D.traff, m = D.senaste?.huvudmodell?.timme;
    if (!t?.dygn) return null;
    return { dygn: t.dygn[m] || t.dygn.ensemble3, band: t.band?.[m] || t.band?.ensemble3 };
  }
  function felPerH() {
    const mt = modellTraff(), ut = {};
    for (const r of mt?.dygn || []) ut[r.h] = ore(r.medelfel);
    return ut;
  }
  function ritaSakerhet() {
    const mt = modellTraff();
    if (!mt?.dygn?.length) { $('#sakerhet-text').textContent = 'Träffsäkerheten hämtas …'; return; }
    const per = D.traff.period || {};
    const n = Math.max(...mt.dygn.map((r) => r.antal || 0));
    $('#sakerhet-text').textContent = `Så mycket har dygnets snittpris i genomsnitt missat, beroende på hur många dygn i förväg prognosen gjordes. Mätt på ${n} morgnar sedan ${per.fran ? datum.format(middag(per.fran)).replace(/\.$/, '') : 'starten'}.`;
    const tak = Math.max(...mt.dygn.map((r) => ore(r.medelfel)));
    $('#sakerhet').innerHTML = mt.dygn.map((r) => `<div class="sak"><span>${r.h === 1 ? '1 dygn' : r.h + ' dygn'}</span>
      <span class="stapel"><i style="right:${100 - (ore(r.medelfel) / tak) * 100}%"></i></span><span>± ${ore(r.medelfel)} öre</span></div>`).join('');
  }

  // ---------- allt ----------
  function rita() {
    const S = serie();
    ritaMatare(S); ritaDygn(S); ritaBasta(S); ritaDagar(S); ritaSakerhet();
    const u = D.senaste?.utfardad;
    $('#uppdaterad').textContent = (u ? `Prognosen gjordes ${datum.format(middag(u.slice(0, 10)))} kl ${u.slice(11, 16)}. ` : '')
      + (D.hamtad ? `Hämtad ${new Date(D.hamtad).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })}.` : '');
  }

  // ---------- reklamen under mätaren ----------
  const native = () => !!window.Capacitor?.isNativePlatform?.();
  const plug = (n) => (native() ? window.Capacitor?.Plugins?.[n] || null : null);
  const annons = $('#annons');
  let bannerUppe = false;
  function luckan(h) { document.documentElement.style.setProperty('--annons', `${Math.round(h)}px`); }
  function safeTop() { const p = document.createElement('div'); p.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden'; document.body.append(p); const h = p.offsetHeight; p.remove(); return h; }
  function toppHojd() { return $('#topp').offsetHeight; }
  async function visaBanner() {
    const A = plug('AdMob');
    if (!A) return;
    try {
      // TOP_CENTER räknas från skärmens säkra kant, och pluginet drar av marginalen (constant = −margin):
      // ett negativt tal flyttar alltså bannern nedåt, till luckan precis under mätaren
      await A.showBanner({ adId: CFG.admob?.banner, adSize: 'ADAPTIVE_BANNER', position: 'TOP_CENTER', margin: -(toppHojd() - safeTop()), isTesting: CFG.admob?.test !== false });
      bannerUppe = true;
    } catch { luckan(0); setTimeout(visaBanner, 60_000); }
  }
  let integritetsval = false;
  async function startaReklam() {
    const A = plug('AdMob');
    if (!A) {
      if (/[?&]annons=1/.test(location.search)) { luckan(56); annons.classList.add('webb'); annons.textContent = 'Annons'; }
      return;
    }
    try {
      // 1) Googles samtycke (EU/EES/UK) 2) Apples spårningsfråga 3) AdMob
      const info = await A.requestConsentInfo().catch(() => null);
      if (info && info.status === 'REQUIRED' && info.isConsentFormAvailable) await A.showConsentForm().catch(() => {});
      integritetsval = info?.privacyOptionsRequirementStatus === 'REQUIRED';
      $('#integritetsval').hidden = !integritetsval;
      const t = await A.trackingAuthorizationStatus().catch(() => null);
      if (t?.status === 'notDetermined') await A.requestTrackingAuthorization().catch(() => {});
      await A.initialize({ initializeForTesting: CFG.admob?.test !== false });
      A.addListener('bannerAdSizeChanged', (s) => luckan(s?.height || 0));
      A.addListener('bannerAdFailedToLoad', () => { luckan(0); bannerUppe = false; setTimeout(visaBanner, 60_000); });
      visaBanner();
    } catch { /* ingen reklam den här gången */ }
  }

  // ---------- knappar ----------
  document.querySelectorAll('.flikar [data-dag]').forEach((b) => b.addEventListener('click', () => {
    flikDag = +b.dataset.dag;
    document.querySelectorAll('.flikar [data-dag]').forEach((x) => x.classList.toggle('vald', x === b));
    ritaDygn(serie());
  }));
  document.querySelectorAll('#langder [data-t]').forEach((b) => {
    b.classList.toggle('vald', +b.dataset.t === langd);
    b.addEventListener('click', () => {
      langd = +b.dataset.t; spara('langd', langd);
      document.querySelectorAll('#langder [data-t]').forEach((x) => x.classList.toggle('vald', x === b));
      ritaBasta(serie());
    });
  });
  $('#dagar').addEventListener('click', (e) => {
    const d = e.target.closest('.dag-rad')?.parentElement?.dataset.d;
    if (!d) return;
    oppen = oppen === d ? null : d; spara('oppen', oppen);
    ritaDagar(serie());
  });
  const ark = $('#ark');
  $('#installningar').addEventListener('click', () => { ark.hidden = false; if (bannerUppe) plug('AdMob')?.hideBanner().catch(() => {}); });
  const stang = () => { ark.hidden = true; if (bannerUppe) plug('AdMob')?.resumeBanner().catch(() => {}); };
  $('#stang').addEventListener('click', stang);
  ark.addEventListener('click', (e) => { if (e.target === ark) stang(); });
  $('#moms').checked = moms;
  $('#moms').addEventListener('change', (e) => { moms = e.target.checked; spara('moms', moms); rita(); });
  $('#integritet').addEventListener('click', () => window.open(CFG.integritet, '_blank'));
  $('#integritetsval').addEventListener('click', () => plug('AdMob')?.showPrivacyOptionsForm().catch(() => {}));
  $('#version').textContent = `Version ${CFG.version || ''} (${CFG.webVersion || ''}) · prognos från 8bitcat.github.io/elprisprognos`;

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

  // mätarens höjd styr var listan och reklamen börjar
  const satt = () => document.documentElement.style.setProperty('--topp', `${toppHojd()}px`);
  new ResizeObserver(satt).observe($('#topp'));
  satt();

  rita();
  try { UPD?.notifyAppReady(); } catch { /* ok */ }   // paketet startade – annars rullar pluginet tillbaka
  setTimeout(letaUppdatering, 4000);
  uppdatera();
  setInterval(() => { if (!document.hidden) ritaMatare(serie()); }, 30_000);
  setInterval(() => { if (!document.hidden) uppdatera(); }, 5 * 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) uppdatera(); });
  setTimeout(startaReklam, 800);
})();
