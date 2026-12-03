// The caçamba's paint job, copied from the real JM fleet: big yellow stencil phone number on the
// long side and on the ends, a white "JM", the CNPJ and the year, an orange reflector.
// Drawn once on canvases and projected onto the mesh as decals, so it follows ribs and slopes.
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';

const YELLOW = '#f2c21a';
const WHITE = '#e6e5df';
const ORANGE = '#e0661c';
const PX = 600; // canvas pixels per meter

type Ctx = CanvasRenderingContext2D;

/** Draw `text` with its cap top at y (meters) and a given cap height, squeezed to maxW if needed. */
function stencil(ctx: Ctx, text: string, o: { x: number; y: number; cap: number; maxW?: number; align?: 'left' | 'center'; color: string; weight?: number }) {
  const cap = o.cap * PX;
  ctx.font = `${o.weight ?? 850} 100px Stencil, 'Stencil Fallback', sans-serif`;
  const m = ctx.measureText('H');
  const size = (100 * cap) / (m.actualBoundingBoxAscent || 72);
  ctx.font = `${o.weight ?? 850} ${size}px Stencil, 'Stencil Fallback', sans-serif`;
  const wText = ctx.measureText(text).width;
  const maxW = (o.maxW ?? 99) * PX;
  const sx = Math.min(1, maxW / wText);
  ctx.save();
  ctx.translate(o.x * PX, o.y * PX + cap);
  ctx.scale(sx, 1);
  ctx.textAlign = o.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = o.color;
  ctx.shadowColor = o.color; // overspray
  ctx.shadowBlur = 2.5;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Wear: chips and scuffs knocked out of the paint (seeded, so every load looks the same). */
function wear(ctx: Ctx, w: number, h: number, seed: number) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1400; i++) {
    ctx.globalAlpha = 0.25 + rnd() * 0.75;
    const r = rnd() < 0.92 ? 0.6 + rnd() * 2.2 : 3 + rnd() * 7;
    ctx.beginPath();
    ctx.ellipse(rnd() * w, rnd() * h, r * (0.6 + rnd()), r, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // horizontal drags where the chains and other caçambas rub
  for (let i = 0; i < 26; i++) {
    ctx.globalAlpha = 0.12 + rnd() * 0.3;
    ctx.fillRect(rnd() * w, rnd() * h, 40 + rnd() * 260, 1 + rnd() * 2.5);
  }
  ctx.restore();
}

function canvasFor(wm: number, hm: number) {
  const c = document.createElement('canvas');
  c.width = Math.round(wm * PX);
  c.height = Math.round(hm * PX);
  return c;
}

function texture(c: HTMLCanvasElement, renderer: THREE.WebGLRenderer) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

/** Long side, as seen from outside (left = toward the truck's cab when it sits on the bed). */
function drawSide(L: number, H: number) {
  const c = canvasFor(L, H);
  const ctx = c.getContext('2d')!;
  stencil(ctx, 'JM', { x: 0.36, y: 0.2, cap: 0.2, color: WHITE });
  stencil(ctx, '47.667.567/0001-80', { x: 0.38, y: 0.5, cap: 0.065, color: WHITE, weight: 700 });
  stencil(ctx, '2022', { x: 1.62, y: 0.5, cap: 0.065, color: WHITE, weight: 700 });
  ctx.fillStyle = ORANGE;
  ctx.fillRect((L - 0.5) * PX, 0.2 * PX, 0.13 * PX, 0.13 * PX);
  stencil(ctx, '3295-6000', { x: L / 2, y: 0.72, cap: 0.36, maxW: 2.4, align: 'center', color: YELLOW });
  wear(ctx, c.width, c.height, 7);
  return c;
}

/** End wall: the number again, high on the slope, plus "JM". */
function drawEnd(W: number, H: number, seed: number) {
  const c = canvasFor(W, H);
  const ctx = c.getContext('2d')!;
  stencil(ctx, '3295-6000', { x: W / 2, y: 0.2, cap: 0.24, maxW: W * 0.8, align: 'center', color: YELLOW });
  stencil(ctx, 'JM', { x: W / 2, y: 0.6, cap: 0.15, align: 'center', color: WHITE });
  ctx.fillStyle = ORANGE;
  ctx.fillRect(0.18 * PX, 0.62 * PX, 0.11 * PX, 0.11 * PX);
  ctx.fillRect((W - 0.29) * PX, 0.62 * PX, 0.11 * PX, 0.11 * PX);
  wear(ctx, c.width, c.height, seed);
  return c;
}

/** Keep only the triangles that face the projector (no paint on inner walls or side ribs). */
function facing(g: THREE.BufferGeometry, dir: THREE.Vector3, min = 0.35) {
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv');
  const keep: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    if (n.dot(dir) > min) keep.push(i, i + 1, i + 2);
  }
  const out = new THREE.BufferGeometry();
  const pick = (attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number) => {
    const arr = new Float32Array(keep.length * size);
    keep.forEach((k, j) => { for (let s = 0; s < size; s++) arr[j * size + s] = attr.getComponent(k, s); });
    return new THREE.BufferAttribute(arr, size);
  };
  out.setAttribute('position', pick(pos, 3));
  out.setAttribute('normal', pick(nor, 3));
  out.setAttribute('uv', pick(uv, 2));
  g.dispose();
  return out;
}

