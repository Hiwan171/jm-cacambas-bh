// The gallery's photos as 3D cards (finale, scene/truck.ts mode 'final'). Each starts exactly where its DOM
// card was on the screen (a quad facing the camera at a fixed depth, the same caçamba cut), then falls,
// tumbling, into the caçamba below and settles on the pile inside it, following it from then on.
import * as THREE from 'three';

export type PhotoSource = {
  image: HTMLImageElement | HTMLCanvasElement; // what to show
  rect: { left: number; top: number; width: number; height: number }; // CSS px in the canvas box at the handoff
  cut: number; // the bottom corners' cut, as a fraction of the width (the gallery's caçamba shape)
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

// a caçamba-cut quad (top edge full, bottom corners cut), UVs across the box
function cutQuad(w: number, h: number, cut: number) {
  const g = new THREE.BufferGeometry();
  const c = cut * w;
  const pos = new Float32Array([
    -w / 2, h / 2, 0, w / 2, h / 2, 0, w / 2 - c, -h / 2, 0, -w / 2 + c, -h / 2, 0,
  ]);
  const uv = new Float32Array([0, 1, 1, 1, 1 - cut, 0, cut, 0]);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex([0, 3, 2, 0, 2, 1]);
  g.computeVertexNormals();
  return g;
}

// the image cover-fitted into the card's box on a canvas of its own (an <img> with a srcset can change
// resolution under the texture: drawn once here, it is fixed)
function coverTexture(src: PhotoSource['image'], aspect: number, renderer: THREE.WebGLRenderer) {
  const iw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const ih = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const cw = Math.min(1024, Math.max(256, Math.round((iw || 512) * 1.5))), ch = Math.round(cw / aspect);
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const ctx = c.getContext('2d')!;
  // cover, by the destination only: with a srcset, naturalWidth is density-corrected while a source rect
  // would be read in the file's own pixels, so the whole image is drawn, scaled and centred
  const ia = iw && ih ? iw / ih : aspect;
  const dw = ia > aspect ? ch * ia : cw, dh = ia > aspect ? ch : cw / ia;
  try { ctx.drawImage(src, (cw - dw) / 2, (ch - dh) / 2, dw, dh); } catch { ctx.fillStyle = '#141517'; ctx.fillRect(0, 0, cw, ch); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

/**
 * `cac` is the caçamba's root (world transform = the caçamba's centre); `size` its bounding box.
 * `win(i)` gives each card's fall window in the driving progress.
 */
export function createPhotos(scene: THREE.Scene, cac: THREE.Object3D, size: THREE.Vector3, renderer: THREE.WebGLRenderer) {
  const group = new THREE.Group();
  scene.add(group);
  type Card = {
    mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; flat: THREE.MeshBasicMaterial;
    startP: THREE.Vector3; startQ: THREE.Quaternion; // world, at the handoff
    endLocal: THREE.Matrix4; // in the caçamba
    axis: THREE.Vector3; spin: number; drift: THREE.Vector3;
  };
  let cards: Card[] = [];
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const endP = new THREE.Vector3(), endQ = new THREE.Quaternion(), tumble = new THREE.Quaternion();
  const ctrl = new THREE.Vector3();

  function clear() {
    for (const c of cards) { c.mesh.geometry.dispose(); c.mat.map?.dispose(); c.mat.dispose(); c.flat.dispose(); group.remove(c.mesh); }
    cards = [];
  }

  /**
   * Build the cards from the DOM at the handoff. The camera must already be in its handoff pose.
   * `depth`: how far in front of the camera the cards are placed (meters); w, h: the canvas box (CSS px).
   */
  function build(sources: PhotoSource[], camera: THREE.PerspectiveCamera, depth: number, w: number, h: number) {
    clear();
    camera.updateMatrixWorld(true);
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const mPerPx = (2 * depth * tanH) / h; // world size of one CSS px at that depth
    const L = size.x, H = size.y, W = size.z;
    // the pile inside: seeded, so it is the same every time
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    sources.forEach((src, i) => {
      const cw = src.rect.width * mPerPx, ch = src.rect.height * mPerPx;
      const mat = new THREE.MeshStandardMaterial({
        map: coverTexture(src.image, src.rect.width / src.rect.height, renderer),
        roughness: 0.62, metalness: 0, side: THREE.DoubleSide, toneMapped: false,
        emissive: new THREE.Color(0xffffff), emissiveIntensity: 1, color: new THREE.Color(0x000000), envMapIntensity: 0,
      });
      mat.emissiveMap = mat.map;
      // on the screen plane: unlit and untoned, exactly the DOM's pixels (a lit material picks up a little
      // specular from the sun even when black); swapped for the lit one as soon as it moves
      const flat = new THREE.MeshBasicMaterial({ map: mat.map, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(cutQuad(cw, ch, src.cut), flat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
      // start: the DOM card's centre, at `depth` in front of the camera, facing it
      const cx = src.rect.left + src.rect.width / 2, cy = src.rect.top + src.rect.height / 2;
      const local = new THREE.Vector3((cx - w / 2) * mPerPx, -(cy - h / 2) * mPerPx, -depth);
      const startP = local.applyMatrix4(camera.matrixWorld);
      const startQ = camera.quaternion.clone();
      // end: lying face up on the pile, a little turned, inside the walls (the floor is shorter than the rim)
      const fit = Math.min(1, (L * 0.62) / cw, (W * 0.72) / ch);
      const x = (rnd() - 0.5) * (L * 0.5 - cw * fit * 0.5), z = (rnd() - 0.5) * Math.max(0, W * 0.4 - ch * fit * 0.4);
      const y = -H / 2 + 0.16 + i * 0.035;
      const yaw = (rnd() - 0.5) * 0.9;
      const endLocal = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, yaw)),
        new THREE.Vector3(fit, fit, fit),
      );
      const axis = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      cards.push({ mesh, mat, flat, startP, startQ, endLocal, axis, spin: 1.2 + rnd() * 1.4, drift: new THREE.Vector3((rnd() - 0.5) * 2.4, 0, (rnd() - 0.5) * 1.6) });
    });
  }

  /**
   * t per card: 0 = at its DOM place, 1 = on the pile. `lit` 0 → 1: from flat (exactly the DOM pixels)
   * to lit by the scene, as it leaves the screen plane.
   */
  function update(ts: number[]) {
    cac.updateMatrixWorld(true);
    cards.forEach((c, i) => {
      const t = ts[i] ?? 0;
      m4.multiplyMatrices(cac.matrixWorld, c.endLocal).decompose(endP, endQ, s);
      // gravity: slow off the screen plane, fast into the box; a small arc, sideways drift, a tumble
      const g = t * t * (1.6 - 0.6 * t);
      ctrl.copy(c.startP).lerp(endP, 0.35).add(c.drift);
      const a = 1 - g;
      p.set(
        a * a * c.startP.x + 2 * a * g * ctrl.x + g * g * endP.x,
        a * a * c.startP.y + 2 * a * g * ctrl.y + g * g * endP.y,
        a * a * c.startP.z + 2 * a * g * ctrl.z + g * g * endP.z,
      );
      // land: a small bounce at the very end
      const bounce = Math.sin(range(t, 0.9, 1) * Math.PI) * 0.05;
      p.y += bounce;
      q.copy(c.startQ).slerp(endQ, Math.min(1, t * 1.15));
      tumble.setFromAxisAngle(c.axis, Math.sin(Math.min(1, t * 1.1) * Math.PI) * c.spin * 0.6);
      q.multiply(tumble);
      const sc = 1 + (s.x - 1) * Math.min(1, t * 1.2);
      c.mesh.position.copy(p);
      c.mesh.quaternion.copy(q);
      c.mesh.scale.setScalar(sc);
      c.mesh.material = t > 0.004 ? c.mat : c.flat;
      const lit = Math.min(1, t * 2.5);
      c.mat.color.setScalar(lit);
      c.mat.emissiveIntensity = 1 - lit * 0.85;
      c.mat.envMapIntensity = lit * 0.4;
      c.mesh.visible = true;
    });
  }

  function setVisible(v: boolean) { group.visible = v; }
  /** Put every card in its lit (true) or flat material (to warm the lit shaders up before they are needed). */
  function useLit(lit: boolean) { for (const c of cards) c.mesh.material = lit ? c.mat : c.flat; }

  // each card's fall window in the driving progress (set with the cards)
  const wins: [number, number][] = [];
  return { build, update, setVisible, useLit, clear, count: () => cards.length, wins };
}

export type Photos = ReturnType<typeof createPhotos>;
