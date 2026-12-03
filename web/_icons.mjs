import { chromium } from 'playwright';
import fs from 'node:fs';
const svg = fs.readFileSync('public/favicon.svg', 'utf8');
const b = await chromium.launch();
for (const [n, s] of [['favicon-32.png', 32], ['apple-touch-icon.png', 180]]) {
  const pg = await b.newPage({ viewport: { width: s, height: s } });
  const bg = n.startsWith('apple') ? '#d9d8d3' : 'transparent';
  await pg.setContent(`<html><body style="margin:0;background:${bg}"><div style="width:${s}px;height:${s}px;display:grid;place-items:center">${svg.replace('<svg', `<svg width="${Math.round(s * (n.startsWith('apple') ? 0.8 : 1))}" height="${Math.round(s * (n.startsWith('apple') ? 0.8 : 1))}"`)}</div></body></html>`);
  await pg.screenshot({ path: `public/${n}`, omitBackground: bg === 'transparent' });
}
await b.close();