// ---------- the far side, painted live (Diferencial) ----------
// The plain far side (−Z) gets fresh paint while the visitor watches: one item at a time, a stencil plate
// (a 3D sheet with the letters cut out) settles on the steel, the spray passes left to right and the paint
// appears through the cut-outs, then the plate is lifted off. Fresh paint: no wear.
const PXF = 380; // canvas pixels per meter for the live side (it is re-uploaded while painting)

export type FarItem = { text: string; cx: number; cy: number; cap: number; maxW: number }; // meters, x from the left as seen from outside, y from the top

export async function paintFarSide(root: THREE.Object3D, size: THREE.Vector3, renderer: THREE.WebGLRenderer, texts: { phone: string; titles: string[] }) {
  try { await document.fonts.load('850 100px Stencil'); } catch { /* fallback face is fine */ }
  root.updateMatrixWorld(true);
  let mesh: THREE.Mesh | null = null;
  root.traverse((o) => { if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh; });
  const group = new THREE.Group();
  const L = size.x, H = size.y, W = size.z;

  // layout on the side (measured on the model: bars at ~27% and ~55% of the height, posts at ~20% and ~82% of
  // the length): the titles in the panel between the two bars, the number big in the lower panel
  const n = texts.titles.length;
  const items: FarItem[] = [
    { text: texts.phone, cx: L * 0.51, cy: H * 0.785, cap: H * 0.24, maxW: L * 0.6 },
    ...texts.titles.map((t, i) => ({ text: t.toUpperCase(), cx: L * (0.27 + (0.48 * i) / Math.max(1, n - 1)), cy: H * 0.44, cap: H * 0.08, maxW: L * 0.21 })),
  ];

  const cw = Math.round(L * PXF), ch = Math.round(H * PXF);
  const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
  const drawText = (ctx: Ctx, it: FarItem, color: string) => {
    const cap = it.cap * PXF;
    ctx.font = `850 100px Stencil, 'Stencil Fallback', sans-serif`;
    const asc = ctx.measureText('H').actualBoundingBoxAscent || 72;
    const size = (100 * cap) / asc;
    ctx.font = `850 ${size}px Stencil, 'Stencil Fallback', sans-serif`;
    const w = ctx.measureText(it.text).width;
    const sx = Math.min(1, (it.maxW * PXF) / w);
    ctx.save();
    ctx.translate(it.cx * PXF, (it.cy * PXF) + cap / 2);
    ctx.scale(sx, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    ctx.fillText(it.text, 0, 0);
    ctx.restore();
    return { x0: it.cx * PXF - (w * sx) / 2, x1: it.cx * PXF + (w * sx) / 2, y: it.cy * PXF, cap };
  };

  // each item pre-rendered on its own layer; the side texture composites them by paint progress
  const layers = items.map((it) => {
    const c = mk();
    const ctx = c.getContext('2d')!;
    ctx.shadowColor = YELLOW; ctx.shadowBlur = 3; // a little overspray
    const box = drawText(ctx, it, YELLOW);
    return { c, box };
  });
  const side = mk();
  const sctx = side.getContext('2d')!;
  const tmp = mk();
  const tctx = tmp.getContext('2d')!;
  const sideTex = texture(side, renderer);

  if (mesh) {
    const g = facing(new DecalGeometry(mesh, new THREE.Vector3(0, 0, -W * 0.38), new THREE.Euler(0, Math.PI, 0), new THREE.Vector3(L, H, W * 0.5)), new THREE.Vector3(0, 0, -1));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
      map: sideTex, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0.05,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
    m.receiveShadow = true;
    m.renderOrder = 1;
    group.add(m);
  }

  // the stencil plates: a grey sheet, the letters cut out, a little grain
  const plates = items.map((it, i) => {
    const pad = it.cap * 0.45;
    const pw = (layers[i].box.x1 - layers[i].box.x0) / PXF + pad * 2, ph = it.cap * 1.25 + pad * 2;
    const c = document.createElement('canvas');
    c.width = Math.round(pw * PXF); c.height = Math.round(ph * PXF);
    const ctx = c.getContext('2d')!;
    const grd = ctx.createLinearGradient(0, 0, c.width, c.height);
    grd.addColorStop(0, '#c9c6bd'); grd.addColorStop(0.6, '#b3b0a7'); grd.addColorStop(1, '#bfbcb3');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    for (let x = 0; x < c.width; x += 4) ctx.fillRect(x, 0, 1.5, c.height);
    ctx.globalCompositeOperation = 'destination-out';
    // the same letters, in the plate's own frame (its centre = the item's centre)
    drawText(ctx, { ...it, cx: pw / 2, cy: ph / 2 - (it.cap * 0.5) + it.cap * 0.5 }, '#000');
    const mat = new THREE.MeshStandardMaterial({ map: texture(c, renderer), transparent: true, roughness: 0.7, metalness: 0.15, side: THREE.DoubleSide, depthWrite: false });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat);
    plate.rotation.y = Math.PI; // faces −Z, like the side
    plate.renderOrder = 3;
    plate.castShadow = true;
    plate.visible = false;
    const home = new THREE.Vector3(L / 2 - it.cx, H / 2 - it.cy, -W / 2 - 0.03);
    plate.position.copy(home);
    group.add(plate);
    return { plate, mat, home };
  });

  const prog = items.map(() => 0);
  let dirty = true;
  function redraw() {
    if (!dirty) return;
    dirty = false;
    sctx.clearRect(0, 0, cw, ch);
    items.forEach((_, i) => {
      const s = prog[i];
      if (s <= 0) return;
      const { c, box } = layers[i];
      if (s >= 1) { sctx.drawImage(c, 0, 0); return; }
      // the spray front: paint up to the edge, feathered
      const edge = box.x0 + (box.x1 - box.x0 + box.cap * 0.6) * s - box.cap * 0.3;
      const f = box.cap * 0.35;
      tctx.globalCompositeOperation = 'source-over';
      tctx.clearRect(0, 0, cw, ch);
      tctx.drawImage(c, 0, 0);
      tctx.globalCompositeOperation = 'destination-in';
      const gm = tctx.createLinearGradient(edge - f, 0, edge + f, 0);
      gm.addColorStop(0, 'rgba(0,0,0,1)'); gm.addColorStop(1, 'rgba(0,0,0,0)');
      tctx.fillStyle = gm;
      tctx.fillRect(0, 0, cw, ch);
      sctx.drawImage(tmp, 0, 0);
    });
    sideTex.needsUpdate = true;
  }

  /** t per item in [0, 1]: plate in (0–.25), spray (.25–.75), plate off (.75–1). */
  function set(ts: number[]) {
    ts.forEach((t, i) => {
      const tin = 1 - Math.pow(1 - clamp(t / 0.25), 3);
      const s = clamp((t - 0.25) / 0.5);
      const off = Math.pow(clamp((t - 0.75) / 0.25), 2);
      if (Math.abs(s - prog[i]) > 0.0005) { prog[i] = s; dirty = true; }
      const p = plates[i];
      p.plate.visible = t > 0 && t < 1;
      // in: slides in from the side (screen right = world −X) a little off the steel; off: lifted towards the viewer
      p.plate.position.set(p.home.x - (1 - tin) * L * 0.9, p.home.y + off * 0.12, p.home.z - (1 - tin) * 0.25 - off * 0.45);
      p.plate.rotation.set(off * 0.35, Math.PI, (1 - tin) * 0.08 - off * 0.12);
      p.mat.opacity = tin * (1 - off);
    });
    redraw();
  }

  return { group, items, set };
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Paint the caçamba. `root` must sit at the world origin with no rotation when this runs;
 * the decals are returned as a group to add to that same root.
 */
export async function paintCacamba(root: THREE.Object3D, size: THREE.Vector3, renderer: THREE.WebGLRenderer) {
  try { await document.fonts.load('850 100px Stencil'); } catch { /* fallback face is fine */ }
  root.updateMatrixWorld(true);
  let mesh: THREE.Mesh | null = null;
  root.traverse((o) => { if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh; });
  const group = new THREE.Group();
  if (!mesh) return group;
  const target = mesh as THREE.Mesh;

  const L = size.x, H = size.y, W = size.z;
  const mat = (c: HTMLCanvasElement) => new THREE.MeshStandardMaterial({
    map: texture(c, renderer), transparent: true, depthWrite: false, roughness: 0.82, metalness: 0.05,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const add = (c: HTMLCanvasElement, at: THREE.Vector3, rotY: number, box: THREE.Vector3, dir: THREE.Vector3) => {
    const g = facing(new DecalGeometry(target, at, new THREE.Euler(0, rotY, 0), box), dir);
    const m = new THREE.Mesh(g, mat(c));
    m.receiveShadow = true;
    m.renderOrder = 1;
    group.add(m);
  };

  // near long side (+Z, the one the camera reads), then both ends
  add(drawSide(L, H), new THREE.Vector3(0, 0, W * 0.38), 0, new THREE.Vector3(L, H, W * 0.5), new THREE.Vector3(0, 0, 1));
  const end = drawEnd(W, H, 11);
  add(end, new THREE.Vector3(L * 0.4, 0, 0), Math.PI / 2, new THREE.Vector3(W, H, L * 0.36), new THREE.Vector3(1, 0, 0));
  add(drawEnd(W, H, 23), new THREE.Vector3(-L * 0.4, 0, 0), -Math.PI / 2, new THREE.Vector3(W, H, L * 0.36), new THREE.Vector3(-1, 0, 0));
  return group;
}
