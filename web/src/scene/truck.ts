// The JM poliguindaste, assembled from six Meshy parts, and the delivery it performs.
// World units are meters. The truck faces -X (cab on the left, like the real JM photos).
// One input drives everything: state.p (0 → 1, scroll) plus idle terms (time, pointer).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { paintCacamba, paintFarSide } from './paint';
import { createLoad } from './load';
import { createPhotos } from './photos';
import { createShop, ZF, type Shop } from './shop';
import { loadModel, sharedLoader } from './models';
import { modelUrl } from './bytes';
import { createCity, rubbleCanvas, type City } from './city';
import { SVC } from './svc';

// ---------- rig (tuned against the models) ----------
export const RIG = {
  truckLength: 9.0, // body length (m)
  wheelDiameter: 1.04,
  // hub positions as fractions of the body's bounding box (measured from the side render)
  axles: [0.164, 0.671, 0.809],
  hubV: 0.1,
  trueWidth: 0.744, // body width without the mirrors, as a fraction of the bbox width
  bedTopV: 0.435, // bed surface as a fraction of body height
  armLength: 3.7, // pivot → hook
  armPivotU: 0.955, // along the body
  armPivotY: 1.55,
  legHeight: 1.35,
  legU: 0.93,
  cacambaLength: 3.4,
  chain: 0.55,
  thetaTransport: -0.5, // rad: arms leaning forward over the caçamba
  thetaDrop: -3.0, // rad: arms swung back past the rear
  leave: -34, // how far the truck drives off (m, along -X)
};

export type SceneState = {
  p: number; // scroll progress through the delivery 0..1
  q: number; // carga mode: scroll progress through the loading 0..1
  sort: number; // carga: the sorting, the camera squares up on the loaded caçamba 0..1 (set by the page)
  leave: number; // carga: the truck drives off (set by the page, as the next section is built over the frame) 0..1
  jolt: number; // carga: the caçamba knocked by a rejected item (signed, decays; set by the page)
  enter: number; // intro drive-in 0..1
  d: number; // Diferencial: the far side being painted 0..1 (after p = 1)
  f: number; // finale: the gallery's photos fall in, the caçamba is delivered at your door 0..1
  h: number; // night (Zona Hipercentral): dusk, the truck waits for 20 hr, the door comes down, delivery 0..1
  b: number; // night: the way in, the scene being built (BUILD) 0..1
  s: number; // hero: Serviços, after the Diferencial (SVC) 0..1
  hour: number; minute: number; flip: number; // night: the clock and the hanging sign (set by the page)
  t: number; // seconds (idle)
  mx: number; // pointer -0.5..0.5 (lagged)
  my: number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

import { FIN } from './fin'; // the finale's windows (mode 'final')
const P_DELIVERED = 0.76; // the truck has left (PHASE.drive ends)

import { NIGHT, BUILD } from './night';
export { NIGHT };

// Phases of the delivery (scroll progress)
export const PHASE = {
  legsDown: [0.04, 0.14],
  swing: [0.14, 0.5],
  legsUp: [0.52, 0.58],
  drive: [0.58, 0.76],
  push: [0.86, 1.0],
} as const;

function normalize(obj: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  return { box, size, center };
}

/** Wrap a loaded model so its bbox center sits at the wrapper origin, scaled by `s`. */
function centered(src: THREE.Object3D, s: number) {
  const { center } = normalize(src);
  src.position.sub(center);
  const g = new THREE.Group();
  g.add(src);
  g.scale.setScalar(s);
  return g;
}

// hand the main thread back between the heavy steps of building a scene (parse, paint, decals)
const breathe = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 250 }) : setTimeout(r, 16)));

