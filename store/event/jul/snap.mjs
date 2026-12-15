import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('D:/Qisy/QISYFrontend/QISYFrontend-1/node_modules/playwright');
const b = await chromium.launch();
for (const [typ, w, h, fil] of [['kort', 1920, 1080, 'kort.jpg'], ['sida', 1080, 1920, 'sida.jpg']]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`file:///D:/Elprisprognos/app/store/event/jul/bild.html?typ=${typ}`); await p.waitForTimeout(500);
  await p.screenshot({ path: `D:/Elprisprognos/app/store/event/jul/${fil}`, type: 'jpeg', quality: 92 });
}
await b.close(); console.log('klart');
