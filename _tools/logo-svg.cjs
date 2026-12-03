const fs = require('fs');
const sharp = require('../web/node_modules/sharp');
const p = JSON.parse(fs.readFileSync('logo-paths.json', 'utf8'));
const pad = 60;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${p.w + pad * 2} ${p.h + pad * 2}">
<rect x="${-pad}" y="${-pad}" width="${p.w + pad * 2}" height="${p.h + pad * 2}" fill="#3e4095"/>
<path fill="#1f2030" d="${p.ink}"/>
<path fill="#fff" d="${p.white}"/>
<path fill="#fff200" d="${p.yellow}"/>
</svg>`;
fs.writeFileSync('logo-full.svg', svg);
sharp(Buffer.from(svg)).resize(760).png().toFile('../_glb/logo-svg.png').then(() => console.log('svg bytes', svg.length));
