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
    const noTitle = no.querySelector<HTMLElement>('.mat__title');
    const meta = root.querySelector<HTMLElement>('.mat__meta');
    const mobile = isMobile();

    let scene: TruckScene | null = null;
    let dead = false, visible = false, target = 0, lastLabel = '';
    let w = stage.clientWidth, h = stage.clientHeight;
    const q = { v: 0 }, tl = { v: 0 };
    // each item's row (counted from the bottom) and column, from the layout, for the list's exit
    let order: { row: number; col: number }[] = [], rowsN = 1;
    const measureOrder = () => {
      const tops = [...new Set(items.map((it) => it.offsetTop))].sort((a, b) => b - a);
      rowsN = tops.length;
      order = items.map((it) => ({ row: tops.indexOf(it.offsetTop), col: items.filter((o) => o.offsetTop === it.offsetTop).indexOf(it) }));
    };
    measureOrder();

    // the timeline ends before the --tail (locked scroll the next section may add), so the stage holds its last frame there
    const tail = () => parseFloat(root.style.getPropertyValue('--tail')) || 0;
    // After the 3D Serviços (the hero's scene, motion/hero.ts): this section is pulled up over its last stretch
    // (--over), see-through and pinned, so there is never an empty page between the two: while the recycling
    // yard sinks back into the page underneath, this title comes in, then the truck arrives from the right.
    const prev = root.previousElementSibling as HTMLElement | null;
    const overOn = () => !!prev?.dataset.svc3d;
    const over = () => parseFloat(root.style.getPropertyValue('--over')) || 0;
    const layoutOver = () => {
      if (!overOn()) { root.style.removeProperty('--over'); root.style.marginTop = ''; root.style.background = ''; return; }
      root.style.background = 'transparent'; // the yard sinking underneath shows through (the page under it is the same concreto)
      const sh = stage.offsetHeight || innerHeight, o = Math.round(sh * (mobile ? 0.5 : 0.55));
      root.style.setProperty('--over', `${o}px`);
      root.style.marginTop = `${-(sh + o)}px`;
    };
    layoutOver();
    ScrollTrigger.addEventListener('refreshInit', layoutOver);
    const st = ScrollTrigger.create({
      trigger: root, start: () => `top+=${over()} top`, end: () => `+=${Math.max(1, root.offsetHeight - innerHeight - tail() - over())}`, invalidateOnRefresh: true,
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

    const ro = new ResizeObserver(() => { w = stage.clientWidth; h = stage.clientHeight; scene?.resize(w, h); measureOrder(); });
    ro.observe(stage);

    const tick = (time: number) => {
      if (!visible) return;
      const r = gsap.ticker.deltaRatio();
      q.v += (target - q.v) * (1 - Math.pow(0.84, r));
      if (Math.abs(target - q.v) < 0.0002) q.v = target;
      const Q = q.v;
      {
        const O = over(), tp = root.getBoundingClientRect().top;
        const f = O > 0 ? smooth(range(clamp01(-tp / O), 0.3, 0.62)) : 1;
        const fs = f.toFixed(3);
        if (stage.style.opacity !== fs) stage.style.opacity = fs;
      }
      // the tail (the next section is built over this frame): 0..1, as smoothed as Q
      const T = tail();
      const tt = T > 0 ? clamp01((scrollY - st.end) / T) : 0;
      tl.v += (tt - tl.v) * (1 - Math.pow(0.84, r));
      if (Math.abs(tt - tl.v) < 0.0002) tl.v = tt;
      const L = tl.v;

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
        // leaving: the list goes up and out, bottom row first (rows as laid out: 5 a row on desktop, 2 on phones)
        const o = order[j] || { row: 0, col: 0 };
        const t0 = 0.01 + o.row * (0.12 / Math.max(1, rowsN - 1 || 1)) + o.col * 0.012;
        const x = smooth(range(L, t0, t0 + 0.07));
        it.style.opacity = String(k * (1 - x));
        it.style.transform = `translate3d(0, ${((1 - k) * 18 - x * 26).toFixed(1)}px, 0)`;
        it.style.setProperty('--x', String(k));
      });
      if (noTitle) {
        const x = smooth(range(L, 0.1, 0.22));
        noTitle.style.opacity = String(1 - x);
        noTitle.style.transform = `translate3d(0, ${(-x * 60).toFixed(1)}px, 0)`;
      }
      if (meta) meta.style.opacity = String(1 - smooth(range(L, 0, 0.08)));
      let l = LABELS[0][1];
      for (const [at, s] of LABELS) if (Q >= at) l = s;
      if (l !== lastLabel) { label.textContent = l; lastLabel = l; }
      meter.style.transform = `scaleX(${Q.toFixed(4)})`;

      // the street leaves with the truck: the board gets a clean stage
      canvas.style.opacity = String(1 - range(Q, 0.885, 0.915));
      if (!scene) return;
      // the truck drives in while the stage scrolls into view
      const top = root.getBoundingClientRect().top;
      const O = over();
      scene.state.enter = O > 0 ? smooth(range(clamp01(-top / O), 0.5, 1)) : smooth(clamp01(1 - top / h));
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
      ScrollTrigger.removeEventListener('refreshInit', layoutOver);
      root.style.removeProperty('--over'); root.style.marginTop = ''; root.style.background = ''; stage.style.opacity = '';
      if (noTitle) noTitle.style.cssText = '';
      if (meta) meta.style.cssText = '';
    };
  });
}
