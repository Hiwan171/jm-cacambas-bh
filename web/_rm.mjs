import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
await pg.goto('http://127.0.0.1:4400/');
await pg.waitForTimeout(2500);
for (const sel of ['.svr', '.mat']) {
  await pg.evaluate((s) => document.querySelector(s).scrollIntoView(), sel);
  await pg.waitForTimeout(800);
  await pg.screenshot({ path: `../_glb/rm-${sel.slice(1)}.png` });
}
await b.close();
