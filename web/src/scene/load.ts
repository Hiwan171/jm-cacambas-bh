// The load: the three accepted materials falling into the caçamba, one wave each.
// Scroll-driven (not simulated): every piece has its own fall window, so scrolling back
// lifts it out again. Pieces live in the caçamba's local space and ride with the truck.
import * as THREE from 'three';

type Kind = {
  geo: THREE.BufferGeometry;
  colors: string[];
  count: number;
  scale: [number, number];
  lie: 'branch' | 'plank' | 'brick' | 'free';
  squash?: [number, number, number];
};

type Piece = { pos: THREE.Vector3; rest: THREE.Euler; spin: THREE.Vector3; s: number; sq: THREE.Vector3; start: number; dur: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function createLoad(root: THREE.Object3D, size: THREE.Vector3, waves: [number, number][]) {
  const L = size.x, H = size.y, W = size.z;
  const floor = -H / 2 + 0.16;
  const rim = H / 2 - 0.04;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

  const WAVES: Kind[][] = [
    [ // poda e capina: branches and leaf clumps
      { geo: new THREE.CylinderGeometry(0.02, 0.032, 0.95, 5), colors: ['#6b4a2b', '#5d4426', '#7a5a36'], count: 40, scale: [0.6, 1.3], lie: 'branch' },
      { geo: new THREE.IcosahedronGeometry(0.14, 0), colors: ['#4f7a2a', '#3f6b25', '#6b8f35', '#587d2c', '#7a9a3a'], count: 90, scale: [0.7, 1.5], lie: 'free', squash: [1.5, 0.45, 1.1] },
    ],
    [ // madeira: boards
      { geo: new THREE.BoxGeometry(0.95, 0.035, 0.13), colors: ['#c9935a', '#b98048', '#d8a66c', '#a8743f'], count: 60, scale: [0.6, 1.2], lie: 'plank' },
    ],
    [ // entulho: bricks and concrete
      { geo: new THREE.BoxGeometry(0.22, 0.07, 0.105), colors: ['#b4513a', '#a24631', '#c4614a', '#9c4a36'], count: 120, scale: [0.85, 1.2], lie: 'brick' },
      { geo: new THREE.DodecahedronGeometry(0.11, 0), colors: ['#9a9890', '#86847e', '#aaa79f', '#77766f'], count: 70, scale: [0.7, 1.9], lie: 'free', squash: [1.25, 0.6, 1] },
    ],
  ];
  const LAYERS: [number, number][] = [[0, 0.38], [0.38, 0.7], [0.7, 1]];

  const group = new THREE.Group();
  root.add(group);
  const sets: { mesh: THREE.InstancedMesh; pieces: Piece[] }[] = [];
  let total = 0;

  WAVES.forEach((kinds, w) => {
    const [a, b] = waves[w];
    const [l0, l1] = LAYERS[w];
    for (const k of kinds) {
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, flatShading: true });
      const mesh = new THREE.InstancedMesh(k.geo, mat, k.count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const c = new THREE.Color();
      const pieces: Piece[] = [];
      for (let i = 0; i < k.count; i++) {
        c.set(pick(k.colors)).offsetHSL(0, 0, (rnd() - 0.5) * 0.06);
        mesh.setColorAt(i, c);
        const f = l0 + (l1 - l0) * rnd();
        let y = floor + (rim - floor) * f;
        const half = (0.36 + 0.1 * f) * L * 0.86; // end walls slope outward as they rise
        const x = (rnd() * 2 - 1) * half;
        const z = (rnd() * 2 - 1) * W * 0.34;
        if (w === 2) y += (1 - (x / half) ** 2) * 0.22 * rnd(); // heaped rubble
        const rest = new THREE.Euler();
        if (k.lie === 'branch') rest.set(rnd() * 0.5, rnd() * Math.PI * 2, Math.PI / 2 + (rnd() - 0.5) * 0.6, 'YXZ');
        else if (k.lie === 'plank') rest.set((rnd() - 0.5) * 0.35, rnd() * Math.PI, (rnd() - 0.5) * 0.35, 'YXZ');
        else if (k.lie === 'brick') rest.set((rnd() - 0.5) * 0.7, rnd() * Math.PI, (rnd() - 0.5) * 0.7, 'YXZ');
        else rest.set((rnd() - 0.5) * 0.9, rnd() * 6.3, (rnd() - 0.5) * 0.9);
        const start = a + (b - a) * 0.8 * Math.pow(rnd(), 0.9);
        pieces.push({
          pos: new THREE.Vector3(x, y, z), rest,
          spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(5),
          s: k.scale[0] + (k.scale[1] - k.scale[0]) * rnd(),
          sq: new THREE.Vector3(...(k.squash ?? [1, 1, 1])),
          start, dur: (b - a) * 0.16,
        });
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
      sets.push({ mesh, pieces });
      total += k.count;
    }
  });

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const drop = rim + 6.5; // released well above the frame
  let lastQ = -1, landed = 0;

  /** Place every piece for scroll progress q; returns how full the caçamba is (0..1). */
  function update(q: number) {
    if (q === lastQ) return landed / total;
    lastQ = q;
    landed = 0;
    for (const { mesh, pieces } of sets) {
      pieces.forEach((pc, i) => {
        const f = clamp01((q - pc.start) / pc.dur);
        if (f <= 0) {
          m4.makeScale(0, 0, 0);
        } else {
          const g = clamp01((q - pc.start - pc.dur) / (pc.dur * 0.4)); // settle bounce
          const y = drop - (drop - pc.pos.y) * f * f + (g > 0 && g < 1 ? Math.sin(g * Math.PI) * 0.05 * (1 - g) : 0);
          p.set(pc.pos.x, y, pc.pos.z);
          const r = 1 - f;
          e.set(pc.rest.x + pc.spin.x * r, pc.rest.y + pc.spin.y * r, pc.rest.z + pc.spin.z * r, pc.rest.order);
          q4.setFromEuler(e);
          s.copy(pc.sq).multiplyScalar(pc.s * Math.min(1, f * 6));
          m4.compose(p, q4, s);
          if (f >= 1) landed++;
        }
        mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    return landed / total;
  }

  function dispose() {
    for (const { mesh } of sets) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); }
  }

  return { update, dispose, group };
}
