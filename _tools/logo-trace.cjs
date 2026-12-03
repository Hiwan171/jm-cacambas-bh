// Vector trace of the original JM logo (yellow face, white extrusion, white CAÇAMBAS) from the old site's artwork.
const sharp = require('../web/node_modules/sharp');
const potrace = require('potrace');
const fs = require('fs');
const SRC = '../site/jmcacambasbh.com.br/wp-content/uploads/2023/05/Imagem-do-WhatsApp-de-2023-03-22-as-12.09.47.jpg';
const box = { left: 380, top: 172, width: 310, height: 212 }; // JM + CAÇAMBAS, no phone line
const S = 4;
const trace = (buf) => new Promise((res, rej) => potrace.trace(buf, { threshold: 128, turdSize: 180, optTolerance: 0.9, alphaMax: 1.0 }, (e, svg) => e ? rej(e) : res(svg)));
(async () => {
  const { data, info } = await sharp(SRC).extract(box).resize(box.width * S, box.height * S, { kernel: 'lanczos3' }).blur(0.9).raw().toBuffer({ resolveWithObject: true });
  const mk = (test) => {
    const out = Buffer.alloc(info.width * info.height);
    for (let i = 0; i < out.length; i++) {
      const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
      out[i] = test(r, g, b, Math.floor(i / info.width)) ? 0 : 255; // potrace traces dark
    }
    return sharp(out, { raw: { width: info.width, height: info.height, channels: 1 } }).png().toBuffer();
  };
  const yellow = await mk((r, g, b) => r > 170 && g > 160 && b < 120);
  const white = await mk((r, g, b) => r > 185 && g > 185 && b > 150);
  const ink = await mk((r, g, b, y) => y < (338 - box.top) * S && (Math.max(r, g, b) < 115 || (r > 150 && g > 150))); // anything not blue = letter + outline
  const d = (svg) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(' ');
  const out = { w: info.width, h: info.height, yellow: d(await trace(yellow)), white: d(await trace(white)), ink: d(await trace(ink)) };
  fs.writeFileSync('logo-paths.json', JSON.stringify(out));
  console.log(out.w, out.h, out.yellow.length, out.white.length, out.ink.length);
})();
