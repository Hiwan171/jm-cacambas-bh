import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:4321/';
const w = +(process.argv[3] || 1440), h = +(process.argv[4] || 900);
const stops = (process.argv[5] || '0').split(',').map(Number);
const tag = process.argv[6] || 'peek';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: w, height: h } });
pg.on('pageerror', (e) => console.log('ERR', e.message));
pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 300)); });
await pg.goto(url, { waitUntil: 'load' });
await pg.waitForTimeout(6000);
for (const s of stops) {
  await pg.evaluate((y) => { window.scrollTo(0, y * innerHeight); }, s);
  await pg.waitForTimeout(2500);
  await pg.screenshot({ path: `../_glb/${tag}-${w}-${s}.png` });
}
await b.close();
