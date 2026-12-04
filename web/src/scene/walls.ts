// The block's walls in the Zona Hipercentral scene (scene/shop.ts), painted in code like a downtown BH street:
// faded paint on render, patches repainted over old pixo, damp at the foot, drips from the sills and ledges,
// render fallen off down to the bricks, cracks out of the window corners, steel shutters closed and covered in
// xarpi (BH's pixo), lambe-lambe posters, an "aluga-se" plate. A colour map and a bump map (the relief the
// street lamp grazes at night). And the windows: frames, iron grilles, glass, a curtain lit at night.
import * as THREE from 'three';

const INK = '#121315';

function rng(seed: number) {
  let s = Math.floor(seed) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); return c; };
const hex = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** The colour times k (k < 1 darker, > 1 lighter), as rgba. */
const shade = (h: string, k: number, a = 1) => { const [r, g, b] = hex(h).map((v) => Math.round(Math.min(255, Math.max(0, v * k)))); return `rgba(${r},${g},${b},${a})`; };

let grainC: HTMLCanvasElement | null = null;
function grain() {
  if (grainC) return grainC;
  const c = canvas(256, 256), x = c.getContext('2d')!, d = x.createImageData(256, 256), r = rng(7);
  for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (r() - 0.5) * 140; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0);
  return (grainC = c);
}
/** Tile the grain over the whole canvas at a scale (big scales: soft blotches), blended. */
function grainOver(x: CanvasRenderingContext2D, W: number, H: number, scale: number, alpha: number, op: GlobalCompositeOperation) {
  const g = grain(), s = 256 * scale;
  x.save(); x.globalAlpha = alpha; x.globalCompositeOperation = op; x.imageSmoothingEnabled = scale > 1.5;
  for (let y = 0; y < H; y += s) for (let xx = 0; xx < W; xx += s) x.drawImage(g, xx, y, s, s);
  x.restore();
}

// ---- pixo: tall, narrow, straight-stroked letters with spiked tops (each character always the same glyph)
function glyph(c: CanvasRenderingContext2D, x: number, yb: number, h: number, code: number) {
  const g = rng(code * 131 + 7);
  const w = h * (0.26 + g() * 0.12);
  const kind = code % 6;
  const stems = kind === 4 ? 0 : 1 + (code % 3 === 0 ? 1 : 0);
  for (let s = 0; s < stems; s++) {
    const sx = x + (stems === 1 ? (code % 2 ? 0 : w) : s * w);
    c.moveTo(sx, yb + (g() < 0.35 ? h * 0.14 : 0));
    c.lineTo(sx, yb - h);
    if (g() < 0.65) { c.moveTo(sx - w * 0.22, yb - h * 0.86); c.lineTo(sx, yb - h * 1.1); c.lineTo(sx + w * 0.22, yb - h * 0.86); }
  }
  if (kind === 0) { c.moveTo(x, yb - h * 0.52); c.lineTo(x + w, yb - h * 0.6); }
  if (kind === 1) { c.moveTo(x, yb - h); c.lineTo(x + w, yb); }
  if (kind === 2) { c.moveTo(x, yb - h * 0.94); c.lineTo(x + w, yb - h * 0.94); c.moveTo(x, yb - h * 0.42); c.lineTo(x + w, yb - h * 0.5); }
  if (kind === 3) { c.moveTo(x + w, yb - h); c.lineTo(x, yb - h * 0.5); c.lineTo(x + w, yb); }
  if (kind === 4) { c.moveTo(x, yb); c.lineTo(x + w * 0.5, yb - h * 1.08); c.lineTo(x + w, yb); c.moveTo(x + w * 0.2, yb - h * 0.4); c.lineTo(x + w * 0.8, yb - h * 0.4); }
  if (kind === 5) { c.moveTo(x, yb - h); c.lineTo(x + w, yb - h * 0.75); c.lineTo(x, yb - h * 0.45); c.lineTo(x + w, yb); }
  if (g() < 0.5) { c.moveTo(x - w * 0.15, yb); c.lineTo(x + w * 0.35, yb); }
  return w;
}
/** A tag: the word in pixo, sprayed (soft overspray, a few drips). Returns its width. */
function tag(c: CanvasRenderingContext2D, x: number, yb: number, h: number, word: string, color: string, r: () => number) {
  c.save();
  c.translate(x, yb);
  c.transform(1, 0, -0.06 - r() * 0.08, 1, 0, 0); // leaning a little
  c.strokeStyle = color; c.lineWidth = Math.max(1.2, h * 0.07); c.lineCap = 'butt'; c.lineJoin = 'miter';
  c.shadowColor = color; c.shadowBlur = h * 0.05;
  c.beginPath();
  let cx = 0;
  for (const ch of word) {
    if (ch === ' ') { cx += h * 0.25; continue; }
    cx += glyph(c, cx, (r() - 0.5) * h * 0.06, h, ch.charCodeAt(0)) + h * 0.1;
  }
  c.stroke();
  // drips
  c.shadowBlur = 0; c.lineWidth = Math.max(0.8, h * 0.025);
  c.beginPath();
  for (let i = 0; i < word.length; i++) if (r() < 0.3) { const dx = r() * cx; c.moveTo(dx, 0); c.lineTo(dx, h * (0.15 + r() * 0.5)); }
  c.stroke();
  // the signature under it, small
  if (r() < 0.5) { c.lineWidth = Math.max(0.8, h * 0.03); c.beginPath(); c.moveTo(0, h * 0.18); c.lineTo(cx * 0.8, h * 0.14); c.stroke(); }
  c.restore();
  return cx;
}
const WORDS = ['XARPI', 'LOKOS', 'BH 031', 'OS MAIS', 'PIXO', 'RUA', 'VNDL', 'TRIBO', 'KAOS', 'NOIS', 'CREW', 'ZN'];

