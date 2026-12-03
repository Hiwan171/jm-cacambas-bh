import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
await pg.goto('http://localhost:4321/debug-truck/?p=0');
await pg.waitForFunction(() => document.title === 'done', null, { timeout: 120000 });
await pg.evaluate(() => { document.body.style.background = 'transparent'; document.documentElement.style.background = 'transparent'; document.querySelector('astro-dev-toolbar')?.remove(); });
await pg.screenshot({ path: '../_glb/poster.png', omitBackground: true, clip: { x: 150, y: 240, width: 1300, height: 560 } });
await b.close();
