// Cuidado com golpes (motion/comunicado.ts): two caçambas side by side in the red room. Left, the real one (the
// JM fleet paint); right, a scammer's fake (faded box, crooked paint, a number that is not JM's). Only the
// caçamba model is loaded (no truck). One input drives the entrance (p: scroll), plus idle terms and two
// reactions the checker triggers: the real one is confirmed, or the fake one gets the pasted number sprayed on.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { paintCacamba, paintFake, paintSide } from './paint';
import { loadModel } from './models';
import { modelUrl } from './bytes';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);

export const PAIR = {
  drop: [[0.02, 0.1], [0.08, 0.16]] as [number, number][], // real, then fake: lowered in
  len: 3.4, // caçamba length (m), as in the truck scene
  gap: 1.5, // between them (m)
};

// hand the main thread back between the heavy steps (parse, paint, decals), so building never blocks a frame long
const breathe = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 300 }) : setTimeout(r, 16)));

export async function createPairScene(canvas: HTMLCanvasElement, opts: { mobile: boolean; base: string }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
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
  const camera = new THREE.PerspectiveCamera(opts.mobile ? 30 : 22, 1, 0.5, 200);

  // the alarm room: a warm key from the front left, the shadows dark on the red floor
  const sun = new THREE.DirectionalLight(0xfff3e6, 2.4);
  sun.position.set(-6, 12, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(opts.mobile ? 1024 : 1536, opts.mobile ? 1024 : 1536);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 40 });
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 6;
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x6a2018, 0.7));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ color: 0x2a0503, opacity: 0.45 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  void loader;
  const gltf = await loadModel(modelUrl(opts.base, 'cacamba'));
  await breathe();
  const src = gltf.scene;
  src.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const box = new THREE.Box3().setFromObject(src);
  const raw = box.getSize(new THREE.Vector3());
  const s = PAIR.len / raw.x;
  const size = raw.clone().multiplyScalar(s);
  const make = () => {
    const c = src.clone(true);
    c.position.sub(box.getCenter(new THREE.Vector3()));
    const inner = new THREE.Group(); inner.add(c); inner.scale.setScalar(s);
    const root = new THREE.Group(); root.add(inner);
    return root;
  };
  // painted while at the origin (decals are projected in world space)
  const real = make();
  scene.add(real);
  real.add(await paintCacamba(real, size, renderer));
  await breathe();
  const fake = make();
  // the fake: the same box, faded and rusty (its own materials)
  fake.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    // not the fleet's blue: a rusty orange box (the fleet texture dropped, its relief kept)
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    mat.map = null;
    mat.color = new THREE.Color(0xb4582a);
    mat.roughness = Math.min(1, (mat.roughness ?? 0.6) + 0.2);
    mat.needsUpdate = true;
    m.material = mat;
  });
  scene.add(fake);
  await breathe();
  const fakePaint = await paintFake(fake, size, renderer);
  await breathe();
  fake.add(fakePaint.group);

  // desktop: side by side; phones: staggered in depth (the real one behind on the left, the fake one in front on
  // the right) so each can be big on a narrow screen
  const xReal = opts.mobile ? -1.45 : -(PAIR.len + PAIR.gap) / 2, xFake = opts.mobile ? 1.35 : (PAIR.len + PAIR.gap) / 2;
  const zReal = opts.mobile ? -2.4 : 0, zFake = opts.mobile ? 1.1 : 0;
  // p: the entrance; lift: the fake one hoisted out (moment 3); orbit: the camera round to the real one's other side
  const state = { p: 0, lift: 0, orbit: 0, t: 0, mx: 0, my: 0 };
  const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const look = new THREE.Vector3(), pos = new THREE.Vector3(), dir = new THREE.Vector3();
  // the free bands of the screen (fractions of its height), set by the page (motion/comunicado.ts)
  const band1 = { top: 0.38, bottom: 0.78 }, band3 = { top: 0.22, bottom: 0.86 };
  let viewW = 1, viewH = 1, lastOff = NaN;
  // reactions (0 → 1 → decays): the real one confirmed (a little hop), the fake one hit (a shake)
  const react = { real: 0, fake: 0 };
  let aspect = 1;

  function render() {
    const { p, t, mx, my } = state;
    // lowered in on chains from above, a small bounce on landing
    const place = (o: THREE.Object3D, x: number, z: number, [a, b]: [number, number]) => {
      const u = range(p, a, b);
      const fall = 1 - smooth(Math.min(1, u * 1.08));
      const land = Math.sin(range(u, 0.86, 1) * Math.PI) * 0.06;
      o.position.set(x, size.y / 2 + fall * 7 + land, z);
      o.rotation.z = fall * 0.12 * (x < 0 ? 1 : -1);
      o.visible = u > 0;
    };
    place(real, xReal, zReal, PAIR.drop[0]);
    place(fake, xFake, zFake, PAIR.drop[1]);
    // reactions
    real.position.y += Math.sin(react.real * Math.PI) * 0.18;
    fake.position.x += Math.sin(react.fake * Math.PI * 6) * 0.05 * react.fake;
    fake.rotation.z += Math.sin(react.fake * Math.PI * 5) * 0.02 * react.fake;

    // the fake one hoisted up and out (moment 3), swinging a little
    if (state.lift > 0) {
      const l = inOut(state.lift);
      fake.position.y += l * 11;
      fake.rotation.z += Math.sin(l * Math.PI) * 0.12;
      fake.visible = l < 0.999;
    }

    // CAMERA, adaptive: the page tells the scene which band of the screen is free (between ATENÇÃO and the
    // checker in moment 1; between the title and the tape in moment 3) and the camera fits its subject into
    // that band, with air, at any width and height: distance from the band's height and the screen's width,
    // the band's centre reached with a vertical view offset.
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const o = inOut(state.orbit);
    // moment 1: both caçambas (their tags hang under them: room kept)
    const pairW = (xFake - xReal) + size.x + (opts.mobile ? 1.5 : 0.6); // phones: the front one looks bigger (perspective)
    const pairH = size.y * (opts.mobile ? 2.4 : 1.75);
    const b1 = (band1.bottom - band1.top) * viewH;
    const d1 = Math.max((pairH * viewH) / (2 * tanV * Math.max(80, b1)), pairW / (2 * tanV * aspect * 0.9));
    const zMid = (zReal + zFake) / 2;
    look.set((xReal + xFake) / 2, size.y * 0.5, zMid);
    dir.set(-2.2 + mx * 1.2 + Math.sin(t * 0.2) * 0.2, 2.4 - my * 0.5, 19).normalize();
    pos.copy(look).addScaledVector(dir, d1);
    let centre = (band1.top + band1.bottom) / 2;
    // moment 3: round the real one's left end to its plain far side (−Z), square on, fitted to its band
    if (o > 0) {
      const c = new THREE.Vector3(real.position.x, size.y * 0.5, real.position.z);
      const rel = pos.clone().sub(c);
      const r0 = Math.hypot(rel.x, rel.z), th0 = Math.atan2(rel.z, rel.x);
      const th1 = (3 * Math.PI) / 2; // −Z, reached going round by −X (away from where the fake one was)
      const b3 = (band3.bottom - band3.top) * viewH;
      const d3 = Math.max((size.y * 1.12 * viewH) / (2 * tanV * Math.max(80, b3)), size.x / (2 * tanV * aspect * (opts.mobile ? 0.86 : 0.8)));
      const r1 = size.z / 2 + d3;
      const th = th0 + ((th1 - th0 + Math.PI * 2) % (Math.PI * 2)) * o;
      const r = r0 + (r1 - r0) * o;
      pos.set(c.x + r * Math.cos(th), c.y + (rel.y - 0.25) * (1 - o) + 0.25 + (mx * 0.4) * o, c.z + r * Math.sin(th));
      look.lerp(new THREE.Vector3(c.x, size.y * 0.5, c.z - size.z / 2), o);
      centre += ((band3.top + band3.bottom) / 2 - centre) * o;
    }
    // the look point lands on the band's centre
    const offY = Math.round((0.5 - centre) * viewH);
    if (offY !== lastOff) { lastOff = offY; camera.setViewOffset(viewW, viewH, 0, offY, viewW, viewH); camera.updateProjectionMatrix(); }
    camera.position.copy(pos);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  function resize(w: number, h: number) {
    aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    viewW = w; viewH = h; lastOff = NaN;
    camera.setViewOffset(w, h, 0, 0, w, h);
    camera.updateProjectionMatrix();
  }

  const v = new THREE.Vector3();
  const project = (x: number, y: number, z: number, w: number, h: number) => {
    v.set(x, y, z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
  };
  /** A caçamba's screen box (for the tapes, the labels and the stamp). */
  function rect(which: 'real' | 'fake', w: number, h: number) {
    const o = which === 'real' ? real : fake;
    const xs: number[] = [], ys: number[] = [];
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) {
      const q = project(o.position.x + (dx * size.x) / 2, o.position.y + (dy * size.y) / 2, o.position.z + (dz * size.z) / 2, w, h);
      xs.push(q.x); ys.push(q.y);
    }
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  }

  /** The real one's far side (−Z), its flat panel, as four screen points: top-left, top-right, bottom-right,
   *  bottom-left as seen from behind (screen-left is world +X there). */
  function farQuad(w: number, h: number) {
    const c = real.position, X = size.x * 0.37, z = c.z - size.z / 2 - 0.02;
    const yt = c.y + size.y * 0.36, yb = c.y - size.y * 0.3;
    return [project(c.x + X, yt, z, w, h), project(c.x - X, yt, z, w, h), project(c.x - X, yb, z, w, h), project(c.x + X, yb, z, w, h)];
  }

  /** Paint the real one's far side (decal: it has to be projected with the caçamba at the origin). */
  async function paintFar(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
    const p0 = real.position.clone(), r0 = real.rotation.clone();
    real.position.set(0, 0, 0); real.rotation.set(0, 0, 0);
    real.updateMatrixWorld(true);
    const g = await paintSide(real, size, renderer, draw);
    real.position.copy(p0); real.rotation.copy(r0);
    real.add(g);
  }

  async function warm() {
    real.visible = fake.visible = true;
    camera.position.set(0, 3, 19); camera.lookAt(0, 0.8, 0);
    try { await renderer.compileAsync(scene, camera); } catch { /* compiled on the first render */ }
    renderer.render(scene, camera);
  }

  function dispose() {
    renderer.dispose();
    pmrem.dispose();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }
    });
  }

  /** The free bands (px from the top of the stage): moment 1 and moment 3. */
  function setBands(a: { top: number; bottom: number }, b: { top: number; bottom: number }) {
    band1.top = a.top / viewH; band1.bottom = a.bottom / viewH;
    band3.top = b.top / viewH; band3.bottom = b.bottom / viewH;
  }

  return { state, react, render, resize, rect, farQuad, paintFar, setBands, warm, dispose, setFakeNumber: fakePaint.setNumber, sprayFake: fakePaint.spray };
}

export type PairScene = Awaited<ReturnType<typeof createPairScene>>;
