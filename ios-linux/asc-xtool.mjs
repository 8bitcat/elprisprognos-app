// App Store Connect API för bygget utan Mac (ios-linux/): signeringsfiler, byggnummer och uppladdning av ipa.
// Samma API-nyckel som app/tools/asc-app.mjs. Skriver aldrig ut nycklar eller tokens.
//   node ios-linux/asc-xtool.mjs signering <utmapp>     cert.der + profil.mobileprovision (App Store-profil, skapas om den saknas)
//   node ios-linux/asc-xtool.mjs byggnummer             senaste byggnumren för appen
//   node ios-linux/asc-xtool.mjs ladda-upp <ipa> <version> <bygge>   buildUploads-API:t (bara uppladdning, ingen granskning)
//   node ios-linux/asc-xtool.mjs uppladdning <buildUploadId>         status för en uppladdning
//   node ios-linux/asc-xtool.mjs bygge <version> <bygge> [--vanta]   bygget i ASC: processingState (--vanta: tills VALID)
//   node ios-linux/asc-xtool.mjs nasta                               nästa lediga byggnummer (bara siffran)
//   --variant konsol|telefon (samma som ios-linux/variant.sh), eller --bundle … --app … (standard: konsol = Console Empire)
// Körs med Windows-node (node.exe från WSL): nyckelsökvägarna nedan är Windows-sökvägar.
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';

const ISS = '08e19ca3-bbeb-4a09-8096-06f1e3eb6e4b', KID = '94H7H2CY53';
const KEYFILE = 'C:/Users/palss/Downloads/AuthKey_94H7H2CY53.p8';
const DISTKEY = path.join(os.homedir(), '.secrets', 'apple-dist-8bitcat.key');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const VARIANTER = { elprisprognos: ['io.eightbitcat.elprisprognos', '6842198520'] };
const VAR = opt('variant', 'elprisprognos');
if (!VARIANTER[VAR]) { console.error(`okänd variant ${VAR}`); process.exit(1); }
const BUNDLE = opt('bundle', VARIANTER[VAR][0]);
const APPID = opt('app', VARIANTER[VAR][1]);
const VANTA = args.includes('--vanta') ? (args.splice(args.indexOf('--vanta'), 1), true) : false;
const [cmd, ...rest] = args;

