import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
await pg.goto('https://trionn.com/', { waitUntil: 'commit', timeout: 120000 });
await pg.waitForTimeout(18000);
const ys = await pg.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^\s*(MOTION|DESIGN IN|Concepts, explorations)/i.test(e.textContent || '')).map((e) => [e.textContent.trim().slice(0, 30), Math.round(e.getBoundingClientRect().top + scrollY)]));
console.log(JSON.stringify(ys));
// jump near the section with wheel steps (smooth scroll libs need wheel)
let y = 0;
const target = (ys.find((v) => /Concepts/i.test(v[0])) || ys[0] || ['', 12000])[1] - 2600;
while (y < target) { await pg.mouse.wheel(0, 600); await pg.waitForTimeout(120); y = await pg.evaluate(() => scrollY); }
await pg.waitForTimeout(1500);
for (let i = 0; i < 42; i++) {
  await pg.mouse.wheel(0, 170);
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: `../_glb/trionn/f-${String(i).padStart(2, '0')}.png`, timeout: 90000, animations: 'allow', caret: 'initial' }).catch((e) => console.log('shot fail', i, e.message.slice(0, 80)));
}
console.log('done', await pg.evaluate(() => scrollY));
await b.close();
