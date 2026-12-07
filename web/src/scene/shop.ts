// The shop of the Zona Hipercentral scene (scene/truck.ts, mode 'night'): a downtown BH shop front with its steel
// roll-up door, the door's box, a hanging sign, a street lamp (Meshy parts, web/public/models), and in code: the
// 24 h wall clock, the street, the sidewalk with its striped curb, and the paint on the sign band.
// World: meters, Y up, the street along X, the shop's front facing +Z at z = ZF.
import * as THREE from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadModel } from './models';
import { modelUrl } from './bytes';
import { decalOn, weather } from './paint';
import { hipercentroOpen } from '../data/rules';
import { BUILD } from './night';
import { paintWall, windowTextures, type WallSpec, type Win } from './walls';

export const ZF = -4.6; // the shop's front plane
const CURB = -1.6; // the curb line (the street is z > CURB)
const FACADE_W = 7.2;
const SIDE = 0.16; // the sidewalk's height (the shop and the lamp stand on it)

const YELLOW = '#f5c518';
const INK = '#141517';

function prep(src: THREE.Object3D) {
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
  });
  const box = new THREE.Box3().setFromObject(src);
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  src.position.set(-c.x, -box.min.y, -c.z); // centred on x/z, standing on y = 0
  const g = new THREE.Group();
  g.add(src);
  return { g, size };
}

// the 24 h dial (the same design as the DOM clock: midnight on top, the open hours of the day in yellow)
function drawDial(ctx: CanvasRenderingContext2D, S: number, day: number, nowH: number | null, lit: number | null) {
  const C = S / 2;
  ctx.clearRect(0, 0, S, S);
  const g = ctx.createRadialGradient(C * 0.9, C * 0.8, 10, C, C, C);
  g.addColorStop(0, '#f7f6f1'); g.addColorStop(1, '#dedcd3');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(C, C, C, 0, Math.PI * 2); ctx.fill();
  const R1 = C * 0.86, R0 = C * 0.72, GAP = 0.018;
  for (let h = 0; h < 24; h++) {
    const a0 = (h / 24) * Math.PI * 2 - Math.PI / 2 + GAP, a1 = ((h + 1) / 24) * Math.PI * 2 - Math.PI / 2 - GAP;
    const open = hipercentroOpen(day, h);
    const on = open && (lit === null || (h - 7 + 24) % 24 < lit);
    ctx.fillStyle = on ? (nowH === h ? '#e2b20c' : YELLOW) : nowH === h ? 'rgba(20,21,23,0.22)' : 'rgba(20,21,23,0.07)';
    ctx.beginPath(); ctx.arc(C, C, R1, a0, a1); ctx.arc(C, C, R0, a1, a0, true); ctx.closePath(); ctx.fill();
  }
  for (let h = 0; h < 24; h++) {
    const a = (h / 24) * Math.PI * 2 - Math.PI / 2, major = h % 3 === 0;
    ctx.strokeStyle = major ? INK : 'rgba(20,21,23,0.35)';
    ctx.lineWidth = major ? S * 0.008 : S * 0.004;
    ctx.beginPath();
    ctx.moveTo(C + Math.cos(a) * (R1 + C * 0.04), C + Math.sin(a) * (R1 + C * 0.04));
    ctx.lineTo(C + Math.cos(a) * (R1 + C * (major ? 0.09 : 0.07)), C + Math.sin(a) * (R1 + C * (major ? 0.09 : 0.07)));
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.font = `700 ${Math.round(S * 0.05)}px 'Archivo', 'Arial', sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let h = 0; h < 24; h += 3) {
    const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(String(h).padStart(2, '0'), C + Math.cos(a) * (R0 - C * 0.11), C + Math.sin(a) * (R0 - C * 0.11));
  }
  ctx.fillStyle = 'rgba(20,21,23,0.45)';
  ctx.font = `650 ${Math.round(S * 0.032)}px 'Archivo', 'Arial', sans-serif`;
  ctx.fillText('JM · BH · 24 H', C, C + C * 0.4);
}

// a face of the hanging sign (the caçamba trapezoid, as in the DOM sign)
function drawSignFace(ctx: CanvasRenderingContext2D, W: number, H: number, t: { k: string; title: string[]; note: string; bg: string }) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W * 0.93, H); ctx.lineTo(W * 0.07, H); ctx.closePath();
  ctx.fillStyle = t.bg; ctx.fill();
  ctx.clip();
  ctx.fillStyle = 'rgba(20,21,23,0.7)';
  ctx.font = `700 ${Math.round(H * 0.06)}px 'Archivo', 'Arial', sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText(t.k.toUpperCase(), W * 0.1, H * 0.12);
  ctx.fillStyle = INK;
  ctx.font = `850 ${Math.round(H * 0.185)}px Stencil, 'Stencil Fallback', sans-serif`;
  // lines apart enough that the Ç of CAÇAMBA hangs clear of the line under it
  t.title.forEach((l, i) => ctx.fillText(l.toUpperCase(), W * 0.1, H * (0.23 + i * 0.215)));
  ctx.font = `500 ${Math.round(H * 0.058)}px 'Archivo', 'Arial', sans-serif`;
  const words = t.note.split(' '), lines: string[] = [];
  for (const w of words) { const c = lines[lines.length - 1]; if (c && ctx.measureText(`${c} ${w}`).width < W * 0.74) lines[lines.length - 1] = `${c} ${w}`; else lines.push(w); }
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, W * 0.1, H * (0.66 + i * 0.075)));
  ctx.restore();
  weather(ctx, W, H, 53);
}

