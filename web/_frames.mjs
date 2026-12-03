import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [w, h] of (process.argv[2] || '1440x900').split(',').map((s) => s.split('x').map(Number))) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  await pg.goto('http://localhost:4321/');
  await pg.waitForTimeout(7000);
  await pg.screenshot({ path: `../_glb/clean-${w}x${h}.png` });
  await pg.close();
}
await b.close();