const key = fs.readFileSync(KEYFILE, 'utf8');
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now - 60, exp: now + 1140, aud: 'appstoreconnect-v1' });
  return `${h}.${p}.${crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
const API = 'https://api.appstoreconnect.apple.com';
async function call(method, p, body) {
  const r = await fetch(p.startsWith('http') ? p : API + p, { method, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch { /* tomt */ }
  if (!r.ok) { const e = new Error(`${method} ${p} → ${r.status}: ${txt.slice(0, 1500)}`); e.status = r.status; throw e; }
  return j;
}
async function alla(p) { const out = []; let next = p; while (next) { const j = await call('GET', next); out.push(...(j.data || [])); next = j.links?.next || null; } return out; }
const rel = (type, id) => ({ data: { type, id } });

async function signering(ut) {
  fs.mkdirSync(ut, { recursive: true });
  // certifikatet vars publika nyckel hör till den privata nyckeln i .secrets
  const minPub = crypto.createPublicKey(crypto.createPrivateKey(fs.readFileSync(DISTKEY))).export({ type: 'spki', format: 'der' });
  const certs = await alla('/v1/certificates?limit=200');
  let cert = null;
  for (const c of certs) {
    if (!['DISTRIBUTION', 'IOS_DISTRIBUTION'].includes(c.attributes.certificateType)) continue;
    const der = Buffer.from(c.attributes.certificateContent, 'base64');
    const x = new crypto.X509Certificate(der);
    if (Buffer.compare(x.publicKey.export({ type: 'spki', format: 'der' }), minPub) === 0) { cert = { ...c, der, x }; break; }
  }
  if (!cert) throw new Error('hittar inget distributionscertifikat som hör till nyckeln');
  fs.writeFileSync(path.join(ut, 'cert.der'), cert.der);
  console.log(`certifikat: ${cert.attributes.name} ${cert.id} typ ${cert.attributes.certificateType} giltigt till ${cert.attributes.expirationDate}`);

  let bid = (await call('GET', `/v1/bundleIds?filter[identifier]=${BUNDLE}&limit=5`)).data.find((b) => b.attributes.identifier === BUNDLE);
  // tilläggens App ID (widgeten, 1.4) skapas här första gången; appens eget App ID ska redan finnas
  if (!bid && BUNDLE.startsWith(VARIANTER[VAR][0] + '.')) {
    bid = (await call('POST', '/v1/bundleIds', { data: { type: 'bundleIds', attributes: { identifier: BUNDLE, name: `Elprisprognos ${BUNDLE.split('.').pop()}`, platform: 'IOS' } } })).data;
    console.log(`App ID skapat: ${BUNDLE} (${bid.id})`);
  }
  if (!bid) throw new Error(`inget App ID ${BUNDLE}`);
  const profiler = await alla(`/v1/bundleIds/${bid.id}/profiles?limit=50`);
  let prof = null;
  for (const p of profiler) {
    if (p.attributes.profileType !== 'IOS_APP_STORE' || p.attributes.profileState !== 'ACTIVE') continue;
    const cs = await call('GET', `/v1/profiles/${p.id}/certificates?limit=50`);
    if (cs.data.some((c) => c.id === cert.id)) { prof = p; break; }
  }
  if (!prof) {
    console.log('ingen aktiv App Store-profil med certifikatet – skapar en');
    prof = (await call('POST', '/v1/profiles', { data: { type: 'profiles', attributes: { name: `${BUNDLE} xtool ${new Date().toISOString().slice(0, 10)}`, profileType: 'IOS_APP_STORE' }, relationships: { bundleId: rel('bundleIds', bid.id), certificates: { data: [{ type: 'certificates', id: cert.id }] } } } })).data;
  }
  fs.writeFileSync(path.join(ut, 'profil.mobileprovision'), Buffer.from(prof.attributes.profileContent, 'base64'));
  console.log(`profil: ${prof.attributes.name} (${prof.id}) ${prof.attributes.profileType} giltig till ${prof.attributes.expirationDate}`);
  // App ID:ts förmågor (push m.m.) styr vad profilen tillåter
  const caps = await alla(`/v1/bundleIds/${bid.id}/bundleIdCapabilities`);
  console.log('förmågor på App ID:', caps.map((c) => c.attributes.capabilityType).join(', '));
}

async function byggnummer() {
  const b = await call('GET', `/v1/builds?filter[app]=${APPID}&sort=-uploadedDate&limit=8&include=preReleaseVersion`);
  const ver = Object.fromEntries((b.included || []).map((v) => [v.id, v.attributes.version]));
  for (const x of b.data) console.log(`${ver[x.relationships?.preReleaseVersion?.data?.id] || '?'} (${x.attributes.version}) ${x.attributes.processingState} ${x.attributes.uploadedDate}`);
}

async function laddaUpp(ipa, version, bygge) {
  const data = fs.readFileSync(ipa);
  const bu = (await call('POST', '/v1/buildUploads', { data: { type: 'buildUploads', attributes: { cfBundleShortVersionString: version, cfBundleVersion: bygge, platform: 'IOS' }, relationships: { app: rel('apps', APPID) } } })).data;
  console.log(`buildUpload ${bu.id} ${bu.attributes.state?.state}`);
  const f = (await call('POST', '/v1/buildUploadFiles', { data: { type: 'buildUploadFiles', attributes: { assetType: 'ASSET', fileName: path.basename(ipa), fileSize: data.length, uti: 'com.apple.ipa' }, relationships: { buildUpload: rel('buildUploads', bu.id) } } })).data;
  const ops = f.attributes.uploadOperations || [];
  console.log(`buildUploadFile ${f.id}: ${ops.length} delar, ${data.length} byte`);
  for (const op of ops) {
    const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
    const r = await fetch(op.url, { method: op.method, headers, body: data.subarray(op.offset, op.offset + op.length) });
    if (!r.ok) throw new Error(`del ${op.partNumber}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  }
  const md5 = crypto.createHash('md5').update(data).digest('hex');
  const c = (await call('PATCH', `/v1/buildUploadFiles/${f.id}`, { data: { type: 'buildUploadFiles', id: f.id, attributes: { uploaded: true, sourceFileChecksums: { file: { hash: md5, algorithm: 'MD5' } } } } })).data;
  console.log(`commit: ${c.attributes.assetDeliveryState?.state || JSON.stringify(c.attributes.assetDeliveryState)}`);
  await uppladdning(bu.id, true);
}

