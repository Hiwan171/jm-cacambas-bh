import { chromium } from 'playwright';
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
await pg.goto('http://localhost:4321/');
await pg.waitForTimeout(1500);
const r = await pg.evaluate(async () => {
  await document.fonts.ready;
  const out = {};
  for (const [t, w] of [['CAÇAMBAS', 850], ['3295-6000', 800], ['FALE COM A GENTE', 850], ['CUIDADO COM GOLPES', 850], ['SERVIÇOS', 850], ['ZONA HIPERCENTRAL', 850], ['A EMPRESA', 850], ['GALERIA DE FOTOS', 850]]) {
    const s = document.createElement('span');
    s.style.cssText = `font-family:Stencil;font-weight:${w};font-size:100px;white-space:nowrap;position:absolute;letter-spacing:-0.01em`;
    s.textContent = t; document.body.appendChild(s);
    out[t] = s.getBoundingClientRect().width / 100; s.remove();
  }
  return out;
});
console.log(r); await b.close();
