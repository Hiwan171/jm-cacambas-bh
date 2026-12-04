// The Serviços scale model (scene/truck.ts, hero mode, s > 0): a street laid on the page, a two-floor house being
// renovated (scaffolding, an orange rubble chute down into the caçamba's spot, sand, bricks, the water tank on the
// roof) and, at the street's end, a licensed rubble recycling yard (sorted piles, a crusher, the fence, its sign).
// Lots stand on the page like a model's base plates and rise out of it as the truck comes. The world moves past
// the truck (it stays near x = 0, where its rig is computed): offset() is the city's x.
import * as THREE from 'three';
import { paintWall, windowTextures, type WallSpec } from './walls';

const INK = '#141517';
const rng = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/** Rubble: chunks of concrete, brick and mortar (for the piles and the fill). */
export function rubbleCanvas(tone: 'mix' | 'concrete' | 'ceramic' | 'wood' = 'mix', seed = 3) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d')!, r = rng(seed);
  const base = { mix: '#8d8a84', concrete: '#9a9893', ceramic: '#a2573a', wood: '#7a5a3a' }[tone];
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  const cols = {
    mix: ['#a9a59d', '#7a7670', '#b4643f', '#c9c3b6', '#5e5b56', '#8f4b2f'],
    concrete: ['#b3afa7', '#86837d', '#c9c4ba', '#6f6c67'],
    ceramic: ['#b8653f', '#8c4529', '#c98058', '#6e3a24'],
    wood: ['#9a7348', '#6b4a2c', '#b48a5a', '#4f3720'],
  }[tone];
  for (let i = 0; i < 420; i++) {
    const cx = r() * 256, cy = r() * 256, s = 3 + r() * 14;
    x.fillStyle = cols[Math.floor(r() * cols.length)];
    x.beginPath();
    const n = 4 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + r(); const rr = s * (0.6 + r() * 0.5); (k ? x.lineTo : x.moveTo).call(x, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * (tone === 'wood' ? 0.35 : 1)); }
    x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.25)'; x.lineWidth = 1; x.stroke();
  }
  return c;
}

