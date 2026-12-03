// Materials: the section locks and one variable (q, scroll through it) drives the 3D truck making
// its three stops, the material cards narrating each one, and the forbidden list closing the scene.
// The truck drives in while the stage scrolls into view (continuing from the services rail).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile } from '../engine';
import { idle } from './idle';
import type { TruckScene } from '../scene/truck';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);

// narration windows (must match CARGA in scene/truck.ts)
const STEPS: [number, number][] = [[0, 0.34], [0.34, 0.64], [0.64, 0.88]];
const LABELS: [number, string][] = [[0, 'Carga 1 de 3'], [0.34, 'Carga 2 de 3'], [0.64, 'Carga 3 de 3'], [0.88, 'A caminho do descarte']];

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export function startCarga() {
  onPage(() => {
    const root = document.querySelector<HTMLElement>('[data-mat]');
    if (!root) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (prefersReducedMotion() || saveData || !webglOK()) return;
    root.dataset.carga = 'on';

    const stage = root.querySelector<HTMLElement>('.mat__stage')!;
    const canvas = root.querySelector<HTMLCanvasElement>('[data-mat-canvas]')!;
    const steps = [...root.querySelectorAll<HTMLElement>('[data-mat-step] figure')];
    const okTitle = root.querySelector<HTMLElement>('[data-mat-title]')!;
    const no = root.querySelector<HTMLElement>('[data-mat-no]')!;
    const items = [...root.querySelectorAll<HTMLElement>('[data-mat-item]')];
    const meter = root.querySelector<HTMLElement>('[data-mat-meter]')!;
    const label = root.querySelector<HTMLElement>('[data-mat-step-label]')!;
    const mobile = isMobile();

    let scene: TruckScene | null = null;
    let dead = false, visible = false, target = 0, lastLabel = '';
    let w = stage.clientWidth, h = stage.clientHeight;
    const q = { v: 0 };

    // the timeline ends before the --tail (locked scroll the next section may add), so the stage holds its last frame there
    const tail = () => parseFloat(root.style.getPropertyValue('--tail')) || 0;
    const st = ScrollTrigger.create({
      trigger: root, start: 'top top', end: () => `+=${Math.max(1, root.offsetHeight - innerHeight - tail())}`, invalidateOnRefresh: true,
      onUpdate: (s) => { target = s.progress; },
    });
    const vis = ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
    const load = () => {
      import('../scene/truck')
        .then((m) => m.createTruckScene(canvas, { mobile, base: import.meta.env.BASE_URL, mode: 'carga' }))
        .then((s) => {
          if (dead) { s.dispose(); return; }
          scene = s;
          scene.resize(w, h);
          canvas.classList.add('is-ready');
        })
        .catch(() => { delete root.dataset.carga; ScrollTrigger.refresh(); });
    };
    const pre = ScrollTrigger.create({ trigger: root, start: 'top bottom+=150%', once: true, onEnter: load });
    ScrollTrigger.refresh();

    const ro = new ResizeObserver(() => { w = stage.clientWidth; h = stage.clientHeight; scene?.resize(w, h); });
    ro.observe(stage);

    const tick = (time: number) => {
      if (!visible) return;
      const r = gsap.ticker.deltaRatio();
      q.v += (target - q.v) * (1 - Math.pow(0.84, r));
      if (Math.abs(target - q.v) < 0.0002) q.v = target;
      const Q = q.v;

      // narration: each material card is lowered in, then carried on down and out
      steps.forEach((el, i) => {
        const [a, b] = STEPS[i];
        const inn = i === 0 ? 1 : smooth(range(Q, a + 0.004, a + 0.04)); // the previous card is gone first
        const out = smooth(range(Q, b - 0.04, b - 0.006));
        const v = inn * (1 - out);
        el.style.opacity = String(v);
        el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
        el.style.transform = `translate3d(0, ${((1 - inn) * -36 + out * 36).toFixed(1)}px, 0)`;
      });
      okTitle.style.opacity = String(1 - range(Q, 0.86, 0.9));
      const n = range(Q, 0.89, 0.93);
      no.style.opacity = String(n);
      no.style.visibility = n > 0.01 ? 'visible' : 'hidden';
      items.forEach((it, j) => {
        const k = smooth(range(Q, 0.9 + j * 0.008, 0.925 + j * 0.008));
        it.style.opacity = String(k);
        it.style.transform = `translate3d(0, ${((1 - k) * 18).toFixed(1)}px, 0)`;
        it.style.setProperty('--x', String(k));
      });
      let l = LABELS[0][1];
      for (const [at, s] of LABELS) if (Q >= at) l = s;
      if (l !== lastLabel) { label.textContent = l; lastLabel = l; }
      meter.style.transform = `scaleX(${Q.toFixed(4)})`;

      // the street leaves with the truck: the board gets a clean stage
      canvas.style.opacity = String(1 - range(Q, 0.885, 0.915));
      if (!scene) return;
      // the truck drives in while the stage scrolls into view
      const top = root.getBoundingClientRect().top;
      scene.state.enter = smooth(clamp01(1 - top / h));
      scene.state.q = Q;
      scene.state.t = time;
      scene.state.mx = idle.x;
      scene.state.my = idle.y;
      scene.render();
    };
    gsap.ticker.add(tick);

    return () => {
      dead = true;
      gsap.ticker.remove(tick);
      ro.disconnect();
      st.kill(); vis.kill(); pre.kill();
      scene?.dispose();
      scene = null;
      delete root.dataset.carga;
      for (const el of [...steps, no, okTitle, ...items, canvas]) { el.style.cssText = ''; }
    };
  });
}