export type Win = { x: number; y: number; w: number; h: number }; // centre and size, meters (wall-local, y up from its foot)
export type WallSpec = {
  w: number; h: number; base: string; seed: number; ppm: number;
  windows: Win[];
  blanks?: Win[]; // walled-up openings / air conditioners (no mesh)
  shutters?: { x0: number; x1: number; h: number; aluga?: boolean }[];
  posters?: { x0: number; x1: number }[];
  ledges?: number[]; // the floors' ledge lines (y)
  tagRows?: { y: number; h: number }[]; // bands of pixo (baseline y, letter height)
  damp?: boolean; // the damp tide at the foot (walls standing on the sidewalk)
};

export function paintWall(s: WallSpec) {
  const W = Math.round(s.w * s.ppm), H = Math.round(s.h * s.ppm);
  const cc = canvas(W, H), bc = canvas(W, H);
  const c = cc.getContext('2d')!, b = bc.getContext('2d')!;
  const r = rng(s.seed);
  const P = (m: number) => m * s.ppm, Y = (m: number) => (s.h - m) * s.ppm;

  // ---- the render, painted: base, a darker foot, soft blotches of other tones
  c.fillStyle = s.base; c.fillRect(0, 0, W, H);
  const foot = c.createLinearGradient(0, 0, 0, H);
  foot.addColorStop(0, shade(s.base, 0.92, 0.5)); foot.addColorStop(0.55, shade(s.base, 1, 0)); foot.addColorStop(1, shade(s.base, 0.8, 0.45));
  c.fillStyle = foot; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = r() * H, rad = P(0.5 + r() * 2.2);
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, shade(s.base, 0.85 + r() * 0.3, 0.35)); g.addColorStop(1, shade(s.base, 1, 0));
    c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);

  // ---- old pixo, then patches painted over it in a not-quite-matching colour, then new pixo (later)
  for (let i = 0; i < 5; i++) tag(c, r() * W * 0.9, Y(1.2 + r() * (s.h - 2)), P(0.5 + r() * 0.4), WORDS[Math.floor(r() * WORDS.length)], shade(INK, 1, 0.55), r);
  for (let i = 0; i < 6; i++) {
    const x = r() * W, y = r() * H * 0.9, w = P(1 + r() * 3), h = P(0.6 + r() * 1.4);
    c.fillStyle = shade(s.base, 0.9 + r() * 0.25, 0.92);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + (r() - 0.5) * 6); c.lineTo(x + w + (r() - 0.5) * 8, y + h); c.lineTo(x, y + h + (r() - 0.5) * 6); c.fill();
    b.fillStyle = '#868686'; b.fillRect(x, y, w, h);
  }

  // ---- ledges between the floors (a light band, raised), drips under them
  for (const ly of s.ledges ?? []) {
    c.fillStyle = shade(s.base, 1.12); c.fillRect(0, Y(ly + 0.09), W, P(0.18));
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, Y(ly - 0.09), W, P(0.03));
    b.fillStyle = '#b4b4b4'; b.fillRect(0, Y(ly + 0.09), W, P(0.18));
    for (let x = 0; x < W; x += P(0.25 + r() * 0.9)) drip(c, x, Y(ly - 0.09), P(0.04 + r() * 0.18), P(0.3 + r() * 1.4), 0.22);
  }

  // ---- drips from the top
  for (let i = 0; i < 40; i++) drip(c, r() * W, 0, P(0.05 + r() * 0.35), P(0.4 + r() * 2.8), 0.12 + r() * 0.18);

  // ---- render fallen off, down to the bricks
  for (let i = 0; i < 7; i++) {
    const x = r() * W, y = P(0.6) + r() * (H - P(1.2)), rad = P(0.25 + r() * 0.6);
    const pts: [number, number][] = [];
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, rr = rad * (0.55 + r() * 0.6); pts.push([x + Math.cos(a) * rr * 1.4, y + Math.sin(a) * rr]); }
    const path = () => { c.beginPath(); pts.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); };
    c.save(); path(); c.clip();
    bricks(c, x - rad * 2, y - rad * 1.4, rad * 4, rad * 2.8, s.ppm, r, false);
    c.restore();
    c.save(); path(); c.strokeStyle = shade(s.base, 1.25); c.lineWidth = 2; c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 3; c.shadowOffsetY = 2; c.stroke(); c.restore();
    b.save(); b.beginPath(); pts.forEach(([px, py], k) => (k ? b.lineTo(px, py) : b.moveTo(px, py))); b.closePath(); b.clip();
    bricks(b, x - rad * 2, y - rad * 1.4, rad * 4, rad * 2.8, s.ppm, r, true);
    b.restore();
  }

  // ---- the windows' surrounds: the sill's drips, cracks out of the corners
  for (const w of s.windows) {
    const x0 = P(w.x - w.w / 2), x1 = P(w.x + w.w / 2), yS = Y(w.y - w.h / 2);
    drip(c, x0 + P(0.06), yS + P(0.06), P(0.12), P(0.8 + r() * 1.4), 0.3);
    drip(c, x1 - P(0.12), yS + P(0.06), P(0.12), P(0.6 + r() * 1.6), 0.3);
    c.fillStyle = 'rgba(10,10,10,0.35)'; c.fillRect(x0 - P(0.08), Y(w.y + w.h / 2) - P(0.05), x1 - x0 + P(0.16), P(0.05)); // the lintel's shadow line
    if (r() < 0.7) crack(c, b, r() < 0.5 ? x0 : x1, r() < 0.5 ? yS : Y(w.y + w.h / 2), r() < 0.5 ? -1 : 1, s.ppm, r);
  }
  for (const w of s.blanks ?? []) blank(c, b, P(w.x - w.w / 2), Y(w.y + w.h / 2), P(w.w), P(w.h), s, r);

  // ---- steel shutters, closed, covered in pixo
  for (const sh of s.shutters ?? []) shutter(c, b, P(sh.x0), Y(sh.h), P(sh.x1 - sh.x0), P(sh.h), s.ppm, r, sh.aluga);

  // ---- lambe-lambe posters
  for (const ps of s.posters ?? []) posters(c, b, P(ps.x0), Y(2.5), P(ps.x1 - ps.x0), P(1.5), s.ppm, r);

  // ---- damp at the foot: a dark tide with a ragged line
  if (s.damp !== false) {
  c.save();
  c.beginPath(); c.moveTo(0, H);
  const tide = (x: number) => Y(0.45 + 0.25 * Math.sin(x / P(1.7)) + 0.15 * Math.sin(x / P(0.43) + 1.3));
  for (let x = 0; x <= W; x += 6) c.lineTo(x, tide(x) + (r() - 0.5) * 3);
  c.lineTo(W, H); c.closePath();
  const dg = c.createLinearGradient(0, H, 0, Y(1));
  dg.addColorStop(0, 'rgba(30,34,26,0.55)'); dg.addColorStop(1, 'rgba(30,34,26,0.18)');
  c.fillStyle = dg; c.fill();
  c.strokeStyle = 'rgba(25,26,20,0.3)'; c.lineWidth = 3; c.stroke();
  c.restore();
  }

  // ---- new pixo (rows the spec asks for, and a few loose)
  for (const row of s.tagRows ?? []) {
    let x = P(0.3 + r() * 0.8);
    while (x < W - P(1.5)) {
      const word = WORDS[Math.floor(r() * WORDS.length)];
      const col = r() < 0.78 ? INK : r() < 0.5 ? '#1f3f99' : '#8c1c1c';
      x += tag(c, x, Y(row.y + (r() - 0.5) * 0.2), P(row.h * (0.8 + r() * 0.35)), word, col, r) + P(0.4 + r() * 1.6);
    }
  }

  // ---- grain over everything (render texture), and in the relief
  grainOver(c, W, H, 1, 0.16, 'overlay');
  grainOver(c, W, H, 7, 0.22, 'overlay');
  grainOver(b, W, H, 1, 0.55, 'source-over');
  grainOver(b, W, H, 4, 0.25, 'overlay');

  return { color: cc, bump: bc };
}

