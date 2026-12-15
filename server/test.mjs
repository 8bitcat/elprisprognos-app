// Prov mot den driftsatta servern: registrerar två låtsaskoder, frågar larmet vad det skulle skicka (skickar inget),
// provar APNs-nyckeln mot Apple med en låtsaskod (BadDeviceToken = nyckeln godtas) och städar.
//   node server/test.mjs        (TEST_NYCKEL läses ur .secrets och skrivs aldrig ut)
import fs from 'fs';
const BAS = 'https://elprisprognos.8bitcat.io';
const nyckel = fs.readFileSync('C:/Users/palss/.secrets/elprisprognos-test.txt', 'utf8').trim();
const post = async (p, d) => (await fetch(BAS + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })).json();
const a = 'a'.repeat(64), b = 'b'.repeat(64);
console.log('token morgon:', await post('/token', { token: a, zon: 'SE4', moms: true, morgon: true, tz: -60 }));
console.log('token bara lokala:', await post('/token', { token: b, zon: 'SE3', moms: false, morgon: false, tz: -60 }));
console.log('fel token:', await post('/token', { token: 'xyz' }));
console.log('plan nu:', JSON.stringify((await post('/test/plan', { nyckel })).plan, null, 1));
// fyra dagar fram kl 17.30 svensk tid: b ska få «vi saknar dig», a får morgon-notisen
const om4 = new Date(Date.now() + 4 * 864e5); om4.setUTCHours(16, 30, 0, 0);
console.log('plan om 4 dagar 17.30:', JSON.stringify((await post('/test/plan', { nyckel, nu: om4.getTime() })).plan, null, 1));
console.log('APNs med låtsaskod:', JSON.stringify(await post('/test/skicka', { nyckel, token: a, zon: 'SE4' })));
console.log('städa:', await post('/test/stada', { nyckel, tokens: [a, b] }));
console.log('läget:', await (await fetch(BAS + '/')).json());
