import { chromium } from 'playwright';
const [,, sel, w = '1440', h = '900', tag = 'sec', offs = '0'] = process.argv;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: +w, height: +h } });
pg.on('pageerror', (e) => console.log('ERR', e.message));
await pg.goto('http://localhost:4321/');
await pg.waitForTimeout(4000);
for (const o of offs.split(',').map(Number)) {
  await pg.evaluate(([s, o]) => { const el = document.querySelector(s); const y = el.getBoundingClientRect().top + scrollY + o * innerHeight; window.__lenis ? window.__lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y); }, [sel, o]);
  await pg.waitForTimeout(1800);
  await pg.screenshot({ path: `../_glb/${tag}-${w}-${o}.png`, timeout: 120000 }).catch((e) => console.log('fail', o, e.message.slice(0, 60)));
}
await b.close();