function drip(c: CanvasRenderingContext2D, x: number, y: number, w: number, len: number, a: number) {
  const g = c.createLinearGradient(0, y, 0, y + len);
  g.addColorStop(0, `rgba(28,26,22,${a})`); g.addColorStop(1, 'rgba(28,26,22,0)');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w * 0.6, y + len); c.lineTo(x + w * 0.35, y + len); c.closePath(); c.fill();
}

function bricks(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ppm: number, r: () => number, bump: boolean) {
  const bw = 0.2 * ppm, bh = 0.095 * ppm, m = Math.max(1, 0.012 * ppm);
  c.fillStyle = bump ? '#3c3c3c' : '#8a8479'; c.fillRect(x, y, w, h); // the mortar (deep)
  let row = 0;
  for (let yy = y; yy < y + h; yy += bh, row++) {
    for (let xx = x - (row % 2) * bw * 0.5; xx < x + w; xx += bw) {
      if (bump) { c.fillStyle = `rgb(${92 + Math.round(r() * 20)},${92 + Math.round(r() * 20)},${92 + Math.round(r() * 20)})`; }
      else { const k = 0.8 + r() * 0.35; c.fillStyle = `rgb(${Math.round(168 * k)},${Math.round(84 * k)},${Math.round(52 * k)})`; }
      c.fillRect(xx + m / 2, yy + m / 2, bw - m, bh - m);
    }
  }
  if (!bump) { c.fillStyle = 'rgba(40,30,20,0.25)'; c.fillRect(x, y, w, h); }
}