export async function createTruckScene(canvas: HTMLCanvasElement, opts: { mobile: boolean; base: string; mode?: 'hero' | 'carga' | 'final' | 'night'; far?: { phone: string; titles: string[] } }) {
  const carga = opts.mode === 'carga';
  const fin = opts.mode === 'final';
  const night = opts.mode === 'night';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, night ? 1.25 : opts.mobile || carga || fin ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  const camera = new THREE.PerspectiveCamera(opts.mobile ? 34 : 24, 1, 0.5, 200);

  // light: high sun from front-left, soft shadows on the page
  const sun = new THREE.DirectionalLight(0xfff6ea, 2.6);
  sun.position.set(-8, 16, 10);
  sun.castShadow = true;
  const shadowRes = opts.mobile || night ? 1024 : carga || fin ? 1536 : 2048;
  sun.shadow.mapSize.set(shadowRes, shadowRes);
  sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 50;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 6;
  const sunTarget = new THREE.Object3D();
  scene.add(sun, sunTarget);
  sun.target = sunTarget;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8780, 0.6);
  scene.add(hemi);

  // ground: only receives the shadow; the page color shows through
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.ShadowMaterial({ color: 0x141517, opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- load parts ----------
  // parsed once for the whole page (scene/models.ts), each scene its own clone
  const loader = sharedLoader();
  const names = ['body', 'arms', 'leg', 'wheel', 'dual', 'cacamba'] as const;
  const loaded = await Promise.all(names.map((n) => loadModel(modelUrl(opts.base, n))));
  await breathe();
  const parts = Object.fromEntries(names.map((n, i) => [n, loaded[i].scene])) as Record<(typeof names)[number], THREE.Group>;
  for (const g of Object.values(parts)) {
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat.map) mat.map.anisotropy = 4;
      }
    });
  }

  // body
  const bodyN = normalize(parts.body);
  const sBody = RIG.truckLength / bodyN.size.x;
  const body = centered(parts.body, sBody);
  const bodySize = bodyN.size.clone().multiplyScalar(sBody);
  const bodyMin = new THREE.Vector3(-bodySize.x / 2, -bodySize.y / 2, -bodySize.z / 2);
  const U = (u: number) => bodyMin.x + u * bodySize.x; // body-fraction → local x
  const V = (v: number) => bodyMin.y + v * bodySize.y;

  const rWheel = RIG.wheelDiameter / 2;
  const hubLocalY = V(RIG.hubV);
  const bodyY = rWheel - hubLocalY; // lift so tires touch y=0

  // truck root (everything that drives away) and a chassis node (suspension pitch)
  const truck = new THREE.Group();
  const chassis = new THREE.Group();
  truck.add(chassis);
  chassis.position.y = bodyY;
  chassis.add(body);
  scene.add(truck);

  // wheels
  const wN = normalize(parts.wheel);
  const sWheel = RIG.wheelDiameter / Math.max(wN.size.x, wN.size.y);
  const dN = normalize(parts.dual);
  const sDual = RIG.wheelDiameter / Math.max(dN.size.x, dN.size.y);
  const wheels: THREE.Object3D[] = [];
  const halfTrue = (bodySize.z / 2) * RIG.trueWidth;
  RIG.axles.forEach((u, i) => {
    for (const side of [1, -1]) {
      const src = (i === 0 ? parts.wheel : parts.dual).clone(true);
      const w = centered(src, i === 0 ? sWheel : sDual);
      const holder = new THREE.Group(); // holder: position + facing; w spins inside
      const width = (i === 0 ? wN.size.z * sWheel : dN.size.z * sDual);
      holder.position.set(U(u), rWheel, side * (halfTrue - width / 2 + 0.04));
      if (side < 0) holder.rotation.y = Math.PI;
      holder.add(w);
      truck.add(holder);
      wheels.push(w);
    }
  });

  // bed top in world (truck space, at rest)
  const bedTop = bodyY + V(RIG.bedTopV);

  // arms: pivot at the rear of the bed; hooks along -X at rotation 0
  const aN = normalize(parts.arms);
  const sArms = RIG.armLength / (aN.size.x * 0.92);
  const armsMesh = centered(parts.arms, sArms);
  armsMesh.position.x = -(aN.size.x * sArms) * 0.46; // pivot holes near +X end → origin
  const armPivot = new THREE.Group();
  armPivot.position.set(U(RIG.armPivotU), RIG.armPivotY, 0);
  armPivot.add(armsMesh);
  truck.add(armPivot);
  const armHalfZ = (aN.size.z * sArms) / 2;

  // stabilizer legs (patolas)
  const lN = normalize(parts.leg);
  const sLeg = RIG.legHeight / lN.size.y;
  const legs: THREE.Object3D[] = [];
  for (const side of [1, -1]) {
    const l = centered(parts.leg.clone(true), sLeg);
    l.position.set(U(RIG.legU), 0, side * (halfTrue - 0.12));
    if (side < 0) l.rotation.y = Math.PI;
    truck.add(l);
    legs.push(l);
  }
  const legDownY = RIG.legHeight / 2;
  const legUpY = legDownY + 0.42;

  // caçamba (world space: it stays when the truck leaves)
  const cN = normalize(parts.cacamba);
  const sCac = RIG.cacambaLength / cN.size.x;
  const cacamba = centered(parts.cacamba, sCac);
  const cSize = cN.size.clone().multiplyScalar(sCac);
  const cacRoot = new THREE.Group();
  cacRoot.add(cacamba);
  scene.add(cacRoot);
  // the plain far side, washed in the page's azul (unlit, untoned: identical to the DOM color) once it
  // fills the frame, so the next section is literally that side of the caçamba
  const portal = new THREE.Mesh(
    new THREE.PlaneGeometry(cSize.x * 0.9, cSize.y * 1.1),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#1c3d93'), toneMapped: false, transparent: true, opacity: 0, depthTest: false }),
  );
  portal.rotation.y = Math.PI; // faces −Z
  portal.position.z = -cSize.z / 2 - 0.05;
  portal.renderOrder = 2;
  cacRoot.add(portal);
  cacRoot.add(await paintCacamba(cacRoot, cSize, renderer)); // JM fleet paint, projected while at the origin
  await breathe();
  // the plain far side, painted live during the Diferencial (also projected while at the origin)
  const far = opts.far && !carga ? await paintFarSide(cacRoot, cSize, renderer, opts.far) : null;
  if (far) cacRoot.add(far.group);

  // chains: hook → two lugs per side
  const chainGeo = new THREE.BufferGeometry();
  chainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
  const chains = new THREE.LineSegments(chainGeo, new THREE.LineBasicMaterial({ color: 0x1c1d20 }));
  chains.frustumCulled = false;
  scene.add(chains);

  // parking box (the "vaga") painted on the ground where the caçamba lands
  const vaga = new THREE.Group();
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x141517, transparent: true, opacity: 0.55 });
  const vagaL = cSize.x + 0.8, vagaW = cSize.z + 0.8, dash = 0.38, gap = 0.26, th = 0.07;
  const addDash = (x: number, z: number, lx: number, lz: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(lx, lz), dashMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.004, z);
    vaga.add(m);
  };
  for (let x = -vagaL / 2; x < vagaL / 2; x += dash + gap) {
    const len = Math.min(dash, vagaL / 2 - x);
    addDash(x + len / 2, -vagaW / 2, len, th);
    addDash(x + len / 2, vagaW / 2, len, th);
  }
  for (let z = -vagaW / 2; z < vagaW / 2; z += dash + gap) {
    const len = Math.min(dash, vagaW / 2 - z);
    addDash(-vagaL / 2, z + len / 2, th, len);
    addDash(vagaL / 2, z + len / 2, th, len);
  }
  scene.add(vaga);

  // ---------- kinematics ----------
  const pivotWorld = new THREE.Vector3();
  const hookLocal = (theta: number) => new THREE.Vector2(-Math.cos(theta) * RIG.armLength, -Math.sin(theta) * RIG.armLength);
  // where the caçamba sits in transport and where it lands
  const carryX = (() => {
    const h = hookLocal(RIG.thetaTransport);
    return armPivot.position.x + h.x;
  })();
  const restOnBedY = bedTop + cSize.y / 2;
  const landed = (() => {
    const h = hookLocal(RIG.thetaDrop);
    return new THREE.Vector3(armPivot.position.x + h.x, cSize.y / 2, 0);
  })();
  vaga.position.set(landed.x, 0, 0);

  const hookWorld = new THREE.Vector3();
  let prevTheta = RIG.thetaTransport;
  let swingVel = 0;
  let swingAng = 0;

  const state: SceneState = { p: 0, q: 0, sort: 0, leave: 0, jolt: 0, enter: 1, d: 0, f: 0, h: 0, b: 1, s: 0, hour: 19.5, minute: 30, flip: 0, t: 0, mx: 0, my: 0 };
  const photos = fin ? createPhotos(scene, cacRoot, cSize, renderer) : null;
  if (fin) portal.visible = false;
  // ---- night: the shop, the street, the truck's headlights and hazard lights
  const shop: Shop | null = night ? await createShop(scene, renderer, loader, opts.base, breathe) : null;
  const heads: THREE.SpotLight[] = [], hazards: THREE.Mesh[] = [];
  if (night) {
    ground.visible = false; // the street receives the shadows
    sun.castShadow = false; // at night only the street lamp casts shadows (one shadow pass, not two)
    portal.visible = false;
    // one beam for both headlights (every light costs on every lit surface)
    const l = new THREE.SpotLight(0xfff1d8, 0, 28, 0.55, 0.55, 1.3);
    l.position.set(U(0.01), 1.2, 0);
    l.target.position.set(U(0.01) - 14, 0, 0);
    truck.add(l, l.target);
    heads.push(l);
    for (const side of [1, -1]) {
      const hz = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshBasicMaterial({ color: 0x402008, toneMapped: false }));
      hz.position.set(U(0.995), 1.05, side * halfTrue * 0.97);
      truck.add(hz);
      hazards.push(hz);
    }
  }
  let doorWas = 0;
  let shadowWide = false;
  // finale: at the handoff only the photos are there: a veil of the page's own concreto (unlit, untoned: the
  // exact DOM color) just behind them hides the scene; it clears while they fall, uncovering the truck below
  const veil = fin ? new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#d9d8d3'), toneMapped: false, transparent: true, depthWrite: false, depthTest: true }),
  ) : null;
  if (veil) { veil.renderOrder = 10; veil.frustumCulled = false; scene.add(veil); } // last: over the ground's shadow and the box's dashes too

  // ---------- carga mode: the truck collects the three accepted materials ----------
  // stops along the street (truck x), the waves of material, and the camera for each stop
  const CARGA = {
    stops: [0, -9.5, -19],
    waves: [[0.08, 0.28], [0.4, 0.58], [0.7, 0.86]] as [number, number][],
    drives: [[0.3, 0.38], [0.6, 0.68]] as [number, number][],
  };
  const load = carga ? createLoad(cacRoot, cSize, CARGA.waves) : null;
  if (carga) {
    vaga.visible = false;
    portal.visible = false;
    chains.visible = false;
    // the street: a dashed lane line in front of the truck and stop numbers painted on the asphalt
    const street = new THREE.Group();
    const laneMat = new THREE.MeshBasicMaterial({ color: 0x141517, transparent: true, opacity: 0.5 });
    for (let x = -80; x < 50; x += 2.4) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.09), laneMat);
      d.rotation.x = -Math.PI / 2;
      d.position.set(x, 0.004, 3.1);
      street.add(d);
    }
    try { await document.fonts.load('850 100px Stencil'); } catch { /* fallback face */ }
    CARGA.stops.forEach((sx, i) => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#141517';
      ctx.font = "850 230px Stencil, 'Stencil Fallback', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1).padStart(2, '0'), 256, 140);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(sx + carryX, 0.006, 2.0);
      street.add(m);
    });
    scene.add(street);
  }

  function updateCarga() {
    const { q, enter, t, mx, my, sort, leave, jolt } = state;
    const io = (r: [number, number]) => inOut(range(q, r[0], r[1]));
    const [s0, s1, s2] = CARGA.stops;
    // it leaves only after the sorting, when the next section is being built over the frame (it is the truck that
    // drives into the Zona Hipercentral)
    const drove = s0 + (s1 - s0) * io(CARGA.drives[0]) + (s2 - s1) * io(CARGA.drives[1]) + (-62 - s2) * inOut(leave);
    truck.position.x = drove + (1 - enter) * 34;
    for (const w of wheels) w.rotation.z = truck.position.x / rWheel;

    // the load, and the springs sitting lower as it grows; a pitch when pulling away and braking
    const fill = load!.update(q);
    const moving = [CARGA.drives[0], CARGA.drives[1]].reduce((a, r) => a + Math.sin(range(q, r[0], r[1]) * Math.PI), 0) + Math.sin(leave * Math.PI);
    const idleShake = Math.sin(t * 31) * 0.0012 + Math.sin(t * 17.3) * 0.0008;
    chassis.position.y = bodyY - fill * 0.05 + idleShake;
    chassis.rotation.z = -moving * 0.006 + (enter < 1 ? Math.sin(enter * Math.PI) * 0.006 : 0);
    for (const l of legs) l.position.y = legUpY;
    armPivot.rotation.z = RIG.thetaTransport;
    // knocked by a rejected item hitting the rim: a hop and a rock
    cacRoot.position.set(truck.position.x + carryX, restOnBedY + (chassis.position.y - bodyY) + Math.abs(jolt) * 0.07, 0);
    cacRoot.rotation.z = jolt * 0.022;

    // camera: follows the truck between stops, a different angle at each; stays when it leaves
    const lookX = Math.min(s0, Math.max(s2, drove)) + carryX * (opts.mobile ? 0.3 : 0.7);
    const K = [
      new THREE.Vector3(-9, 4.6, 15),
      new THREE.Vector3(-7.5, 7.6, 11),
      new THREE.Vector3(8, 9, 13.5),
      new THREE.Vector3(-2.5, 12.5, 11),
    ];
    const ks = [[0, 0.1], [0.3, 0.4], [0.6, 0.7]];
    const off = K[0].clone();
    ks.forEach((r, i) => off.lerp(K[i + 1], smooth(range(q, r[0], r[1]))));
    // the sorting: square in front of the loaded caçamba, a little above it (the load shows over the rim), centred
    const sk = smooth(sort);
    if (sk > 0) off.lerp(opts.mobile ? SORT_CAM_M : SORT_CAM, sk);
    const fit = opts.mobile ? 2.45 : Math.max(1.38, 2.1 / aspect);
    camLook.set(lerp(lookX, s2 + carryX, sk), lerp(1.7, restOnBedY, sk), 0);
    camPos.copy(off).multiplyScalar(fit).add(camLook);
    camPos.x += mx * 1.4 + Math.sin(t * 0.25) * 0.25;
    camPos.y += -my * 0.7 + Math.sin(t * 0.33) * 0.1;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    cargaOffset(sk);
    sunTarget.position.set(camLook.x, 0, 0);
    sun.position.set(camLook.x - 8, 16, 10);
  }
  // the frame's offset: the truck right of the text column (desktop) / high above the text (phones) while loading;
  // for the sorting the caçamba comes to the middle, under the title (and over the rejected items on phones)
  let offMemo = '';
  function cargaOffset(sk: number) {
    const w = viewW, h = viewH;
    const ox = opts.mobile ? 0 : -w * 0.2 * (1 - sk);
    const oy = opts.mobile ? lerp(h * 0.12, h * SORT_OY_M, sk) : h * SORT_OY * sk;
    const key = `${w}|${h}|${ox.toFixed(1)}|${oy.toFixed(1)}`;
    if (key === offMemo) return;
    offMemo = key;
    camera.setViewOffset(w, h, ox, oy, w, h);
    camera.updateProjectionMatrix();
  }
  const SORT_OY = 0.055, SORT_OY_M = 0.17;
  const SORT_CAM = new THREE.Vector3(-3, 7.8, 18.5), SORT_CAM_M = new THREE.Vector3(-1.6, 7, 16.5);
  const camPos = new THREE.Vector3();
  let orbit = 0; // 0 → 1: the camera goes round to the caçamba's far side (end of the hero)
  // the frame's half height when parked in front of the far side. Phones: the side spans ~94% of the width.
  // Desktop: the side takes ~30% of the height (~25% on short screens) and at most ~80% of the width, so
  // the page's head fits above it and the differentials' cards below.
  function parkHalf() {
    if (opts.mobile) return Math.max((cSize.x / 2) * 1.06 / aspect, cSize.y * 1.2);
    const fh = viewH < 700 ? 0.25 : 0.3;
    return Math.max((cSize.x / 2) * 1.25 / aspect, cSize.y / (2 * fh));
  }
  // where the parked side's centre sits on the screen (0 top … 1 bottom)
  const parkY = () => (opts.mobile ? 0.38 : viewH < 700 ? 0.36 : 0.4);
  let viewH = 900, viewW = 1440;
  const camLook = new THREE.Vector3();
  let aspect = 1;

  function cameraFor(p: number) {
    // Desktop: side 3/4 from the front-left, framing the whole truck; mobile: further, from the rear 3/4.
    const m = opts.mobile;
    const fit = m ? Math.max(1, 0.62 / aspect) : Math.max(1, 1.6 / aspect); // narrow screens step back
    const a = smooth(range(p, 0.08, 0.55));
    const b = smooth(range(p, 0.6, 0.84));
    const c = inOut(range(p, PHASE.push[0], PHASE.push[1]));
    // keyframes: look target + offset
    const look0 = new THREE.Vector3(m ? -0.2 : 0.6, m ? 2.0 : 2.0, 0); // desktop: truck framed low, the title owns the band above
    const look1 = new THREE.Vector3(m ? 4.4 : 3.6, m ? 2.6 : 1.7, 0);
    const look2 = new THREE.Vector3(landed.x, 0.9, 0);
    const off0 = new THREE.Vector3(m ? -12 : -9.5, m ? 4.2 : 2.1, m ? 23 : 19);
    const off1 = new THREE.Vector3(m ? 12 : 4, m ? 5.6 : 3.8, m ? 21 : 23);
    const off2 = new THREE.Vector3(m ? 3.5 : 2.5, m ? 4.4 : 2.6, m ? 14 : 14);
    const off3 = new THREE.Vector3(0, 0.3, cSize.z / 2 + 1.2);
    camLook.copy(look0).lerp(look1, a).lerp(look2, b);
    camPos.copy(off0).lerp(off1, a).lerp(off2, b);
    camPos.multiplyScalar(lerp(fit, 1, b));
    camPos.add(camLook);
    // around the caçamba, past its painted end, to its plain far side (−Z), then in until that steel fills
    // the frame: the next section (Diferencial) is painted on that side
    orbit = inOut(range(p, PHASE.push[0], 0.955));
    const close = inOut(range(p, 0.9, 0.975));
    if (orbit > 0) {
      const center = new THREE.Vector3(landed.x, cSize.y * 0.5, 0);
      const rel = camPos.clone().sub(center);
      const r0 = Math.hypot(rel.x, rel.z), th0 = Math.atan2(rel.z, rel.x);
      const th1 = -Math.PI / 2; // decreasing from the front: passes the +X end
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // far side painted live: park framing the whole side (room above and below for the page's text);
      // otherwise close in until the steel fills the frame
      const half = far ? parkHalf() : Math.min(cSize.y * 0.34, (cSize.x * 0.34) / aspect);
      const r1 = cSize.z / 2 + half / tanHalf;
      const rMid = Math.max(r1 + 2.5, Math.min(r0, m ? 11 : 9));
      const th = lerp(th0, th1, orbit);
      const r = lerp(lerp(r0, rMid, orbit), r1, close);
      camPos.set(center.x + r * Math.cos(th), center.y + lerp(rel.y, 0, orbit), r * Math.sin(th));
      // parked: the side sits a little above the middle (the panels' text goes under it)
      const lift = far ? half * (0.5 - parkY()) * 2 : 0;
      camLook.lerp(new THREE.Vector3(landed.x, cSize.y * 0.5 - lift * close, -cSize.z / 2), orbit);
      camPos.y -= lift * close;
    }
    void c; void off3;
  }

  // ---------- Finale camera ----------
  // 1. straight down onto the empty caçamba on the parked truck (the gallery's photos start on the screen
  //    plane above it and fall in); 2. a crane move down to a high 3/4 over the loaded truck; 3. it follows the
  //    delivery to the parking box at your door; 4. it comes round in front of the caçamba's painted side,
  //    with room above it for the title and below it for the contacts.
  const UP = new THREE.Vector3(0, 1, 0);
  const camUp = new THREE.Vector3(0, 1, 0);
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), upTop = new THREE.Vector3();
  const FIN_DEPTH = () => (opts.mobile ? 7 : 6); // the photos' start depth in front of the top camera (m)
  function topPose(pos: THREE.Vector3, look: THREE.Vector3, up: THREE.Vector3) {
    const cx = carryX; // the caçamba on the bed (the truck stands at x = 0)
    const rim = restOnBedY + cSize.y / 2;
    // desktop: the caçamba's length across the screen; phones: down the screen (cab on top)
    const d = opts.mobile ? 21 : 18;
    look.set(cx, rim, 0);
    pos.set(cx, rim + d, 0.0001);
    if (opts.mobile) up.set(-1, 0, 0); else up.set(0, 0, -1);
  }
  function cameraFinal(f: number) {
    const m = opts.mobile;
    const fit = m ? Math.max(1, 0.62 / aspect) : Math.max(1, 1.6 / aspect);
    const crane = inOut(range(f, FIN.crane[0], FIN.crane[1]));
    const dl = smooth(range(f, FIN.deliver[0], FIN.deliver[1] - (FIN.deliver[1] - FIN.deliver[0]) * 0.19));
    const close = inOut(range(f, FIN.close[0], FIN.close[1]));
    // 2 → 3: over the loaded truck, then on the delivery
    const lookA = tmpA.set(carryX + (m ? 0.6 : 1.2), m ? 2.4 : 2.0, 0);
    const offA = tmpB.set(m ? -5 : -6.5, m ? 9.5 : 7.2, m ? 15 : 13).multiplyScalar(fit);
    const lookB = new THREE.Vector3(landed.x - (m ? 0.6 : 1.8), 1.1, 0);
    const offB = new THREE.Vector3(m ? 5 : 3.5, m ? 5.4 : 4.2, m ? 17 : 15).multiplyScalar(fit);
    camLook.copy(lookA).lerp(lookB, dl);
    camPos.copy(offA).lerp(offB, dl).add(camLook);
    // 4: square in front of the near (+Z) side, the painted number in the middle
    if (close > 0) {
      const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // desktop: the side ~44% of the width; phones: ~78% of the width, a little under the middle (title above,
      // the contacts below)
      const half = m ? (cSize.x / 2) / 0.78 / aspect : Math.max((cSize.x / 2) / 0.44 / aspect, cSize.y / 0.52);
      const dist = cSize.z / 2 + half / tanH;
      const cl = new THREE.Vector3(landed.x, cSize.y * (m ? 0.66 : 0.62), 0);
      const cp = new THREE.Vector3(landed.x - (m ? 0.2 : 0.6), cSize.y * (m ? 1.05 : 1.15), dist);
      camLook.lerp(cl, close);
      camPos.lerp(cp, close);
    }
    camUp.copy(UP);
    // 1 → 2: from straight above, a crane move down
    if (crane < 1) {
      const pos = new THREE.Vector3(), look = new THREE.Vector3();
      topPose(pos, look, upTop);
      camPos.lerpVectors(pos, camPos, crane);
      camLook.lerpVectors(look, camLook, crane);
      camUp.lerpVectors(upTop, UP, smooth(crane)).normalize();
    }
  }

  // ---------- Night camera ----------
  // A the street (the shop, the truck arriving) → B on the clock and the sign while it waits → C the door coming
  // down → D the delivery → E square in front of the shop (the rule: the notice, the clock, the padlock)
  // E1: the whole shop front, its painted name; E2 (final, still): in to the door, the clock beside it
  // Both are fitted into the free part of the screen (frame, fractions of the canvas: measured by the page from
  // its head, its notice card and its bottom bar), so at any size the shop has its room and the text its own.
  let frame = { l: 0.05, t: 0.1, r: 0.95, b: 0.9 };
  let wallOn = false; // the rule is a poster on the wall left of the shop (desktop): the final view takes it in
  const fitInto = (x0: number, x1: number, y0: number, y1: number, look: THREE.Vector3, pos: THREE.Vector3, lift: number) => {
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanH = tanV * aspect;
    const fw = Math.max(0.2, frame.r - frame.l), fh = Math.max(0.2, frame.b - frame.t);
    const d = Math.max((x1 - x0) / (fw * 2 * tanH), (y1 - y0) / (fh * 2 * tanV));
    const ux = (frame.l + frame.r) / 2 - 0.5, uy = 0.5 - (frame.t + frame.b) / 2; // the frame's centre off the view's
    look.set((x0 + x1) / 2 - ux * 2 * d * tanH, (y0 + y1) / 2 - uy * 2 * d * tanV, ZF);
    pos.set(look.x, look.y + lift, ZF + d);
  };
  const nightFront = (look: THREE.Vector3, pos: THREE.Vector3) => {
    const s0 = shop!;
    fitInto(s0.bounds.left - 0.2, s0.bounds.right + 0.2, 0.05, s0.bounds.top + 0.3, look, pos, 0.15);
  };
  const nightFinal = (look: THREE.Vector3, pos: THREE.Vector3) => {
    const s0 = shop!;
    // the clock (whole) to the door's right jamb; the sill (and the padlock under it) to the box
    // phones (the width decides there): the sign band too, so the head never sits on the painted name
    const top = opts.mobile ? s0.bounds.top + 0.15 : s0.open.top + 0.75; // desktop: the door's box whole
    // the rule's poster on the wall (desktop): from its left edge
    const x0 = wallOn ? Math.min(s0.clock.x - 0.62, s0.wall.c.x - s0.wall.w / 2 - 0.35) : s0.clock.x - 0.62;
    fitInto(x0, s0.open.cx + s0.open.w / 2 + 0.22, s0.open.bottom - 0.3, top, look, pos, 0.1);
  };
  function cameraNight(h: number, bld: number) {
    const s0 = shop!;
    const m = opts.mobile;
    const fit = m ? Math.max(1, 0.62 / aspect) : Math.max(1, 1.6 / aspect);
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    // the way in: high over the block like over a scale model (the street being laid, the buildings rising), then
    // down to the street as it is done
    const look0 = V(1, 1.4, -3), off0 = V(m ? -5 : -7, m ? 24 : 19, m ? 30 : 23).multiplyScalar(fit);
    const cr = inOut(range(bld, BUILD.crane[0], BUILD.crane[1]));
    const lookA = V(0.8, 2.1, -2.0).lerp(look0, 1 - cr), offA = V(-8, 3.4, 16.5).multiplyScalar(fit).lerp(off0, 1 - cr);
    // over the truck's roof: the clock and the sign high, the truck waiting under them
    const lookB = V((s0.clock.x + s0.sign.x) / 2, s0.clock.y - 0.6, ZF + 0.4), offB = V(-1.2, 3.6, m ? 14 : 12.5).multiplyScalar(fit);
    const lookC = V(s0.open.cx, 2.0, ZF + 0.6), offC = V(-2.8, 1.8, 11.5).multiplyScalar(fit);
    // phones: aim at the caçamba coming down (the crane above it), not between it and the cab
    const lookD = V(landed.x - (m ? 0.9 : 2.4), m ? 1.7 : 1.3, -0.4), offD = V(m ? -4.2 : -4.8, m ? 4.6 : 4.2, m ? 16.5 : 14.5).multiplyScalar(fit);
    const look1 = V(0, 0, 0), pos1 = V(0, 0, 0), look2 = V(0, 0, 0), pos2 = V(0, 0, 0);
    nightFront(look1, pos1);
    nightFinal(look2, pos2);
    const a = smooth(range(h, NIGHT.camB[0], NIGHT.camB[1])), b = smooth(range(h, NIGHT.camC[0], NIGHT.camC[1])), c = smooth(range(h, NIGHT.camD[0], NIGHT.camD[1]));
    const e1 = inOut(range(h, NIGHT.rule[0] - 0.02, NIGHT.rule[0] + 0.05)), e2 = inOut(range(h, NIGHT.rule[0] + 0.065, NIGHT.rule[1]));
    camLook.copy(lookA).lerp(lookB, a).lerp(lookC, b).lerp(lookD, c);
    const off = offA.clone().lerp(offB, a).lerp(offC, b).lerp(offD, c);
    camPos.copy(camLook).add(off);
    camLook.lerp(look1, e1).lerp(look2, e2);
    camPos.lerp(pos1, e1).lerp(pos2, e2);
  }

  // ---------- Diferencial: the far side is painted, then the camera steps back ----------
  // d windows: the phone number, then each title; the camera breathes a little while parked and pulls
  // back to a rear 3/4 at the end, to show the freshly painted side on the whole caçamba
  // painting 0.04–0.7, then a pause to read (0.7–0.9), then the camera steps back (0.9–1)
  const D_ITEMS = (n: number): [number, number][] => {
    const out: [number, number][] = [[0.04, 0.25]];
    const span = 0.45 / Math.max(1, n - 1);
    for (let i = 1; i < n; i++) out.push([0.25 + (i - 1) * span, 0.25 + i * span]);
    return out;
  };
  const dWin = far ? D_ITEMS(far.items.length) : [];
  function diferencial(d: number) {
    if (!far) return;
    far.set(dWin.map(([a, b]) => range(d, a, b)));
    const back = inOut(range(d, 0.9, 1));
    if (back > 0) {
      const center = new THREE.Vector3(landed.x, cSize.y * 0.5, 0);
      const rel = camPos.clone().sub(center);
      const r0 = Math.hypot(rel.x, rel.z), th0 = Math.atan2(rel.z, rel.x);
      const th = lerp(th0, th0 + (opts.mobile ? 0.5 : 0.62), back); // towards the +X end
      const r = lerp(r0, r0 * (opts.mobile ? 1.25 : 1.45), back);
      camPos.set(center.x + r * Math.cos(th), camPos.y + back * (opts.mobile ? 1.6 : 1.3), r * Math.sin(th));
      camLook.lerp(new THREE.Vector3(landed.x, cSize.y * 0.45, 0), back);
    }
  }
  /** Screen positions of the far side's items (for the page's text next to the paint). */
  function farLayout(w: number, h: number) {
    if (!far) return null;
    const c = cacRoot.position;
    const L = cSize.x, H = cSize.y, W = cSize.z;
    const pt = (cx: number, cy: number) => project(c.x + L / 2 - cx, c.y + H / 2 - cy, -W / 2, w, h);
    const items = far.items.map((it) => {
      const a = pt(it.cx - it.maxW / 2, it.cy - it.cap / 2), b = pt(it.cx + it.maxW / 2, it.cy + it.cap / 2);
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) };
    });
    const tl = pt(0, 0), br = pt(L, H);
    return { items, top: Math.min(tl.y, br.y), bottom: Math.max(tl.y, br.y), left: Math.min(tl.x, br.x), right: Math.max(tl.x, br.x), win: dWin };
  }

  // ---------- Serviços (hero mode with the Diferencial, s > 0): the same caçamba through the three services ----------
  let city: City | null = null, cityLoading: Promise<void> | null = null;
  let fillMesh: THREE.Mesh | null = null, bits: THREE.InstancedMesh | null = null;
  const sv = { roll: 0, fill: 0, tip: 0, days: 0, camShift: 0, out: 0 };
  const svcOn = () => !!far && !!city && state.s > 0.0001;
  /** Build the scale model (lazily, once the hero is up): the city, the rubble in the caçamba, the falling bits. */
  function loadServices() {
    if (!far || cityLoading) return cityLoading;
    cityLoading = (async () => {
      const c = await createCity(scene, renderer, { landedX: landed.x, cX: cSize.x, cY: cSize.y, cZ: cSize.z, mobile: opts.mobile }, breathe);
      // the rubble inside the caçamba: a lumpy-topped block that grows with the days
      const rt = new THREE.CanvasTexture(rubbleCanvas('mix', 5)); rt.colorSpace = THREE.SRGBColorSpace; rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(2, 1);
      const g = new THREE.BoxGeometry(cSize.x * 0.82, 1, cSize.z * 0.78, 14, 1, 7);
      const pos = g.attributes.position as THREE.BufferAttribute;
      let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.49) pos.setY(i, 0.5 + r() * 0.22);
      g.computeVertexNormals();
      fillMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: rt, roughness: 1, flatShading: true }));
      fillMesh.castShadow = fillMesh.receiveShadow = true;
      fillMesh.visible = false;
      // the bits coming down the chute (and out when it is tipped)
      bits = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({ map: rt, roughness: 1, flatShading: true }), 22);
      bits.castShadow = true; bits.frustumCulled = false; bits.visible = false;
      // compiled and uploaded while still off the scene (the page's frames never draw it half-ready): every part
      // on (compile only sees visible objects), the shaders in parallel against this scene's lights, then the
      // textures one at a time, the main thread handed back between them; then it joins the scene, hidden
      const probe = new THREE.Group();
      probe.add(c.group, fillMesh, bits);
      c.set({ offset: c.O.house, roadL: -999, roadR: 999, house: 1, yard: 1, pile: 1 });
      fillMesh.visible = true; bits.visible = true;
      try { await renderer.compileAsync(probe, camera, scene); } catch { /* compiled on first render */ }
      const texs = new Set<THREE.Texture>();
      probe.traverse((o) => {
        const mm = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const m of Array.isArray(mm) ? mm : mm ? [mm] : []) {
          const sm = m as THREE.MeshStandardMaterial;
          for (const t of [sm.map, sm.bumpMap, sm.emissiveMap]) if (t) texs.add(t);
        }
      });
      for (const t of texs) { renderer.initTexture(t); await breathe(); }
      c.set({ offset: c.O.start, roadL: 0, roadR: 0, house: 0, yard: 0, pile: 0 });
      fillMesh.visible = false; bits.visible = false;
      scene.add(c.group, bits);
      cacRoot.add(fillMesh);
      city = c;
    })();
    return cityLoading;
  }

  // the timeline: the rig's p (backwards = picking it up), the world going by, the days, the tipping
  function svcStep(s: number) {
    const c = city!;
    const R = (w: [number, number]) => range(s, w[0], w[1]);
    const PD = P_DELIVERED, LOW = 0.04, DROP = PHASE.swing[1] + 0.004;
    const dumpSet = SVC.dump[0] + (SVC.dump[1] - SVC.dump[0]) * 0.55;
    let p = PD;
    if (s < SVC.pick1[1]) p = lerp(PD, LOW, R(SVC.pick1));
    else if (s < SVC.deliver1[0]) p = LOW;
    else if (s < SVC.deliver1[1]) p = lerp(LOW, PD, R(SVC.deliver1));
    else if (s < SVC.pick2[0]) p = PD;
    else if (s < SVC.pick2[1]) p = lerp(PD, LOW, R(SVC.pick2));
    else if (s < SVC.dump[0]) p = LOW;
    else if (s < SVC.repick[0]) p = lerp(LOW, DROP, range(s, SVC.dump[0], dumpSet));
    const reLift = SVC.repick[0] + (SVC.repick[1] - SVC.repick[0]) * 0.35; // stood back up, then hoisted
    if (s >= SVC.repick[0]) p = lerp(DROP, LOW, range(s, reLift, SVC.repick[1]));
    state.p = p;
    sv.tip = smooth(range(s, dumpSet, SVC.dump[1])) * (1 - smooth(range(s, SVC.repick[0], reLift)));
    const emptied = smooth(range(s, dumpSet + (SVC.dump[1] - dumpSet) * 0.2, SVC.dump[1]));
    sv.out = s < SVC.dump[1] ? sv.tip : 0;
    // the world goes by (the truck stays where its rig is computed); leaving, the camera stays with the yard
    const d1 = inOut(R(SVC.drive1)), d2 = inOut(R(SVC.drive2)), dl = inOut(R(SVC.leave));
    const LEAVE = 42;
    const off = lerp(lerp(c.O.start, c.O.house, d1), c.O.yard, d2) + LEAVE * dl;
    sv.roll = off - c.O.start;
    sv.camShift = LEAVE * dl;
    // the street spreads out from under the truck both ways (near at a pace you can follow, then to its ends);
    // leaving, it is rolled up from the right behind the truck
    const g1 = inOut(range(s, SVC.pick1[1] - 0.05, SVC.drive1[0] + 0.07)), g2 = inOut(range(s, SVC.drive1[0] + 0.05, SVC.drive1[1]));
    const mid = landed.x * 0.45, half = 15 * g1 + 75 * g2;
    const ru = inOut(R(SVC.sink));
    const roadL = mid - half, roadR = lerp(mid + half, -140, ru);
    const span1 = SVC.drive1[1] - SVC.drive1[0], span2 = SVC.drive2[1] - SVC.drive2[0];
    const house = smooth(range(s, SVC.drive1[0] + span1 * 0.15, SVC.drive1[0] + span1 * 0.85));
    const yard = smooth(range(s, SVC.drive2[0] + span2 * 0.2, SVC.drive2[0] + span2 * 0.9));
    const sink = inOut(range(s, SVC.sink[0] + 0.01, SVC.sink[1]));
    sv.days = R(SVC.days);
    sv.fill = smooth(sv.days) * (1 - emptied);
    c.set({ offset: off, roadL, roadR, house, yard, sink, pile: smooth(range(s, dumpSet + (SVC.dump[1] - dumpSet) * 0.25, SVC.dump[1])) });
  }

  // after the rig: the truck away while the days go by, the wheels rolling with the world, the rubble, the tip
  const tipPivot = new THREE.Vector3(), tipRel = new THREE.Vector3(), bitM = new THREE.Matrix4(), bitQ = new THREE.Quaternion(), bitP = new THREE.Vector3(), bitS = new THREE.Vector3();
  function svcAfter(s: number) {
    const c = city!;
    truck.visible = !(s > SVC.deliver1[1] - 0.002 && s < SVC.pick2[0] + 0.002);
    for (const w of wheels) w.rotation.z = (truck.position.x - sv.roll) / rWheel;
    vaga.visible = false;
    if (sv.tip > 0) {
      // tipped over its far bottom edge: the near end comes up, the rubble pours out that way
      const a = -sv.tip * 0.95;
      tipPivot.set(landed.x + cSize.x / 2, 0, 0);
      tipRel.set(-cSize.x / 2, cSize.y / 2, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), a);
      cacRoot.position.copy(tipPivot).add(tipRel);
      cacRoot.rotation.set(0, 0, a);
      chains.visible = false;
    }
    if (fillMesh) {
      const H = cSize.y * 0.8 * sv.fill;
      fillMesh.visible = sv.fill > 0.01;
      fillMesh.scale.y = Math.max(0.001, H);
      fillMesh.position.set(cSize.x * 0.3 * smooth(range(sv.tip, 0.15, 0.8)), -cSize.y / 2 + 0.1 + H / 2, 0);
    }
    if (bits) {
      // days: down the chute into the caçamba, in waves; tipping: out over the far end onto the pile
      const days = sv.days > 0 && sv.days < 1, out = sv.out > 0.1 && sv.out < 0.98;
      bits.visible = days || out;
      if (bits.visible) {
        const n = bits.count;
        const from = new THREE.Vector3(), to = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
          const ph = (i / n + (days ? sv.days * 9 : sv.out * 3)) % 1;
          if (days) {
            from.copy(c.chuteEnd).add(c.group.position);
            to.set(landed.x + (Math.sin(i * 3.1) * 0.5) * cSize.x * 0.6, cSize.y * (0.15 + 0.7 * sv.fill), Math.cos(i * 2.3) * cSize.z * 0.25);
          } else {
            from.set(landed.x + cSize.x * 0.45, cSize.y * 0.6, Math.cos(i * 2.3) * cSize.z * 0.3);
            to.set(landed.x + cSize.x / 2 + 1.2 + Math.sin(i * 3.1) * 0.6, 0.2 + 0.5 * smooth(range(sv.out, 0.25, 1)), Math.cos(i * 1.7) * 0.8);
          }
          bitP.lerpVectors(from, to, ph);
          bitP.y += Math.sin(ph * Math.PI) * (days ? 0.15 : 0.5) - ph * ph * 0.2;
          bitQ.setFromAxisAngle(new THREE.Vector3(Math.sin(i), 1, Math.cos(i)).normalize(), ph * 6 + i);
          const sc = ph > 0.02 && ph < 0.98 ? 0.7 + (i % 3) * 0.25 : 0.0001;
          bitS.setScalar(sc);
          bits.setMatrixAt(i, bitM.compose(bitP, bitQ, bitS));
        }
        bits.instanceMatrix.needsUpdate = true;
      }
    }
  }

  // the camera through the services: keyframes (look, offset from it), eased from one to the next; the page's
  // text is on the left (desktop) / at the bottom (phones): the frame is panned so the action is beside it
  const dPos = new THREE.Vector3(), dLook = new THREE.Vector3();
  function cameraSvc(s: number) {
    const m = opts.mobile;
    const fit = m ? Math.max(1, 0.62 / aspect) * 1.2 : Math.max(1, 1.6 / aspect);
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const L = landed.x;
    const K = (at: number, look: THREE.Vector3, off: THREE.Vector3) => ({ at, look, pos: look.clone().add(off.multiplyScalar(fit)) });
    // where the Diferencial left the camera
    cameraFor(1); diferencial(1);
    dPos.copy(camPos); dLook.copy(camLook);
    const keys = [
      { at: 0, look: dLook.clone(), pos: dPos.clone() },
      K(SVC.pick1[0] + 0.05, V(L * 0.45, 1.5, 0), V(-6.5, 6, 17)),
      K(SVC.pick1[1], V(L * 0.3, 1.6, 0), V(-7, 8, 18)),
      K((SVC.drive1[0] + SVC.drive1[1]) / 2, V(-3, 0.6, -2.5), V(-8, 21, 24)),
      K(SVC.deliver1[0], V(L - 1.2, 1.9, -2.4), V(-7, 7.5, 18)),
      K(SVC.deliver1[1], V(L - 0.6, 2.1, -2.6), V(-6, 8, 17)),
      K(SVC.days[0] + 0.05, V(L, 2.6, -2.8), V(-9, 9.5, 15)),
      K(SVC.days[1] - 0.02, V(L, 2.6, -2.8), V(8, 9.5, 16)),
      K(SVC.pick2[0] + 0.03, V(L * 0.5, 1.7, -1.2), V(-7, 7.5, 18)),
      K(SVC.pick2[1], V(L * 0.3, 1.6, -0.6), V(-7, 8, 18)),
      K((SVC.drive2[0] + SVC.drive2[1]) / 2, V(-4, 0.6, -3.5), V(-8, 21, 24)),
      K(SVC.dump[0] + 0.02, V(L + 1.5, 1.1, -3.2), V(-6, 12, 21)),
      K(SVC.repick[1], V(L + 1.2, 1.1, -3.4), V(-5.5, 12.5, 21)),
      K(1, V(L + 0.5, 0.4, -2.5), V(-4, 15, 22)),
    ];
    let i = 0;
    while (i < keys.length - 2 && s > keys[i + 1].at) i++;
    const a = keys[i], b = keys[i + 1];
    const k = inOut(range(s, a.at, b.at));
    camLook.lerpVectors(a.look, b.look, k);
    camPos.lerpVectors(a.pos, b.pos, k);
    camLook.x += sv.camShift; camPos.x += sv.camShift; // leaving: the camera stays with the yard, the truck goes
    // pan: the action beside the text
    const pan = smooth(range(s, 0.02, 0.12)) * (1 - smooth(range(s, SVC.statement[0], 1)) * 0.5);
    if (pan > 0) {
      const dir = camLook.clone().sub(camPos), dist = dir.length();
      dir.normalize();
      const right = dir.clone().cross(UP).normalize(), up = right.clone().cross(dir).normalize();
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const shift = m ? up.multiplyScalar(-2 * dist * tanV * 0.14 * pan) : right.multiplyScalar(-2 * dist * tanV * aspect * 0.15 * pan);
      camPos.add(shift); camLook.add(shift);
    }
  }

  function update() {
    const { p, enter, t, mx, my } = state;
    // --- drive in (intro) and drive off (scroll)
    const enterX = (1 - enter) * 30; // arrives from the right
    const off = inOut(range(p, PHASE.drive[0], PHASE.drive[1])) * RIG.leave;
    truck.position.x = enterX + off;
    const dist = truck.position.x;
    for (const w of wheels) w.rotation.z = dist / rWheel; // rolling to -X spins +Z

    // --- suspension: brake dip at the end of the intro, idle engine shake
    const brake = enter < 1 ? Math.sin(enter * Math.PI) * 0.6 * enter : 0;
    const idleShake = Math.sin(t * 31) * 0.0012 + Math.sin(t * 17.3) * 0.0008;
    const launch = Math.sin(range(p, PHASE.drive[0], PHASE.drive[0] + 0.06) * Math.PI) * -0.006;
    chassis.rotation.z = brake * 0.012 + launch;
    chassis.position.y = bodyY + idleShake * (1 - range(p, PHASE.drive[0], PHASE.drive[1]));

    // --- legs
    const legT = range(p, PHASE.legsDown[0], PHASE.legsDown[1]) * (1 - range(p, PHASE.legsUp[0], PHASE.legsUp[1]));
    for (const l of legs) l.position.y = lerp(legUpY, legDownY, smooth(legT));

    // --- arms + caçamba
    const s = inOut(range(p, PHASE.swing[0], PHASE.swing[1]));
    const theta = lerp(RIG.thetaTransport, RIG.thetaDrop, s);
    armPivot.rotation.z = theta;
    truck.updateMatrixWorld(true);
    armPivot.getWorldPosition(pivotWorld);
    const h = hookLocal(theta);
    hookWorld.set(pivotWorld.x + h.x, pivotWorld.y + h.y, 0);

    const lift = smooth(range(p, PHASE.swing[0], PHASE.swing[0] + 0.05)); // chains take the load
    const hangY = hookWorld.y - RIG.chain - cSize.y / 2;
    const onBed = s <= 0.0001;
    let cx: number, cy: number;
    if (p < PHASE.swing[0]) {
      cx = truck.position.x + carryX;
      cy = restOnBedY + (chassis.position.y - bodyY);
    } else {
      cx = hookWorld.x;
      cy = Math.max(cSize.y / 2, lerp(restOnBedY, hangY, lift));
    }
    if (p >= PHASE.swing[1]) { cx = landed.x; cy = cSize.y / 2; }
    // pendulum: the hanging load lags behind the arm's angular velocity
    const dTheta = theta - prevTheta;
    prevTheta = theta;
    swingVel += (-dTheta * 9 - swingAng * 0.08) - swingVel * 0.12;
    swingAng += swingVel * 0.1;
    const air = !onBed && cy > cSize.y / 2 + 0.02 ? 1 : 0;
    swingAng *= air ? 1 : 0.6;
    cacRoot.position.set(cx, cy, 0);
    cacRoot.rotation.z = THREE.MathUtils.clamp(swingAng, -0.12, 0.12) * air;

    // chains (visible while the arms carry the load)
    const pos = chainGeo.attributes.position as THREE.BufferAttribute;
    const lugX = cSize.x * 0.46, lugY = cy + cSize.y * 0.42;
    const pts = [
      [hookWorld.x, hookWorld.y, armHalfZ, cx - lugX, lugY, cSize.z / 2],
      [hookWorld.x, hookWorld.y, armHalfZ, cx + lugX, lugY, cSize.z / 2],
      [hookWorld.x, hookWorld.y, -armHalfZ, cx - lugX, lugY, -cSize.z / 2],
      [hookWorld.x, hookWorld.y, -armHalfZ, cx + lugX, lugY, -cSize.z / 2],
    ];
    pts.forEach((q, i) => { pos.setXYZ(i * 2, q[0], q[1], q[2]); pos.setXYZ(i * 2 + 1, q[3], q[4], q[5]); });
    pos.needsUpdate = true;
    const chained = p > PHASE.swing[0] - 0.02 && p < PHASE.legsUp[0];
    chains.visible = chained;

    // vaga: visible until the caçamba occupies it
    vaga.visible = p < PHASE.swing[1] + 0.02;

    // --- camera (+ pointer breathing)
    const svcCam = svcOn();
    if (fin) cameraFinal(state.f); else if (night) cameraNight(state.h, state.b); else if (svcCam) cameraSvc(state.s); else cameraFor(p);
    // finale: still while the photos start where the DOM's were, breathing once the crane move is under way;
    // night: still once square in front of the shop (the notice and the padlock are laid over it)
    const breathe = svcCam ? 0.35 * smooth(range(state.s, 0, 0.08)) : fin ? range(state.f, FIN.crane[0], FIN.crane[1]) : night ? 1 - range(state.h, NIGHT.rule[0], NIGHT.rule[1] - 0.04) : 1 - range(p, PHASE.push[0], PHASE.push[0] + 0.1);
    camPos.x += (mx * 1.6 + Math.sin(t * 0.25) * 0.25) * breathe;
    camPos.y += (-my * 0.8 + Math.sin(t * 0.33) * 0.1) * breathe;
    if (far && !svcCam) diferencial(state.d);
    camera.position.copy(camPos);
    camera.up.copy(fin ? camUp : UP);
    camera.lookAt(camLook);
    const dive = far || fin || night ? 0 : range(p, PHASE.push[0], 1);
    camera.near = lerp(0.5, 0.03, dive);
    camera.updateProjectionMatrix();
    const po = far || fin || night ? 0 : smooth(range(p, 0.962, 0.978)); // only once the side fills the frame: a color wash, not a shape
    (portal.material as THREE.MeshBasicMaterial).opacity = po;
    portal.visible = po > 0.001;
    sunTarget.position.set(camLook.x, 0, 0);
    sun.position.set(camLook.x - 8, 16, lerp(10, -10, orbit)); // the light comes round with the camera
    if (svcCam) {
      // the days at the house: the sun goes round (a little dimmer at the low end of each turn)
      const a = sv.days * SVC.days_n * Math.PI * 2;
      const on = sv.days > 0 && sv.days < 1 ? 1 : 0;
      sun.position.set(camLook.x + lerp(-8, Math.cos(a) * 13, on), lerp(16, 11 + Math.sin(a) * 5, on), lerp(10, Math.sin(a) * 12 + 2, on));
      sun.intensity = lerp(2.6, 2.6 * (0.6 + 0.4 * Math.max(0, Math.sin(a))), on);
    } else sun.intensity = 2.6;
  }

  function resize(w: number, h: number) {
    aspect = w / h;
    viewH = h; viewW = w;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    if (carga) { offMemo = ''; cargaOffset(smooth(state.sort)); }
  }

  function render() {
    if (night && shop) {
      const h = state.h;
      state.enter = smooth(range(state.b, BUILD.truck[0], BUILD.truck[1])); // on the street being laid
      state.p = P_DELIVERED * range(h, NIGHT.deliver[0], NIGHT.deliver[1]);
      const k = smooth(range(h, NIGHT.dusk[0], NIGHT.dusk[1]));
      sun.intensity = lerp(2.6, 0.5, k); // moonlight
      sun.color.setRGB(lerp(1, 0.55, k), lerp(0.965, 0.66, k), lerp(0.92, 1, k));
      hemi.intensity = lerp(0.6, 0.38, k);
      hemi.color.setRGB(lerp(1, 0.45, k), lerp(1, 0.52, k), lerp(1, 0.75, k));
      scene.environmentIntensity = lerp(0.45, 0.16, k);
      heads.forEach((l) => { l.intensity = k * 130; });
      // hazard lights: blinking while it waits and delivers (stopped)
      const stopped = state.enter > 0.995 && state.p < PHASE.drive[0];
      const on = stopped && Math.sin(state.t * 7.5) > 0;
      hazards.forEach((m) => (m.material as THREE.MeshBasicMaterial).color.setRGB(on ? 1 : 0.25, on ? 0.55 : 0.12, on ? 0.12 : 0.03));
      const door = smooth(range(h, NIGHT.close[0], NIGHT.close[1] - 0.035));
      const jolt = door >= 1 && doorWas < 1 ? 1 : 0;
      doorWas = door;
      shop.set({
        door, night: k, inside: k * (1 - smooth(range(h, NIGHT.close[0] + 0.03, NIGHT.close[1]))),
        flip: state.flip, hour: state.hour, minute: state.minute, t: state.t, jolt, build: state.b,
      });
    }
    if (fin) {
      state.p = P_DELIVERED * range(state.f, FIN.deliver[0], FIN.deliver[1]);
      state.enter = 1;
    }
    const svcNow = svcOn();
    if (svcNow) svcStep(state.s);
    else if (far && city) { city.set({ offset: city.O.start, roadL: 0, roadR: 0, house: 0, yard: 0, pile: 0 }); truck.visible = true; if (fillMesh) fillMesh.visible = false; if (bits) bits.visible = false; cacRoot.rotation.set(0, 0, 0); }
    if (svcNow !== shadowWide) {
      // the scale model is wide: a wider sun shadow while it is on
      shadowWide = svcNow;
      const e = svcNow ? 26 : 14;
      sun.shadow.camera.left = -e; sun.shadow.camera.right = e; sun.shadow.camera.top = svcNow ? 20 : 10; sun.shadow.camera.bottom = svcNow ? -20 : -10;
      sun.shadow.camera.updateProjectionMatrix();
    }
    if (carga) updateCarga(); else update();
    if (svcNow) svcAfter(state.s);
    if (night && state.b < BUILD.walk[1]) vaga.visible = false; // the bay is painted once the sidewalk is laid
    if (photos) photos.update(photos.wins.map(([a, b]) => range(state.f, a, b)));
    if (veil) {
      const o = 1 - smooth(range(state.f, 0.004, 0.04)); // gone before the first photo goes behind it
      veil.visible = o > 0.002;
      if (veil.visible) {
        const d = FIN_DEPTH() + 0.6; // just behind the photos' start plane
        const hh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.2;
        veil.position.copy(camera.position).addScaledVector(camera.getWorldDirection(tmpA), d);
        veil.quaternion.copy(camera.quaternion);
        veil.scale.set(hh * aspect, hh, 1);
        (veil.material as THREE.MeshBasicMaterial).opacity = o;
      }
    }
    renderer.render(scene, camera);
  }

  const v = new THREE.Vector3();
  /** Project a world point to CSS pixels in the canvas box. */
  function project(x: number, y: number, z: number, w: number, h: number) {
    v.set(x, y, z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, z: v.z };
  }
  /** Carga: the loaded caçamba's rim, its four top corners on the screen (front left/right, back left/right). */
  function cargaRim(w: number, h: number) {
    const c = cacRoot.position, X = cSize.x / 2, Y = c.y + cSize.y / 2, Z = cSize.z / 2;
    return { fl: project(c.x - X, Y, Z, w, h), fr: project(c.x + X, Y, Z, w, h), bl: project(c.x - X, Y, -Z, w, h), br: project(c.x + X, Y, -Z, w, h) };
  }
  /** The landed caçamba's screen rect (for the DOM annotations and the blue takeover). */
  function cacambaRect(w: number, h: number) {
    const xs: number[] = [], ys: number[] = [];
    const c = cacRoot.position;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) {
      const q = project(c.x + (dx * cSize.x) / 2, c.y + (dy * cSize.y) / 2, (dz * cSize.z) / 2, w, h);
      xs.push(q.x); ys.push(q.y);
    }
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  }

  function dispose() {
    load?.dispose();
    renderer.dispose();
    pmrem.dispose();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        (x as THREE.MeshStandardMaterial).map?.dispose();
        x.dispose();
      }
    });
  }

  /** Finale handoff: put the camera in its top pose and build the photo cards from the DOM's. */
  function finHandoff(sources: Parameters<NonNullable<typeof photos>['build']>[0], w: number, h: number) {
    if (!photos) return;
    topPose(camPos, camLook, camUp);
    camera.position.copy(camPos);
    camera.up.copy(camUp);
    camera.lookAt(camLook);
    camera.updateMatrixWorld(true);
    photos.build(sources, camera, FIN_DEPTH(), w, h);
    photos.wins.splice(0, photos.wins.length, ...sources.map((_, i) => FIN.cards(i)));
    // compile the lit cards' shaders (and their shadow pass) now, not on the first frame of the fall: one
    // throwaway render, overwritten by the real one in the same frame
    photos.update(sources.map(() => 0));
    photos.useLit(true);
    renderer.render(scene, camera);
    photos.useLit(false);
  }
  /** The near side's painted number on the screen (finale: the call target over it). */
  function sideNumberRect(w: number, h: number) {
    const c = cacRoot.position, H = cSize.y, Z = cSize.z / 2;
    const a = project(c.x - 1.2, c.y + H / 2 - 0.72, Z, w, h), b = project(c.x + 1.2, c.y + H / 2 - 1.08, Z, w, h);
    return { left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) };
  }

  /**
   * Finale: compile every shader (the truck's and both of the photo cards' materials, with a stand-in card) in
   * parallel, then one throwaway render to upload the textures and build the shadow pass, all before the
   * handoff (the section is still clipped away), so the first frame of the scene does not stall the page.
   */
  async function warm() {
    if (night) {
      // compile the night's shaders in parallel and upload its textures, before the section shows
      camera.position.set(0, 3, 16); camera.lookAt(0, 2, -3); camera.updateMatrixWorld(true);
      shop?.set({ door: 0.5, inside: 1, night: 1, flip: 0, hour: 19.5, minute: 30, t: 0, jolt: 0, build: 1 });
      try { await renderer.compileAsync(scene, camera); } catch { /* compiled on the first render */ }
      await breathe();
      renderer.render(scene, camera);
      return;
    }
    if (!fin) return;
    const c = document.createElement('canvas'); c.width = c.height = 4;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const lit = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(0xffffff), color: new THREE.Color(0x000000), roughness: 0.62, metalness: 0, side: THREE.DoubleSide, toneMapped: false, envMapIntensity: 0 });
    const flat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lit), b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat);
    a.castShadow = b.castShadow = true;
    a.position.set(carryX, restOnBedY, 0); b.position.copy(a.position);
    scene.add(a, b);
    topPose(camPos, camLook, camUp);
    camera.position.copy(camPos); camera.up.copy(camUp); camera.lookAt(camLook); camera.updateMatrixWorld(true);
    try { await renderer.compileAsync(scene, camera); } catch { /* the render below compiles what is left */ }
    await new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 200)));
    renderer.render(scene, camera);
    scene.remove(a, b);
    a.geometry.dispose(); b.geometry.dispose(); lit.dispose(); flat.dispose(); tex.dispose();
  }

  /** Night: a world point as seen from the final (square, still) camera: CSS px, and px per meter there. */
  function projectFinal(pt: THREE.Vector3, w: number, h: number) {
    const cam = camera.clone();
    const look = new THREE.Vector3(), pos = new THREE.Vector3();
    nightFinal(look, pos);
    cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look); cam.updateMatrixWorld(true);
    const a = pt.clone().project(cam), b = pt.clone().add(new THREE.Vector3(1, 0, 0)).project(cam);
    return { x: (a.x * 0.5 + 0.5) * w, y: (-a.y * 0.5 + 0.5) * h, pxPerM: Math.abs((b.x - a.x) * 0.5 * w) };
  }
  /** Night: the notice's quad on the door (TL, TR, BR, BL), with the camera as it is now. */
  function noticeQuad(w: number, h: number) {
    if (!shop) return null;
    const { c, w: nw, h: nh } = shop.notice;
    return [project(c.x - nw / 2, c.y + nh / 2, c.z, w, h), project(c.x + nw / 2, c.y + nh / 2, c.z, w, h), project(c.x + nw / 2, c.y - nh / 2, c.z, w, h), project(c.x - nw / 2, c.y - nh / 2, c.z, w, h)];
  }

  /** Night: the rule's poster on the left wall (TL, TR, BR, BL), with the camera as it is now. */
  function wallQuad(w: number, h: number) {
    if (!shop) return null;
    const { c, w: nw, h: nh } = shop.wall;
    return [project(c.x - nw / 2, c.y + nh / 2, c.z, w, h), project(c.x + nw / 2, c.y + nh / 2, c.z, w, h), project(c.x + nw / 2, c.y - nh / 2, c.z, w, h), project(c.x - nw / 2, c.y - nh / 2, c.z, w, h)];
  }

  /** Night: the free part of the screen for the shop's frames (fractions of the canvas); wall: the poster too. */
  function setFrame(f: { l: number; t: number; r: number; b: number }, wall = false) { frame = f; wallOn = wall; }

  return { state, render, resize, project, cargaRim, cacambaRect, farLayout, dispose, landed, cSize, finHandoff, sideNumberRect, warm, shop, projectFinal, noticeQuad, wallQuad, setFrame, loadServices };
}

export type TruckScene = Awaited<ReturnType<typeof createTruckScene>>;