export async function createShop(scene: THREE.Scene, renderer: THREE.WebGLRenderer, loader: GLTFLoader, base: string, breathe: () => Promise<void> = async () => {}) {
  renderer.localClippingEnabled = true;
  const names = ['fachada', 'porta', 'caixa-porta', 'placa', 'poste'] as const;
  void loader;
  const loaded = await Promise.all(names.map((n) => loadModel(modelUrl(base, n))));
  const [fachada, porta, caixa, placa, poste] = loaded.map((l) => prep(l.scene));
  await breathe();
  try { await document.fonts.load('850 100px Stencil'); } catch { /* fallback */ }
  const shop = new THREE.Group();
  scene.add(shop);
  // what rises out of the ground on the way in (BUILD): the shop (with the floor above it), each neighbour, the lamp
  const facG = new THREE.Group(), leftG = new THREE.Group(), rightG = new THREE.Group(), lampG = new THREE.Group();
  shop.add(facG, leftG, rightG, lampG);

  // ---- the facade, its front at ZF
  const kF = FACADE_W / fachada.size.x;
  fachada.g.scale.setScalar(kF);
  const depthF = fachada.size.z * kF, heightF = fachada.size.y * kF;
  fachada.g.position.set(0, SIDE, ZF - depthF / 2);
  facG.add(fachada.g);
  shop.updateMatrixWorld(true);

  // ---- the opening, found by casting rays at the front: "deep" hits went through it
  const ray = new THREE.Raycaster();
  const hitZ = (x: number, y: number) => {
    ray.set(new THREE.Vector3(x, y, ZF + 6), new THREE.Vector3(0, 0, -1));
    const h = ray.intersectObject(fachada.g, true)[0];
    return h ? h.point.z : -99;
  };
  const deep = (x: number, y: number) => hitZ(x, y) < ZF - depthF * 0.25;
  const yMid = SIDE + heightF * 0.35;
  // each edge: coarse steps out from the middle, then halving onto it (a few dozen rays, not hundreds)
  const edge = (inside: number, step: number, limit: number, test: (v: number) => boolean) => {
    let a = inside, b = inside;
    while (Math.abs(b - inside) < limit && test(b + step)) b += step;
    a = b; b = b + step; // a: deep, b: not
    for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (test(m)) a = m; else b = m; }
    return a;
  };
  let xl = edge(0, -0.15, FACADE_W / 2, (x) => deep(x, yMid));
  let xr = edge(0, 0.15, FACADE_W / 2, (x) => deep(x, yMid));
  if (xr - xl < 1) { xl = -FACADE_W * 0.28; xr = FACADE_W * 0.28; } // fallback
  const cx = (xl + xr) / 2;
  const yt = edge(yMid, 0.15, heightF, (y) => deep(cx, y));
  const yb = edge(yMid, -0.15, heightF, (y) => y > SIDE && deep(cx, y));
  const open = { cx, w: xr - xl, top: yt, bottom: Math.max(SIDE, yb) };
  const openH = open.top - open.bottom;

  // ---- the door, rolled down out of the box; clipped at the box so it is never seen above it
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), open.top + 0.02);
  porta.g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    mat.clippingPlanes = [clip];
    m.material = mat;
  });
  const kDx = (open.w * 1.02) / porta.size.x, kDy = openH / porta.size.y;
  porta.g.scale.set(kDx, kDy, kDx * 0.6);
  const doorZ = ZF + 0.02;
  facG.add(porta.g);

  // ---- the box above the opening
  const kB = (open.w + 0.5) / caixa.size.x;
  caixa.g.scale.set(kB, kB * 0.85, kB * 0.85);
  const boxH = caixa.size.y * kB * 0.85, boxD = caixa.size.z * kB * 0.85;
  caixa.g.position.set(cx, open.top, ZF + boxD / 2 - 0.08);
  facG.add(caixa.g);

  // ---- the shop open: a warm glow inside, behind the door (emissive, not a light: lights cost on every surface)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(open.w * 0.98, openH * 0.98), glowMat);
  glow.position.set(cx, open.bottom + openH / 2, ZF - 0.35);
  facG.add(glow);

  // ---- the street lamp, right of the shop, its arm over the sidewalk
  const kP = 6.4 / poste.size.y;
  poste.g.scale.setScalar(kP);
  const posteX = xr + 2.6;
  poste.g.position.set(posteX, SIDE, CURB - 0.5);
  lampG.add(poste.g);
  const head = new THREE.Vector3(posteX - poste.size.x * kP * 0.42, SIDE + 6.4 * 0.96, CURB - 0.5);
  // the street lamp lights the sidewalk and the shop front (one light for both)
  const lamp = new THREE.SpotLight(0xffd7a0, 0, 24, 1.1, 0.7, 1.3);
  lamp.position.copy(head);
  lamp.target.position.set(cx + 0.2, 1.2, ZF + 0.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.radius = 4;
  lamp.shadow.bias = -0.0005;
  shop.add(lamp, lamp.target);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1d0, toneMapped: false }));
  bulb.position.copy(head).add(new THREE.Vector3(0, -0.08, 0));
  lampG.add(bulb);

  await breathe();
  // ---- the block around it: two neighbours (three floors, steel shutters closed at street level, a concrete
  // canopy over them) and the floor above the shop, in painted render (scene/walls.ts); windows with grilles
  const halfF = FACADE_W / 2;
  const ppm = Math.min(innerWidth, innerHeight) < 600 ? 56 : 84; // texture px per meter
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const winTex = [0, 1, 2, 3].map(windowTextures);
  const windows: { m: THREE.MeshStandardMaterial; k: number; i: number }[] = [];
  const dimmed: { m: THREE.MeshStandardMaterial; c: THREE.Color }[] = []; // the painted walls go dark with the night
  const sillMat = new THREE.MeshStandardMaterial({ color: 0xbdb6a9, roughness: 0.9 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x8d887f, roughness: 0.95 });
  dimmed.push({ m: sillMat, c: sillMat.color.clone() }, { m: canopyMat, c: canopyMat.color.clone() });
  let wSeed = 5;
  const wr = () => ((wSeed = (wSeed * 16807) % 2147483647) / 2147483647);
  // a painted canvas to the GPU without stalling the page: an ImageBitmap (the canvas snapshotted asynchronously),
  // uploaded on its own, the main thread handed back before the next
  const upload = async (c: HTMLCanvasElement, srgb: boolean) => {
    let t: THREE.Texture;
    try {
      const bmp = await createImageBitmap(c, { imageOrientation: 'flipY' });
      t = new THREE.Texture(bmp);
      t.flipY = false; // already flipped in the bitmap
    } catch {
      t = new THREE.CanvasTexture(c);
    }
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    t.needsUpdate = true;
    renderer.initTexture(t);
    await breathe();
    return t;
  };
  type WallDef = { parent: THREE.Group; x0: number; y0: number; z: number; spec: WallSpec; canopy?: number };
  const wall = async (d: WallDef) => {
    const { spec } = d;
    const { color, bump } = paintWall(spec);
    await breathe();
    const map = await upload(color, true), bumpMap = await upload(bump, false);
    const front = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 2.2, roughness: 0.93 });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.base).multiplyScalar(0.7), roughness: 0.95 });
    dimmed.push({ m: front, c: front.color.clone() }, { m: side, c: side.color.clone() });
    const depth = 1;
    const box = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h, depth), [side, side, side, side, front, side]);
    box.position.set(d.x0 + spec.w / 2, d.y0 + spec.h / 2, d.z - depth / 2);
    box.receiveShadow = true; box.castShadow = true;
    d.parent.add(box);
    // the windows: a plane each (their own lit curtain at night), a sill under each casting its shadow
    for (const w of spec.windows) {
      const v = Math.floor(wr() * 4);
      const m = new THREE.MeshStandardMaterial({ map: winTex[v].map, emissiveMap: winTex[v].emissiveMap, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.4, metalness: 0.15 });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), m);
      win.position.set(d.x0 + w.x, d.y0 + w.y, d.z + 0.012);
      win.receiveShadow = true;
      const sill = new THREE.Mesh(new THREE.BoxGeometry(w.w + 0.18, 0.07, 0.16), sillMat);
      sill.position.set(d.x0 + w.x, d.y0 + w.y - w.h / 2 - 0.035, d.z + 0.08);
      sill.castShadow = true; sill.receiveShadow = true;
      d.parent.add(win, sill);
      if (wr() < 0.5) windows.push({ m, k: 0.35 + wr() * 0.5, i: 1.3 + wr() * 0.9 }); // these light up, one by one
    }
    if (d.canopy) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(spec.w, 0.14, 0.85), canopyMat);
      c.position.set(d.x0 + spec.w / 2, d.y0 + d.canopy, d.z + 0.425);
      c.castShadow = true; c.receiveShadow = true;
      d.parent.add(c);
    }
    await breathe();
  };
  const grid = (xs: number[], ys: number[], skip: (i: number, j: number) => 'win' | 'blank' | 'none') => {
    const win: Win[] = [], blanks: Win[] = [];
    ys.forEach((y, j) => xs.forEach((x, i) => { const k = skip(i, j), o = { x, y, w: 1.1, h: 1.4 }; if (k === 'win') win.push(o); else if (k === 'blank') blanks.push(o); }));
    return { windows: win, blanks };
  };
  const pick = (seed: number) => (i: number, j: number) => { const v = ((i * 7 + j * 13 + seed) * 2654435761) % 100; return v < 12 ? 'blank' : 'win'; };
  const hL = 11 - SIDE, hR = 9.5 - SIDE;
  await wall({
    parent: leftG, x0: -halfF - 16, y0: SIDE, z: ZF - 0.25, canopy: 3.3,
    spec: {
      w: 16 + 0.02, h: hL, base: '#93a596', seed: 21, ppm,
      ...grid([14.4, 11.7, 9.0, 6.3, 3.6, 0.9], [4.75, 7.85], pick(3)),
      shutters: [{ x0: 9.4, x1: 12.7, h: 2.95 }, { x0: 5.4, x1: 8.7, h: 2.95 }, { x0: 1.4, x1: 4.7, h: 2.95 }],
      posters: [{ x0: 13.2, x1: 15.85 }],
      ledges: [3.5, 6.45, 9.5],
      tagRows: [{ y: 5.75, h: 0.75 }, { y: 10.2, h: 0.8 }],
    },
  });
  await wall({
    parent: rightG, x0: halfF - 0.02, y0: SIDE, z: ZF - 0.35, canopy: 3.3,
    spec: {
      w: 16, h: hR, base: '#c4a266', seed: 47, ppm,
      ...grid([1.9, 4.6, 7.3, 10.0, 12.7], [4.75, 7.85], pick(11)),
      shutters: [{ x0: 3.4, x1: 6.8, h: 2.95, aluga: true }, { x0: 7.6, x1: 11, h: 2.95 }, { x0: 11.8, x1: 15.2, h: 2.95 }],
      posters: [{ x0: 1.15, x1: 3.05 }],
      ledges: [3.5, 6.45],
      tagRows: [{ y: 5.75, h: 0.7 }, { y: 8.9, h: 0.6 }],
    },
  });
  const yA = SIDE + heightF - 0.05, hA = 11 - yA;
  await wall({
    parent: facG, x0: -halfF, y0: yA, z: ZF - 0.5,
    spec: {
      w: FACADE_W, h: hA, base: '#b98a76', seed: 83, ppm,
      ...grid([1.3, 3.6, 5.9], [1.75, 4.55].filter((y) => y + 0.8 < hA), pick(29)),
      ledges: [3.1].filter((y) => y < hA - 0.3),
      tagRows: [{ y: 2.6, h: 0.55 }],
      damp: false,
    },
  });

  // ---- the street, the sidewalk and the striped curb
  const mk = (w: number, d: number, color: number, rough = 0.95) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
    return m;
  };
  const street = mk(220, 80, 0x2b2d31);
  street.position.set(0, 0.002, CURB + 40);
  const walk = mk(220, CURB - ZF, 0x5b5c5f);
  walk.position.set(0, SIDE, (CURB + ZF) / 2);
  const stripes = document.createElement('canvas'); stripes.width = 1024; stripes.height = 32;
  { const c = stripes.getContext('2d')!; c.fillStyle = YELLOW; c.fillRect(0, 0, 1024, 32); c.fillStyle = INK; for (let x = -32; x < 1100; x += 64) { c.beginPath(); c.moveTo(x, 32); c.lineTo(x + 32, 0); c.lineTo(x + 64, 0); c.lineTo(x + 32, 32); c.fill(); } weather(c, 1024, 32, 9); }
  const curbTex = new THREE.CanvasTexture(stripes);
  curbTex.colorSpace = THREE.SRGBColorSpace; curbTex.wrapS = THREE.RepeatWrapping; curbTex.repeat.set(60, 1);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(220, 0.16, 0.14), new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.8 }));
  curb.position.set(0, SIDE / 2, CURB); curb.receiveShadow = true; curb.castShadow = true;
  shop.add(street, walk, curb);
  const grounds = [street.material, walk.material] as THREE.MeshStandardMaterial[];
  const groundDay = [new THREE.Color(0x8d8c88), new THREE.Color(0xb7b6b1)], groundNight = [new THREE.Color(0x1f2125), new THREE.Color(0x4b4c50)];

  await breathe();
  // ---- the sign band: ZONA HIPERCENTRAL, painted on it
  let fMesh: THREE.Mesh | null = null;
  fachada.g.traverse((o) => { if (!fMesh && (o as THREE.Mesh).isMesh) fMesh = o as THREE.Mesh; });
  const bandBottom = open.top + boxH + 0.08, bandTop = SIDE + heightF - 0.12;
  const bandH = Math.max(0.4, bandTop - bandBottom), bandW = Math.min(FACADE_W * 0.86, open.w * 1.5);
  if (fMesh) {
    const c = document.createElement('canvas');
    c.width = 2048; c.height = Math.round((2048 * bandH) / bandW);
    const x = c.getContext('2d')!;
    x.fillStyle = '#1b1c1f'; x.textAlign = 'center'; x.textBaseline = 'middle'; // dark paint on the light band
    let fs = c.height * 0.62;
    x.font = `850 ${fs}px Stencil, 'Stencil Fallback', sans-serif`;
    while (x.measureText('ZONA HIPERCENTRAL').width > c.width * 0.9) { fs *= 0.95; x.font = `850 ${fs}px Stencil, 'Stencil Fallback', sans-serif`; }
    x.shadowColor = '#1b1c1f'; x.shadowBlur = 4;
    x.fillText('ZONA HIPERCENTRAL', c.width / 2, c.height * 0.55);
    weather(x, c.width, c.height, 77);
    facG.add(decalOn(fMesh, new THREE.Vector3(cx, (bandBottom + bandTop) / 2, ZF), new THREE.Euler(0, 0, 0), new THREE.Vector3(bandW, bandH, 1.2), new THREE.Vector3(0, 0, 1), c, renderer));
  }

  // ---- the 24 h wall clock (code), on the wall left of the door
  const R = 0.5;
  const clock = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.4, metalness: 0.85 });
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(R, 0.055, 16, 64), metal);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.07, 64), metal);
  back.rotation.x = Math.PI / 2; back.position.z = -0.04;
  const dialC = document.createElement('canvas'); dialC.width = dialC.height = 768;
  const dialX = dialC.getContext('2d')!;
  const dialTex = new THREE.CanvasTexture(dialC); dialTex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.97, 64), new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.7 }));
  face.position.z = 0.0;
  const handMat = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.5 });
  const hourHand = new THREE.Group(), minHand = new THREE.Group();
  { const m = new THREE.Mesh(new THREE.BoxGeometry(0.045, R * 0.62, 0.015), handMat); m.position.y = R * 0.27; hourHand.add(m); }
  { const m = new THREE.Mesh(new THREE.BoxGeometry(0.018, R * 0.84, 0.01), new THREE.MeshStandardMaterial({ color: 0x1f47b8, roughness: 0.5 })); m.position.y = R * 0.36; minHand.add(m); }
  hourHand.position.z = 0.02; minHand.position.z = 0.03;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 24), handMat); cap.rotation.x = Math.PI / 2; cap.position.z = 0.035;
  const glass = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.9 }));
  glass.position.z = 0.06;
  clock.add(back, bezel, face, hourHand, minHand, cap, glass);
  clock.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
  clock.position.set(xl - 0.95, Math.min(open.top - 0.2, 2.5), ZF + 0.08);
  shop.add(clock);
  const dialState = { day: -1, nowH: -2 as number | null, lit: -1 as number | null };
  function setDial(day: number, nowH: number | null, lit: number | null = null) {
    if (dialState.day === day && dialState.nowH === nowH && dialState.lit === lit) return;
    Object.assign(dialState, { day, nowH, lit });
    drawDial(dialX, dialC.width, day, nowH, lit);
    dialTex.needsUpdate = true;
  }

  // ---- the hanging sign, in front of the door's top right, two painted faces
  const kS = 0.95 / placa.size.x;
  placa.g.scale.setScalar(kS);
  const signH = placa.size.y * kS;
  const sign = new THREE.Group();
  placa.g.position.y = -signH; // hangs from its hook at the group's origin
  sign.add(placa.g);
  const plateH = signH * 0.6, plateW = 0.95 * 0.92;
  const faceC = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = 640; c.height = Math.round(640 * plateH / plateW); return c; });
  const faceT = faceC.map((c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });
  faceC.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(plateW, plateH), new THREE.MeshStandardMaterial({ map: faceT[i], transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(0, -signH + plateH / 2 + signH * 0.02, i ? -0.035 : 0.035);
    if (i) m.rotation.y = Math.PI;
    sign.add(m);
  });
  sign.position.set(cx + open.w * 0.24, open.top + 0.02, ZF + 0.38);
  shop.add(sign);
  function setSign(front: Parameters<typeof drawSignFace>[3], backFace: Parameters<typeof drawSignFace>[3]) {
    drawSignFace(faceC[0].getContext('2d')!, faceC[0].width, faceC[0].height, front);
    drawSignFace(faceC[1].getContext('2d')!, faceC[1].width, faceC[1].height, backFace);
    faceT[0].needsUpdate = faceT[1].needsUpdate = true;
  }

  // the notice on the door (DOM, mapped) and the padlock on the sill (DOM): their places in the world
  const noticeW = Math.min(1.75, open.w * 0.44), noticeH = noticeW * 1.28;
  const noticeC = new THREE.Vector3(xl + open.w * 0.3, open.bottom + openH * 0.53, doorZ + 0.06);
  const lockP = new THREE.Vector3(cx + open.w * 0.18, open.bottom + 0.16, doorZ + 0.08);
  // the rule's poster (DOM, mapped; desktop): pasted on the left neighbour's wall beside the shop, over the old
  // lambe-lambes there (their edges still show around it), under the canopy
  const wallW = 2.8, wallH = 2.8;
  const wallC = new THREE.Vector3(-halfF - 0.24 - wallW / 2, SIDE + 0.38 + wallH / 2, ZF - 0.25 + 0.01);

  // ---- the way in: clipping planes (set once, so no shader changes later)
  // the ground: what rises is cut at the sidewalk's top (it comes up out of it); the street and the sidewalk
  // are cut at a moving edge (laid right to left, the way the truck drives)
  const groundClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(SIDE - 0.004));
  const roadClip = new THREE.Plane(new THREE.Vector3(1, 0, 0), 200), walkClip = new THREE.Plane(new THREE.Vector3(1, 0, 0), 200);
  const addClip = (o: THREE.Object3D, plane: THREE.Plane, copy: boolean) => o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    const one = (mat: THREE.Material) => {
      const c = copy ? mat.clone() : mat; // the models' materials are shared with their cached parse: copies
      if (!(c.clippingPlanes ?? []).includes(plane)) c.clippingPlanes = [...(c.clippingPlanes ?? []), plane];
      return c;
    };
    m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
  });
  for (const g of [fachada.g, caixa.g, poste.g]) addClip(g, groundClip, true);
  for (const g of [porta.g, glow, leftG, rightG, bulb]) addClip(g, groundClip, false);
  facG.children.forEach((c) => { if (c !== fachada.g && c !== caixa.g && c !== porta.g) addClip(c, groundClip, false); }); // the floor above, its windows, the paint
  addClip(street, roadClip, false);
  addClip(walk, walkClip, false);
  addClip(curb, walkClip, false);

  const rg = (v: number, r: [number, number]) => Math.min(1, Math.max(0, (v - r[0]) / (r[1] - r[0])));
  const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const outQuart = (t: number) => 1 - Math.pow(1 - t, 4);
  const outBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const rise = (g: THREE.Group, top: number, r: [number, number]) => {
    const k = outQuart(rg(buildNow, r));
    g.position.y = -(1 - k) * (top + 0.2);
    g.visible = k > 0.001;
  };
  let buildNow = 1;
  function build(b: number) {
    buildNow = b;
    roadClip.constant = -(34 - 160 * inOut(rg(b, BUILD.road))); // keeps x >= the edge
    walkClip.constant = -(34 - 160 * inOut(rg(b, BUILD.walk)));
    street.visible = b > 0.001;
    rise(leftG, 11, BUILD.left);
    rise(rightG, 9.5, BUILD.right);
    rise(facG, 11, BUILD.shop);
    rise(lampG, SIDE + 6.4, BUILD.lamp);
    clip.constant = open.top + 0.02 + facG.position.y; // the door's own cut rides with the shop
    const kc = rg(b, BUILD.clock);
    clock.visible = kc > 0.001;
    clock.scale.setScalar(Math.max(0.001, outBack(kc)));
    clock.rotation.z = (1 - outQuart(kc)) * -1.6;
  }

  let swingV = 0, swingA = 0;
  /** door 0 open (up) → 1 down; inside 0..1; night 0 day → 1 night; flip 0 front → 1 back; t seconds */
  function set(s: { door: number; inside: number; night: number; flip: number; hour: number; minute: number; t: number; jolt: number; build?: number }) {
    build(s.build ?? 1);
    porta.g.position.set(cx, open.bottom + (1 - s.door) * (openH + 0.05), doorZ);
    porta.g.visible = s.door > 0.002;
    glowMat.opacity = s.inside * 0.55;
    glow.visible = s.inside > 0.01;
    lamp.intensity = s.night * 190;
    dimmed.forEach((d) => d.m.color.copy(d.c).multiplyScalar(1 - 0.5 * s.night));
    windows.forEach((w) => { w.m.emissiveIntensity = w.i * Math.min(1, Math.max(0, (s.night - w.k) / 0.08)); }); // one by one, as the night falls
    (bulb.material as THREE.MeshBasicMaterial).color.setScalar(0.25 + 0.75 * s.night);
    grounds.forEach((m, i) => m.color.copy(groundDay[i]).lerp(groundNight[i], s.night));
    hourHand.rotation.z = -(s.hour / 24) * Math.PI * 2;
    minHand.rotation.z = -(s.minute / 60) * Math.PI * 2;
    // the sign: turns on its hook, and swings a little after a jolt (the door hitting the ground)
    swingV += (-swingA * 0.06 - swingV * 0.08) + s.jolt * 0.02;
    swingA += swingV;
    // on the way in it swings down onto its hook from flat, settling
    const ks = rg(buildNow, BUILD.sign);
    sign.visible = ks > 0.001;
    const drop = -1.45 * Math.exp(-3 * ks) * Math.cos(7.5 * ks) * (1 - ks);
    sign.rotation.set(swingA * 0.6 + drop, Math.PI * s.flip, swingA * 0.4);
  }

  return {
    group: shop, open, heightF, clock: clock.position.clone(), sign: sign.position.clone(),
    notice: { c: noticeC, w: noticeW, h: noticeH }, wall: { c: wallC, w: wallW, h: wallH }, lock: lockP, lampX: posteX,
    set, setDial, setSign,
    /** The facade's bounds (for framing). */
    bounds: { left: -FACADE_W / 2, right: FACADE_W / 2, top: SIDE + heightF },
  };
}

export type Shop = Awaited<ReturnType<typeof createShop>>;