export async function createCity(scene: THREE.Scene, renderer: THREE.WebGLRenderer, o: { landedX: number; cX: number; cY: number; cZ: number; mobile: boolean }, breathe: () => Promise<void>) {
  const city = new THREE.Group();
  // built off the scene: scene/truck.ts compiles it and uploads its textures before adding it (no stall on show)
  void scene;
  renderer.localClippingEnabled = true; // the street's edges and the lots coming up out of the page are cuts
  const tex = (c: HTMLCanvasElement, srgb = true, rep = 1) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...p });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true;
    parent.add(b);
    return b;
  };
  const CURB = -o.cZ / 2 - 0.45; // the sidewalk's edge (the caçamba stands in the street, at the curb)
  const SIDE = 0.16;

  // ---- clipping: the street is laid ahead of the truck (world x ≥ edge); the lots come up out of the page
  const roadL = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), roadR = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0); // x ≥ L, x ≤ R
  const groundClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.004);

  // ---- the street: asphalt, a dashed centre line, worn
  const roadC = document.createElement('canvas'); roadC.width = 1024; roadC.height = 128;
  {
    const x = roadC.getContext('2d')!; x.fillStyle = '#4b4d51'; x.fillRect(0, 0, 1024, 128);
    const r = rng(9);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.05})`; x.fillRect(r() * 1024, r() * 128, 2 + r() * 6, 1 + r() * 3); }
    x.fillStyle = 'rgba(240,236,226,0.8)'; for (let i = 0; i < 1024; i += 128) x.fillRect(i + 20, 74, 70, 5);
  }
  const ROAD_X0 = -26, ROAD_X1 = 80, ROAD_Z0 = CURB, ROAD_Z1 = 7;
  const roadTex = tex(roadC); roadTex.repeat.set((ROAD_X1 - ROAD_X0) / 14, 1);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_X1 - ROAD_X0, ROAD_Z1 - ROAD_Z0), std({ map: roadTex, roughness: 0.95, clippingPlanes: [roadL, roadR] }));
  road.rotation.x = -Math.PI / 2;
  road.position.set((ROAD_X0 + ROAD_X1) / 2, 0.003, (ROAD_Z0 + ROAD_Z1) / 2);
  road.receiveShadow = true;
  city.add(road);

  const slabMat = std({ color: 0xd3cfc6, roughness: 0.92, clippingPlanes: [groundClip] });
  const curbMat = std({ color: 0xa9a59c, roughness: 0.9, clippingPlanes: [groundClip] });
  const clip = (m: THREE.Material) => { m.clippingPlanes = [groundClip]; return m; };

  // ================= the house being renovated (lot centred at x = 0) =================
  const house = new THREE.Group();
  city.add(house);
  box(17, SIDE, 9, slabMat, 0, SIDE / 2, CURB - 4.5, house); // the lot and its sidewalk
  box(17, SIDE + 0.02, 0.16, curbMat, 0, (SIDE + 0.02) / 2, CURB - 0.08, house); // the curb
  const HX0 = -5.2, HX1 = 3.6, HZ = CURB - 2.4, HD = 5.4, HH = 6.4;
  const winT = [0, 1, 2, 3].map(windowTextures);
  const spec: WallSpec = {
    w: HX1 - HX0, h: HH, base: '#d8c49a', seed: 131, ppm: o.mobile ? 56 : 80,
    windows: [{ x: 1.5, y: 1.55, w: 1.2, h: 1.25 }, { x: 1.5, y: 4.6, w: 1.2, h: 1.3 }, { x: 4.3, y: 4.6, w: 1.2, h: 1.3 }, { x: 7.1, y: 4.6, w: 1.2, h: 1.3 }],
    shutters: [{ x0: 5.6, x1: 8.4, h: 2.55 }], // the garage
    ledges: [3.25], damp: true,
  };
  const { color, bump } = paintWall(spec);
  await breathe();
  const fMap = tex(color, true), fBump = tex(bump, false);
  fMap.wrapS = fMap.wrapT = fBump.wrapS = fBump.wrapT = THREE.ClampToEdgeWrapping;
  const front = std({ map: fMap, bumpMap: fBump, bumpScale: 2, roughness: 0.92 });
  const sideM = std({ color: new THREE.Color('#d8c49a').multiplyScalar(0.82) });
  const roofM = std({ color: 0x9c988f });
  const hb = new THREE.Mesh(new THREE.BoxGeometry(HX1 - HX0, HH, HD), [sideM, sideM, roofM, sideM, front, sideM].map((m) => clip(m)));
  hb.position.set((HX0 + HX1) / 2, SIDE + HH / 2, HZ - HD / 2);
  hb.castShadow = hb.receiveShadow = true;
  house.add(hb);
  // windows and the front door
  const sill = clip(std({ color: 0xbdb6a9 }));
  for (const w of spec.windows) {
    const v = Math.floor(Math.abs(Math.sin(w.x * 7 + w.y)) * 4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), clip(std({ map: winT[v].map, roughness: 0.4, metalness: 0.15 })));
    m.position.set(HX0 + w.x, SIDE + w.y, HZ + 0.012);
    house.add(m);
    box(w.w + 0.18, 0.07, 0.16, sill, HX0 + w.x, SIDE + w.y - w.h / 2 - 0.035, HZ + 0.08, house);
  }
  const doorC = document.createElement('canvas'); doorC.width = 128; doorC.height = 256;
  { const x = doorC.getContext('2d')!; x.fillStyle = '#6b3f22'; x.fillRect(0, 0, 128, 256); x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3; for (let i = 0; i < 6; i++) x.strokeRect(14, 14 + i * 38, 100, 30); x.fillStyle = '#d8c27a'; x.fillRect(100, 130, 10, 6); }
  box(1.0, 2.15, 0.06, clip(std({ map: tex(doorC) })), HX0 + 3.25, SIDE + 1.075, HZ + 0.03, house);
  // the scaffolding over the upper floor: tubes and planks
  const steel = clip(std({ color: 0x8b8f94, metalness: 0.6, roughness: 0.45 }));
  const plank = clip(std({ color: 0x9c7a4e, roughness: 0.95 }));
  const SX0 = HX0 + 0.3, SX1 = HX0 + 5.4, SZ0 = HZ + 0.25, SZ1 = HZ + 1.05;
  const tube = (x: number, z: number, y0: number, y1: number) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, y1 - y0, 6), steel); t.position.set(x, (y0 + y1) / 2, z); t.castShadow = true; house.add(t); };
  for (let x = SX0; x <= SX1 + 0.01; x += (SX1 - SX0) / 3) { tube(x, SZ0, SIDE, SIDE + 6.3); tube(x, SZ1, SIDE, SIDE + 6.3); }
  for (const y of [3.1, 5.6]) {
    box(SX1 - SX0 + 0.2, 0.06, SZ1 - SZ0 + 0.1, plank, (SX0 + SX1) / 2, SIDE + y, (SZ0 + SZ1) / 2, house);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(SX1 - SX0, 0.04, 0.04), steel); rail.position.set((SX0 + SX1) / 2, SIDE + y + 0.9, SZ1); house.add(rail);
  }
  // the rubble chute: orange segments from the top platform down over the caçamba's spot (x = 0, z = 0)
  const chuteM = clip(std({ color: 0xe8731c, roughness: 0.6 }));
  const cTop = new THREE.Vector3(0.1, SIDE + 5.9, (SZ0 + SZ1) / 2), cBot = new THREE.Vector3(0.05, o.cY + 0.55, -o.cZ * 0.12);
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const a = cTop.clone().lerp(cBot, i / segs), b = cTop.clone().lerp(cBot, (i + 0.92) / segs);
    const len = a.distanceTo(b);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.21, len, 14, 1, true), chuteM);
    s.position.copy(a).add(b).multiplyScalar(0.5);
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    s.castShadow = true;
    house.add(s);
  }
  const chuteEnd = cBot.clone();
  // sand, a stack of bricks, the water tank on the roof, a small tree on the sidewalk
  const sand = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.75, 18), clip(std({ color: 0xcdb27a })));
  sand.position.set(5.2, SIDE + 0.375, CURB - 1.3); sand.castShadow = sand.receiveShadow = true; house.add(sand);
  const brickM = clip(std({ color: 0xb05a36 }));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) box(0.36, 0.17, 0.18, brickM, 6.6 + (j % 2) * 0.38, SIDE + 0.085 + i * 0.18, CURB - 2.4 + Math.floor(j / 2) * 0.2, house);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.62, 1.05, 22), clip(std({ color: 0x2a62b8, roughness: 0.5 })));
  tank.position.set(HX0 + 2.2, SIDE + HH + 0.52, HZ - 3.2); tank.castShadow = true; house.add(tank);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.8, 8), clip(std({ color: 0x5b4030 })));
  trunk.position.set(-7, SIDE + 0.9, CURB - 0.7); trunk.castShadow = true; house.add(trunk);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 1), clip(std({ color: 0x4f7a3a, flatShading: true })));
  crown.position.set(-7, SIDE + 2.4, CURB - 0.7); crown.castShadow = true; house.add(crown);
  await breathe();

  // ================= the licensed recycling yard (at the street's end, x = YARD) =================
  const YARD = -36;
  const yard = new THREE.Group();
  city.add(yard);
  const dirtC = rubbleCanvas('concrete', 17);
  { const x = dirtC.getContext('2d')!; x.fillStyle = 'rgba(150,135,110,0.75)'; x.fillRect(0, 0, 256, 256); }
  const dirtT = tex(dirtC, true); dirtT.repeat.set(5, 5);
  const groundM = std({ map: dirtT, roughness: 1, transparent: true }); // it fades as the yard goes back into the page
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(22, 20), groundM);
  ground.rotation.x = -Math.PI / 2; ground.position.set(YARD, 0.006, -3); ground.receiveShadow = true; city.add(ground);
  // sorted piles, each with its plate
  const piles: THREE.Mesh[] = [];
  const pile = (x: number, z: number, r: number, h: number, tone: 'concrete' | 'ceramic' | 'wood', label: string) => {
    const t = tex(rubbleCanvas(tone, Math.round(x * 13)), true); t.repeat.set(3, 2);
    const p = new THREE.Mesh(new THREE.ConeGeometry(r, h, 28, 4), clip(std({ map: t, roughness: 1, flatShading: true })));
    // lumpy
    const pos = p.geometry.attributes.position as THREE.BufferAttribute, rr = rng(Math.round(x * 31 + 7));
    for (let i = 0; i < pos.count; i++) { if (pos.getY(i) < h / 2 - 0.01) { const k = 0.85 + rr() * 0.3; pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); pos.setY(i, pos.getY(i) + (rr() - 0.5) * 0.15); } }
    p.geometry.computeVertexNormals();
    p.position.set(YARD + x, h / 2, z); p.castShadow = p.receiveShadow = true;
    yard.add(p); piles.push(p);
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const g = c.getContext('2d')!; g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 256, 96); g.fillStyle = INK; g.font = '800 44px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 128, 50, 236);
    box(1.3, 0.48, 0.04, clip(std({ map: tex(c) })), YARD + x, 1.05, z + r + 0.3, yard);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), steel); post.position.set(YARD + x, 0.42, z + r + 0.28); yard.add(post);
  };
  pile(-6.5, -8, 2.4, 1.9, 'concrete', 'CONCRETO');
  pile(-1, -8.4, 2.1, 1.6, 'ceramic', 'CERÂMICA');
  pile(4.5, -8, 1.7, 1.25, 'wood', 'MADEIRA');
  // the crusher: a yellow machine with its hopper, a belt up to the concrete pile
  const yellow = clip(std({ color: 0xe0b21c, roughness: 0.55, metalness: 0.2 }));
  const dark = clip(std({ color: 0x2b2d31, roughness: 0.7 }));
  box(2.6, 1.5, 1.9, yellow, YARD - 7.5, 0.75, -3.2, yard);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.6, 1.1, 4, 1, true), yellow);
  hopper.rotation.y = Math.PI / 4; hopper.position.set(YARD - 7.5, 2.05, -3.2); hopper.castShadow = true; yard.add(hopper);
  const belt = box(0.7, 0.12, 4.2, dark, YARD - 7.2, 1.2, -5.6, yard); belt.rotation.x = 0.42;
  for (const x of [-8.6, -6.4]) box(0.18, 0.5, 0.18, dark, YARD + x - 0, 0.25, -2.2, yard);
  // the fence at the back: posts and a wire mesh
  const meshC = document.createElement('canvas'); meshC.width = meshC.height = 64;
  { const x = meshC.getContext('2d')!; x.strokeStyle = 'rgba(70,72,76,0.95)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 64); x.moveTo(64, 0); x.lineTo(0, 64); x.stroke(); }
  const meshT = tex(meshC, true); meshT.repeat.set(44, 4);
  const fence = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.2), clip(std({ map: meshT, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 })));
  fence.position.set(YARD, 1.1, -12.5); yard.add(fence);
  for (let x = -11; x <= 11; x += 2.75) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), steel); p.position.set(YARD + x, 1.15, -12.5); p.castShadow = true; yard.add(p); }
  // its sign at the gate
  const signC = document.createElement('canvas'); signC.width = 1024; signC.height = 440;
  {
    const x = signC.getContext('2d')!;
    x.fillStyle = '#1d6b3a'; x.fillRect(0, 0, 1024, 440);
    x.fillStyle = '#f4f2ea'; x.fillRect(16, 16, 992, 408); x.fillStyle = '#1d6b3a'; x.fillRect(28, 28, 968, 384);
    x.fillStyle = '#f4f2ea'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.font = '800 92px Impact, Arial Black, sans-serif'; x.fillText('USINA DE RECICLAGEM', 230, 150, 760);
    x.font = '700 64px Impact, Arial Black, sans-serif'; x.fillText('DE ENTULHO', 230, 232, 760);
    x.fillStyle = '#f5c518'; x.fillRect(230, 270, 700, 92); x.fillStyle = INK; x.font = '800 56px Impact, Arial Black, sans-serif'; x.fillText('ÁREA LICENCIADA', 254, 336, 660);
    // the three arrows of recycling
    x.strokeStyle = '#f4f2ea'; x.lineWidth = 20; x.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const a0 = (k / 3) * Math.PI * 2 - Math.PI / 2, a1 = a0 + Math.PI * 0.5;
      x.beginPath(); x.arc(118, 220, 72, a0, a1); x.stroke();
      const ex = 118 + Math.cos(a1) * 72, ey = 220 + Math.sin(a1) * 72;
      x.beginPath(); x.moveTo(ex + Math.cos(a1 - 0.9) * 26, ey + Math.sin(a1 - 0.9) * 26); x.lineTo(ex, ey); x.lineTo(ex + Math.cos(a1 + 2.2) * 26, ey + Math.sin(a1 + 2.2) * 26); x.stroke();
    }
  }
  const SIGN_X = YARD + 9.5, SIGN_Z = CURB - 0.8;
  box(4.2, 1.8, 0.08, clip(std({ map: tex(signC), roughness: 0.6 })), SIGN_X, 3.1, SIGN_Z, yard);
  for (const dx of [-1.7, 1.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.1, 8), steel); p.position.set(SIGN_X + dx, 1.55, SIGN_Z - 0.06); p.castShadow = true; yard.add(p); }
  // the pile the caçamba is tipped onto (grows as it empties), behind the caçamba's spot
  const dumpT = tex(rubbleCanvas('mix', 23), true); dumpT.repeat.set(3, 2);
  const dump = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.1, 24, 3), clip(std({ map: dumpT, roughness: 1, flatShading: true })));
  dump.castShadow = dump.receiveShadow = true;
  yard.add(dump);
  await breathe();

  // offsets (the city's x): at the start the house is ahead, then the house at the caçamba's spot, then the yard
  const O = { start: o.landedX - 34, house: o.landedX, yard: o.landedX - YARD };
  const DUMP_X = o.cX / 2 + 1.5; // the pile, past the caçamba's far end (it tips that way), relative to its spot

  const outQuart = (t: number) => 1 - Math.pow(1 - t, 4);
  /** offset: the city's x; roadL/roadR: the street's edges (world x); house/yard rise 0..1; dump pile 0..1 */
  function set(s: { offset: number; roadL: number; roadR: number; house: number; yard: number; pile: number; sink?: number }) {
    const sk = s.sink ?? 0; // going back into the page: an even descent of its own (not the rise's easing run backwards)
    city.position.x = s.offset;
    roadL.constant = -s.roadL;
    roadR.constant = s.roadR;
    road.visible = s.roadR - s.roadL > 0.01;
    const hk = outQuart(s.house), yk = outQuart(s.yard);
    house.position.y = -(1 - hk) * 8.5 - sk * 9; house.visible = s.house > 0.001 && sk < 0.999;
    yard.position.y = -(1 - yk) * 5 - sk * 4.6; yard.visible = s.yard > 0.001 && sk < 0.999;
    groundM.opacity = Math.min(1, s.yard * 1.6) * (1 - Math.min(1, sk * 1.5)); ground.visible = s.yard > 0.001 && sk < 0.67;
    // the pile where the caçamba is emptied: at the caçamba's spot (world landedX) + DUMP_X, in city space
    dump.position.set(o.landedX + DUMP_X - O.yard, 0.55 * Math.max(0.15, s.pile), 0);
    dump.scale.set(0.35 + 0.65 * s.pile, Math.max(0.15, s.pile), 0.35 + 0.65 * s.pile);
    dump.visible = s.pile > 0.01 && s.yard > 0.99;
  }
  set({ offset: O.start, roadL: 0, roadR: 0, house: 0, yard: 0, pile: 0 });

  return { group: city, set, O, chuteEnd, houseX: 0, YARD };
}

export type City = Awaited<ReturnType<typeof createCity>>;
