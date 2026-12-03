// The JM poliguindaste, assembled from six Meshy parts, and the delivery it performs.
// World units are meters. The truck faces -X (cab on the left, like the real JM photos).
// One input drives everything: state.p (0 → 1, scroll) plus idle terms (time, pointer).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { paintCacamba, paintFarSide } from './paint';
import { createLoad } from './load';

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
  enter: number; // intro drive-in 0..1
  d: number; // Diferencial: the far side being painted 0..1 (after p = 1)
  t: number; // seconds (idle)
  mx: number; // pointer -0.5..0.5 (lagged)
  my: number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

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

export async function createTruckScene(canvas: HTMLCanvasElement, opts: { mobile: boolean; base: string; mode?: 'hero' | 'carga'; far?: { phone: string; titles: string[] } }) {
  const carga = opts.mode === 'carga';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, opts.mobile || opts.mode === 'carga' ? 1.5 : 1.75));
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
  const shadowRes = opts.mobile ? 1024 : opts.mode === 'carga' ? 1536 : 2048;
  sun.shadow.mapSize.set(shadowRes, shadowRes);
  sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 50;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 6;
  const sunTarget = new THREE.Object3D();
  scene.add(sun, sunTarget);
  sun.target = sunTarget;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8780, 0.6));

  // ground: only receives the shadow; the page color shows through
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 60), new THREE.ShadowMaterial({ color: 0x141517, opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- load parts ----------
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const names = ['body', 'arms', 'leg', 'wheel', 'dual', 'cacamba'] as const;
  const loaded = await Promise.all(names.map((n) => loader.loadAsync(`${opts.base}models/${n}.glb`)));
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

  const state: SceneState = { p: 0, q: 0, enter: 1, d: 0, t: 0, mx: 0, my: 0 };

  // ---------- carga mode: the truck collects the three accepted materials ----------
  // stops along the street (truck x), the waves of material, and the camera for each stop
  const CARGA = {
    stops: [0, -9.5, -19],
    waves: [[0.08, 0.28], [0.4, 0.58], [0.7, 0.86]] as [number, number][],
    drives: [[0.3, 0.38], [0.6, 0.68]] as [number, number][],
    exit: [0.88, 0.98] as [number, number],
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
    const { q, enter, t, mx, my } = state;
    const io = (r: [number, number]) => inOut(range(q, r[0], r[1]));
    const [s0, s1, s2] = CARGA.stops;
    const drove = s0 + (s1 - s0) * io(CARGA.drives[0]) + (s2 - s1) * io(CARGA.drives[1]) + (-62 - s2) * io(CARGA.exit);
    truck.position.x = drove + (1 - enter) * 34;
    for (const w of wheels) w.rotation.z = truck.position.x / rWheel;

    // the load, and the springs sitting lower as it grows; a pitch when pulling away and braking
    const fill = load!.update(q);
    const moving = [CARGA.drives[0], CARGA.drives[1], CARGA.exit].reduce((a, r) => a + Math.sin(range(q, r[0], r[1]) * Math.PI), 0);
    const idleShake = Math.sin(t * 31) * 0.0012 + Math.sin(t * 17.3) * 0.0008;
    chassis.position.y = bodyY - fill * 0.05 + idleShake;
    chassis.rotation.z = -moving * 0.006 + (enter < 1 ? Math.sin(enter * Math.PI) * 0.006 : 0);
    for (const l of legs) l.position.y = legUpY;
    armPivot.rotation.z = RIG.thetaTransport;
    cacRoot.position.set(truck.position.x + carryX, restOnBedY + (chassis.position.y - bodyY), 0);
    cacRoot.rotation.z = 0;

    // camera: follows the truck between stops, a different angle at each; stays when it leaves
    const lookX = Math.min(s0, Math.max(s2, drove)) + carryX * (opts.mobile ? 0.3 : 0.7);
    const K = [
      new THREE.Vector3(-9, 4.6, 15),
      new THREE.Vector3(-7.5, 7.6, 11),
      new THREE.Vector3(8, 9, 13.5),
      new THREE.Vector3(-2.5, 12.5, 11),
      new THREE.Vector3(-5, 5.2, 16),
    ];
    const ks = [[0, 0.1], [0.3, 0.4], [0.6, 0.7], [0.86, 0.95]];
    const off = K[0].clone();
    ks.forEach((r, i) => off.lerp(K[i + 1], smooth(range(q, r[0], r[1]))));
    const fit = opts.mobile ? 2.45 : Math.max(1.38, 2.1 / aspect);
    camLook.set(lookX, 1.7, 0);
    camPos.copy(off).multiplyScalar(fit).add(camLook);
    camPos.x += mx * 1.4 + Math.sin(t * 0.25) * 0.25;
    camPos.y += -my * 0.7 + Math.sin(t * 0.33) * 0.1;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    sunTarget.position.set(camLook.x, 0, 0);
    sun.position.set(camLook.x - 8, 16, 10);
  }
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
  let viewH = 900;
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
    cameraFor(p);
    const breathe = 1 - range(p, PHASE.push[0], PHASE.push[0] + 0.1);
    camPos.x += (mx * 1.6 + Math.sin(t * 0.25) * 0.25) * breathe;
    camPos.y += (-my * 0.8 + Math.sin(t * 0.33) * 0.1) * breathe;
    if (far) diferencial(state.d);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    const dive = far ? 0 : range(p, PHASE.push[0], 1);
    camera.near = lerp(0.5, 0.03, dive);
    camera.updateProjectionMatrix();
    const po = far ? 0 : smooth(range(p, 0.962, 0.978)); // only once the side fills the frame: a color wash, not a shape
    (portal.material as THREE.MeshBasicMaterial).opacity = po;
    portal.visible = po > 0.001;
    sunTarget.position.set(camLook.x, 0, 0);
    sun.position.set(camLook.x - 8, 16, lerp(10, -10, orbit)); // the light comes round with the camera
  }

  function resize(w: number, h: number) {
    aspect = w / h;
    viewH = h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    // carga: the truck sits right of the text column on desktop, high above the text on phones
    if (carga) camera.setViewOffset(w, h, opts.mobile ? 0 : -w * 0.2, opts.mobile ? h * 0.12 : 0, w, h);
    camera.updateProjectionMatrix();
  }

  function render() {
    if (carga) updateCarga(); else update();
    renderer.render(scene, camera);
  }

  const v = new THREE.Vector3();
  /** Project a world point to CSS pixels in the canvas box. */
  function project(x: number, y: number, z: number, w: number, h: number) {
    v.set(x, y, z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, z: v.z };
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

  return { state, render, resize, project, cacambaRect, farLayout, dispose, landed, cSize };
}

export type TruckScene = Awaited<ReturnType<typeof createTruckScene>>;
