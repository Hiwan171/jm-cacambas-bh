import { chromium } from 'playwright';
const ps = (process.argv[2] || '0').split(',');
const w = +(process.argv[3] || 1440), h = +(process.argv[4] || 900);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: w, height: h } });
pg.on('pageerror', (e) => console.log('ERR', e.message));
pg.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
for (const p of ps) {
  await pg.goto(`http://localhost:4321/debug-truck/?p=${p}`);
  await pg.waitForFunction(() => document.title === 'done', null, { timeout: 120000 });
  await pg.screenshot({ path: `../_glb/rig-${w}-${p}.png` });
}
await b.close();