function crack(c: CanvasRenderingContext2D, b: CanvasRenderingContext2D, x: number, y: number, dir: number, ppm: number, r: () => number) {
  const pts: [number, number][] = [[x, y]];
  let a = dir > 0 ? Math.PI * 0.25 : Math.PI * 0.75;
  if (r() < 0.5) a = -a;
  for (let i = 0; i < 9; i++) { a += (r() - 0.5) * 0.9; const l = ppm * (0.08 + r() * 0.16); const [px, py] = pts[pts.length - 1]; pts.push([px + Math.cos(a) * l * dir, py + Math.sin(a) * l]); }
  for (const [ctx, col, lw] of [[c, 'rgba(18,18,18,0.55)', 1.2], [b, '#202020', 2.2]] as const) {
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
  }
}

/** A walled-up opening or an air conditioner box with its drip stain. */
function blank(c: CanvasRenderingContext2D, b: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: WallSpec, r: () => number) {
  if (r() < 0.5) {
    c.fillStyle = shade(s.base, 0.88); c.fillRect(x, y, w, h); // filled in, a slightly different render
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.5; c.strokeRect(x, y, w, h);
    b.fillStyle = '#787878'; b.fillRect(x, y, w, h);
    return;
  }
  const aw = w * 0.8, ah = h * 0.42, ax = x + (w - aw) / 2, ay = y + h * 0.3;
  drip(c, ax + aw * 0.7, ay + ah, aw * 0.12, h * 1.6, 0.4);
  c.fillStyle = '#c9c6bd'; c.fillRect(ax, ay, aw, ah);
  c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(ax, ay + ah * 0.85, aw, ah * 0.15);
  c.strokeStyle = 'rgba(40,40,40,0.6)'; c.lineWidth = 1;
  for (let k = 1; k < 8; k++) { c.beginPath(); c.moveTo(ax + aw * 0.08, ay + (ah * k) / 8); c.lineTo(ax + aw * 0.6, ay + (ah * k) / 8); c.stroke(); }
  c.beginPath(); c.arc(ax + aw * 0.8, ay + ah * 0.5, ah * 0.32, 0, Math.PI * 2); c.stroke();
  b.fillStyle = '#d0d0d0'; b.fillRect(ax, ay, aw, ah);
  void r;
}

