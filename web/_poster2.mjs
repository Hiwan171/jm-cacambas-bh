import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h, dpr] of [['poster-d', 1440, 900, 1], ['poster-m', 390, 844, 2]]) {
  const pg = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  await pg.goto('http://localhost:4321/debug-truck/?p=0');
  await pg.waitForFunction(() => document.title === 'done', null, { timeout: 120000 });
  await pg.evaluate(() => { document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent'; document.querySelector('astro-dev-toolbar')?.remove(); });
  await pg.screenshot({ path: `../_glb/${name}.png`, omitBackground: true });
}
await b.close();