async function uppladdning(id, vanta = false) {
  for (let i = 0; i < (vanta ? 60 : 1); i++) {
    const a = (await call('GET', `/v1/buildUploads/${id}`)).data.attributes;
    const s = a.state || {};
    console.log(`${new Date().toISOString().slice(11, 19)} ${s.state} fel=${JSON.stringify(s.errors || [])} varningar=${JSON.stringify(s.warnings || [])}`);
    if (vanta && s.state === 'FAILED') throw new Error(`uppladdningen misslyckades: ${JSON.stringify(s.errors || [])}`);
    if (!vanta || s.state === 'COMPLETE') return;
    await new Promise((r) => setTimeout(r, 20000));
  }
  if (vanta) throw new Error('uppladdningen blev inte klar på 20 minuter');
}

async function bygge(version, nr, vanta = false) {
  // Apple behöver ofta några minuter innan bygget ens syns; vänta upp till 45 min på VALID
  for (let i = 0; i < (vanta ? 90 : 1); i++) {
    const b = await call('GET', `/v1/builds?filter[app]=${APPID}&filter[version]=${nr}&filter[preReleaseVersion.version]=${version}&limit=5`);
    for (const x of b.data) console.log(`${new Date().toISOString().slice(11, 19)} bygge ${x.id} (${x.attributes.version}) ${x.attributes.processingState} utgår ${x.attributes.expirationDate} ${x.attributes.uploadedDate}`);
    if (!b.data.length) console.log(`${new Date().toISOString().slice(11, 19)} inget bygge än`);
    const st = b.data[0]?.attributes.processingState;
    if (!vanta) return;
    if (st === 'VALID') return;
    if (['INVALID', 'FAILED'].includes(st)) throw new Error(`bygget ${version} (${nr}) är ${st}`);
    await new Promise((r) => setTimeout(r, 30000));
  }
  throw new Error(`bygget ${version} (${nr}) blev inte VALID på 45 minuter`);
}

// nästa lediga byggnummer: högsta CFBundleVersion bland alla appens byggen + 1 (heltalsdelen före första punkten)
async function nasta() {
  const b = await alla(`/v1/builds?filter[app]=${APPID}&limit=200&fields[builds]=version`);
  const max = Math.max(0, ...b.map((x) => parseInt(String(x.attributes.version).split('.')[0], 10)).filter((n) => Number.isFinite(n)));
  console.log(String(max + 1));
}

const kor = { signering: () => signering(rest[0]), byggnummer, nasta, 'ladda-upp': () => laddaUpp(...rest), uppladdning: () => uppladdning(rest[0], rest[1] === 'vanta'), bygge: () => bygge(rest[0], rest[1], VANTA) }[cmd];
if (!kor) { console.log('kommandon: signering <utmapp> | byggnummer | nasta | ladda-upp <ipa> <version> <bygge> | uppladdning <id> [vanta] | bygge <version> <bygge> [--vanta]'); process.exit(1); }
kor().catch((e) => { console.error('FEL', e.message); process.exit(1); });