/** A steel roll-up shutter, closed: ribs, its box on top, rust, covered in pixo; maybe an "aluga-se" plate. */
function shutter(c: CanvasRenderingContext2D, b: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ppm: number, r: () => number, aluga?: boolean) {
  const boxH = 0.34 * ppm;
  c.fillStyle = '#4a4c4f'; c.fillRect(x - 0.08 * ppm, y - boxH, w + 0.16 * ppm, boxH);
  b.fillStyle = '#a8a8a8'; b.fillRect(x - 0.08 * ppm, y - boxH, w + 0.16 * ppm, boxH);
  const g = c.createLinearGradient(0, y, 0, y + h);
  const tone = 0.85 + r() * 0.3;
  g.addColorStop(0, shade('#8c9094', tone)); g.addColorStop(1, shade('#6a6e72', tone));
  c.fillStyle = g; c.fillRect(x, y, w, h);
  const rib = 0.1 * ppm;
  for (let yy = y; yy < y + h; yy += rib) {
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, yy + rib * 0.78, w, rib * 0.22);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x, yy, w, rib * 0.18);
    b.fillStyle = '#5a5a5a'; b.fillRect(x, yy + rib * 0.7, w, rib * 0.3);
    b.fillStyle = '#b0b0b0'; b.fillRect(x, yy, w, rib * 0.5);
  }
  // rust and dirt from the foot
  for (let i = 0; i < 10; i++) {
    const rx = x + r() * w, ry = y + h * (0.55 + r() * 0.45), rr = ppm * (0.1 + r() * 0.35);
    const rg = c.createRadialGradient(rx, ry, 0, rx, ry, rr);
    rg.addColorStop(0, 'rgba(120,62,28,0.35)'); rg.addColorStop(1, 'rgba(120,62,28,0)');
    c.fillStyle = rg; c.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);
  }
  c.fillStyle = '#2a2b2d'; c.fillRect(x + w / 2 - 0.08 * ppm, y + h - 0.12 * ppm, 0.16 * ppm, 0.07 * ppm); // the lock
  // pixo all over it
  let yy = y + h * 0.42;
  while (yy < y + h - 0.2 * ppm) {
    let xx = x + r() * 0.3 * ppm;
    while (xx < x + w - 0.6 * ppm) {
      const col = r() < 0.7 ? INK : r() < 0.5 ? '#f2f2ee' : '#1f3f99';
      xx += tag(c, xx, yy, ppm * (0.32 + r() * 0.3), WORDS[Math.floor(r() * WORDS.length)], col, r) + ppm * (0.2 + r() * 0.5);
    }
    yy += ppm * (0.6 + r() * 0.25);
  }
  if (aluga) {
    const pw = Math.min(w * 0.6, 1.4 * ppm), ph = pw * 0.5, px = x + (w - pw) / 2, py = y + h * 0.12;
    c.save();
    c.translate(px + pw / 2, py + ph / 2); c.rotate(-0.025);
    c.fillStyle = '#f1efe8'; c.fillRect(-pw / 2, -ph / 2, pw, ph);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1.5; c.strokeRect(-pw / 2, -ph / 2, pw, ph);
    c.fillStyle = '#c0201c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${Math.round(ph * 0.42)}px Impact, 'Arial Black', sans-serif`;
    c.fillText('ALUGA-SE', 0, -ph * 0.1, pw * 0.9);
    c.fillStyle = INK; c.font = `700 ${Math.round(ph * 0.15)}px Arial, sans-serif`;
    c.fillText('TRATAR NO LOCAL', 0, ph * 0.3, pw * 0.85);
    c.restore();
    b.fillStyle = '#9a9a9a'; b.fillRect(px, py, pw, ph);
  }
}

