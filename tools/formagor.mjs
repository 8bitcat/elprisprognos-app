// Elprisprognos: kollar App ID:t och slår på push (servernotiserna, 1.3) via App Store Connect API (kopia av Toy Tycoons formagor.mjs).
//   node tools/formagor.mjs
import fs from 'fs';
import crypto from 'crypto';
const ISS = '08e19ca3-bbeb-4a09-8096-06f1e3eb6e4b', KID = '94H7H2CY53';
const p8 = fs.readFileSync('C:/Users/palss/Downloads/AuthKey_94H7H2CY53.p8', 'utf8');
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const jwt = () => { const now = Math.floor(Date.now() / 1000); const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' }); return `${h}.${p}.${crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key: p8, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`; };
async function asc(method, p, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + p, { method, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); if (!r.ok) throw new Error(`${method} ${p} → ${r.status}: ${t.slice(0, 3000)}`); return t ? JSON.parse(t) : null;
}
const APPAR = [
  { id: 'io.eightbitcat.elprisprognos', namn: 'Elprisprognos', formagor: ['PUSH_NOTIFICATIONS'] },
];
const _GAMLA = [
  { id: 'io.eightbitcat.earnyourtime', namn: 'Earn Your Time', formagor: ['PUSH_NOTIFICATIONS', 'FAMILY_CONTROLS'] },
  { id: 'io.eightbitcat.earnyourtime.monitor', namn: 'Earn Your Time Monitor', formagor: ['FAMILY_CONTROLS'] },
];
for (const a of APPAR) {
  let bid = (await asc('GET', `/v1/bundleIds?filter[identifier]=${a.id}`)).data.find((d) => d.attributes.identifier === a.id);
  if (!bid) { bid = (await asc('POST', '/v1/bundleIds', { data: { type: 'bundleIds', attributes: { identifier: a.id, name: a.namn, platform: 'IOS' } } })).data; console.log(`+ App ID ${a.id}`); }
  else console.log(`✓ App ID ${a.id}`);
  const har = (await asc('GET', `/v1/bundleIds/${bid.id}/bundleIdCapabilities`)).data.map((x) => x.attributes.capabilityType);
  for (const typ of a.formagor) {
    if (har.includes(typ)) { console.log(`  ✓ ${typ}`); continue; }
    try { await asc('POST', '/v1/bundleIdCapabilities', { data: { type: 'bundleIdCapabilities', attributes: { capabilityType: typ }, relationships: { bundleId: { data: { type: 'bundleIds', id: bid.id } } } } }); console.log(`  + ${typ}`); }
    catch (e) { console.log(`  ✗ ${typ}: ${e.message}`); }
  }
  console.log('  förmågor nu:', (await asc('GET', `/v1/bundleIds/${bid.id}/bundleIdCapabilities`)).data.map((x) => x.attributes.capabilityType).join(', '));
}
const app = (await asc('GET', `/v1/apps?filter[bundleId]=io.eightbitcat.elprisprognos`)).data[0];
console.log('appen i ASC:', app ? `${app.id} ${app.attributes.name} (${app.attributes.primaryLocale})` : 'SAKNAS');