const POSTER_BG = ['#f4e04d', '#f1efe8', '#e94e8a', '#4ec2e9', '#f28c28', '#f1efe8'];
const POSTER_TXT: [string, string][] = [['FORRÓ', 'SÁBADO'], ['PAGODE', 'NA LAJE'], ['BAILE', 'DO 031'], ['SHOW', 'HOJE'], ['SAMBA', 'DE RODA'], ['FUNK', 'BH']];
/** A cluster of lambe-lambe posters, overlapping, some torn. */
function posters(c: CanvasRenderingContext2D, b: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ppm: number, r: () => number) {
  const pw = 0.46 * ppm, ph = 0.64 * ppm;
  const cols = Math.max(1, Math.floor(w / (pw * 0.92))), rows = Math.max(1, Math.floor(h / (ph * 0.95)));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (r() < 0.12) continue;
    const px = x + i * pw * 0.95 + (r() - 0.5) * 6, py = y + j * ph * 0.97 + (r() - 0.5) * 6;
    const bg = POSTER_BG[Math.floor(r() * POSTER_BG.length)], [t1, t2] = POSTER_TXT[Math.floor(r() * POSTER_TXT.length)];
    c.save(); c.translate(px + pw / 2, py + ph / 2); c.rotate((r() - 0.5) * 0.04);
    c.fillStyle = bg; c.fillRect(-pw / 2, -ph / 2, pw, ph);
    c.fillStyle = bg === '#f1efe8' || bg === '#f4e04d' ? INK : '#f1efe8';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${Math.round(pw * 0.28)}px Impact, 'Arial Black', sans-serif`;
    c.fillText(t1, 0, -ph * 0.2, pw * 0.88);
    c.fillStyle = bg === '#e94e8a' ? '#f4e04d' : '#c0201c';
    c.font = `900 ${Math.round(pw * 0.2)}px Impact, 'Arial Black', sans-serif`;
    c.fillText(t2, 0, ph * 0.08, pw * 0.88);
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.font = `700 ${Math.round(pw * 0.07)}px Arial, sans-serif`;
    c.fillText('ENTRADA FRANCA · 22H', 0, ph * 0.34, pw * 0.85);
    // torn: the lower part ripped off, the wall under it
    if (r() < 0.45) {
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.moveTo(-pw / 2, ph * (0.05 + r() * 0.3));
      for (let k = 1; k <= 8; k++) c.lineTo(-pw / 2 + (pw * k) / 8, ph * (0.0 + r() * 0.4));
      c.lineTo(pw / 2, ph / 2 + 2); c.lineTo(-pw / 2, ph / 2 + 2); c.closePath(); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
    b.fillStyle = '#909090'; b.fillRect(px, py, pw, ph);
  }
  // sun-faded, then dirt from below
  c.fillStyle = 'rgba(205,200,188,0.22)'; c.fillRect(x, y, w, h);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(60,55,45,0.12)'); g.addColorStop(1, 'rgba(60,55,45,0.38)');
  c.fillStyle = g; c.fillRect(x, y, w, h);
}

// ---- windows: frame, glass, curtain, iron grille. Map (by day) and emissive map (the curtain lit at night)
export function windowTextures(variant: number) {
  const W = 176, H = 224;
  const c = canvas(W, H), e = canvas(W, H);
  const x = c.getContext('2d')!, ex = e.getContext('2d')!;
  const r = rng(91 + variant * 17);
  const frameCol = ['#e9e6df', '#3e5a3a', '#5a3b26', '#8a8f94'][variant % 4];
  const curtain = ['#d8c7a0', '#9db3c9', '#d9a0a0', '#c9c2b4'][variant % 4];
  // the surround (concrete), the frame
  x.fillStyle = '#c9c3b6'; x.fillRect(0, 0, W, H);
  x.fillStyle = frameCol; x.fillRect(9, 9, W - 18, H - 18);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  const gx = 16, gy = 16, gw = W - 32, gh = H - 32;
  // glass with a curtain behind (by day the curtain shows faintly through the reflection)
  const g = x.createLinearGradient(0, gy, 0, gy + gh);
  g.addColorStop(0, '#3a4652'); g.addColorStop(1, '#1d242b');
  x.fillStyle = g; x.fillRect(gx, gy, gw, gh);
  x.globalAlpha = 0.3; x.fillStyle = curtain;
  for (let i = 0; i < gw; i += 4) { x.globalAlpha = 0.18 + 0.14 * Math.sin(i * 0.22 + variant); x.fillRect(gx + i, gy, 4, gh); }
  x.globalAlpha = 1;
  const rf = x.createLinearGradient(gx, gy, gx + gw, gy + gh); // a sky reflection across it
  rf.addColorStop(0, 'rgba(255,255,255,0.0)'); rf.addColorStop(0.45, 'rgba(255,255,255,0.14)'); rf.addColorStop(0.55, 'rgba(255,255,255,0.03)'); rf.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = rf; x.fillRect(gx, gy, gw, gh);
  // lit: the curtain glowing warm (one variant: the blue of a TV)
  const tv = variant === 3;
  for (let i = 0; i < gw; i += 2) {
    const k = 0.62 + 0.38 * Math.sin(i * 0.2 + variant * 1.7);
    const top = tv ? [120, 160, 255] : [255, 206, 140], bot = tv ? [70, 100, 200] : [230, 150, 80];
    const gg = ex.createLinearGradient(0, gy, 0, gy + gh);
    gg.addColorStop(0, `rgb(${top.map((v) => Math.round(v * k)).join(',')})`); gg.addColorStop(1, `rgb(${bot.map((v) => Math.round(v * k * 0.8)).join(',')})`);
    ex.fillStyle = gg; ex.fillRect(gx + i, gy, 2, gh);
  }
  // the frame's divisions: two sliding panes, or a basculante's rows
  const bars = (ctx: CanvasRenderingContext2D, col: string) => {
    ctx.fillStyle = col;
    if (variant % 2) { for (let k = 1; k < 4; k++) ctx.fillRect(gx, gy + (gh * k) / 4 - 2, gw, 4); }
    else ctx.fillRect(gx + gw / 2 - 3, gy, 6, gh);
  };
  bars(x, frameCol); bars(ex, '#000');
  // the iron grille: bars, two rails, a shadow under each
  const grille = (ctx: CanvasRenderingContext2D, col: string, sh: boolean) => {
    for (let i = gx + 8; i < gx + gw; i += 15) { if (sh) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(i + 3, gy - 6, 3, gh + 12); } ctx.fillStyle = col; ctx.fillRect(i, gy - 6, 3, gh + 12); }
    for (const t of [0.33, 0.66]) { ctx.fillStyle = col; ctx.fillRect(gx - 6, gy + gh * t - 2, gw + 12, 4); }
    if (variant === 2) { ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = gx; i < gx + gw; i += 30) { ctx.moveTo(i, gy + gh * 0.33); ctx.lineTo(i + 15, gy + gh * 0.66); ctx.lineTo(i + 30, gy + gh * 0.33); } ctx.stroke(); }
  };
  grille(x, '#1c1d1f', true); grille(ex, '#000', false);
  // the sill (light concrete) and grime
  x.fillStyle = '#d4cec1'; x.fillRect(0, H - 9, W, 9);
  grainOver(x, W, H, 1, 0.12, 'overlay');
  void r;
  const map = new THREE.CanvasTexture(c), emissiveMap = new THREE.CanvasTexture(e);
  map.colorSpace = emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}
