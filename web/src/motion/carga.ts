// Materials: the section locks and one variable (Q, scroll through it) drives the 3D truck making
// its three stops (the scene's own q runs over the first SPLIT of it), the material cards narrating each one, and then
// the sorting (F): the camera squares up on the loaded caçamba, each forbidden item falls onto its rim, is stamped and
// thrown back out onto the street in front of the truck. The truck leaves only as the next section is built over the
// frame (the tail): it is the one that drives into the Zona Hipercentral.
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
const LABELS: [number, string][] = [[0, 'Carga 1 de 3'], [0.34, 'Carga 2 de 3'], [0.64, 'Carga 3 de 3'], [0.88, 'Triagem']];
// the truck's scene runs over Q 0 → SPLIT (its q 0 → 1); the sorting runs over Q SORT → 1, from the moment the truck
// has left (q 0.9), so about 1.1 screens on desktop, 1 on phones (CSS .mat[data-carga])
const SPLIT = 0.8, SORT = 0.72;
// the sorting, in F (0..1): each item is pulled up out of the load (RISE: it comes from behind the caçamba's near
// wall), is stamped at the top (HANG) and thrown out onto the street (BOUNCE)
const ITEM0 = 0.1, ITEM_STEP = 0.06, RISE = 0.05, HANG = 0.012, BOUNCE = 0.1;
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
// a fixed pseudo-random in -1..1 per item (the throws are the same at every visit and every scroll back)
const jit = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };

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
    // the sorting's geometry (px in the board, .mat__no): where along the caçamba each item comes out of the load (u;
    // the caçamba's rim is read from the 3D scene every frame), where it lands on the street (two rows of five in front
    // of the truck on desktop, two columns under it on phones), its turns
    type Throw = { w: number; h: number; u: number; x2: number; y2: number; r1: number; r2: number; arc: number };
    let throws: Throw[] = [];
    let bx = 0, by = 0, BW = 1, BH = 1, ceil = -1e4; // the board in the stage; the title's foot (no arc goes over it)
    const binJolt = { v: 0 };
    const measureThrows = () => {
      const nb = no.getBoundingClientRect(), sb = stage.getBoundingClientRect(); // a difference: right at any scroll
      bx = nb.left - sb.left; by = nb.top - sb.top;
      const W = no.clientWidth, H = no.clientHeight;
      BW = W; BH = H;
      ceil = noTitle ? noTitle.getBoundingClientRect().bottom - nb.top + 10 : -1e4;
      throws = items.map((it, i) => {
        const w = it.offsetWidth, h = it.offsetHeight;
        let x2: number, y2: number;
        if (mobile) {
          const col = i % 2, row = Math.floor(i / 2), top = H * 0.5, rowH = (H - top) / 5;
          x2 = col ? W / 2 + 6 + Math.abs(jit(i, 3)) * 8 : W / 2 - 6 - w - Math.abs(jit(i, 3)) * 8;
          y2 = top + row * rowH + (rowH - h) / 2 + jit(i, 4) * rowH * 0.1;
        } else {
          // two rows of five on the street, each row spread over the width by the items' own widths (never overlapping)
          const row = i < 5 ? 0 : 1, mates = items.slice(row * 5, row * 5 + 5), col = i - row * 5;
          const ws = mates.map((m) => m.offsetWidth), sum = ws.reduce((a, b) => a + b, 0);
          const span = W * (row ? 0.9 : 0.98), gapX = Math.max(14, (span - sum) / (ws.length - 1));
          const start = (W - (sum + gapX * (ws.length - 1))) / 2 + (row ? W * 0.02 : 0);
          x2 = start + ws.slice(0, col).reduce((a, b) => a + b, 0) + gapX * col + jit(i, 3) * Math.min(12, gapX * 0.3);
          y2 = H * (row ? 0.95 : 0.79) - h / 2 + jit(i, 4) * H * 0.015;
        }
        return {
          w, h, x2, y2, u: 0.2 + 0.6 * (jit(i, 1) * 0.5 + 0.5),
          r1: jit(i, 6) * 7, r2: jit(i, 7) * 3.5,
          arc: (mobile ? 60 : 110) + Math.abs(jit(i, 8)) * (mobile ? 40 : 70),
        };
      });
    };
    measureThrows();
    let lastF = 0;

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
    let asked = false;
    const load = () => {
      if (asked) return;
      asked = true;
      return import('../scene/truck')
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

    const ro = new ResizeObserver(() => { w = stage.clientWidth; h = stage.clientHeight; scene?.resize(w, h); measureThrows(); });
    ScrollTrigger.addEventListener('refresh', measureThrows); // the fonts in: the items' widths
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

      // the truck's part (Qs, the scene's q) and the sorting (F)
      const Qs = Math.min(1, Q / SPLIT), F = range(Q, SORT, 1);

      // narration: each material card is lowered in, then carried on down and out
      steps.forEach((el, i) => {
        const [a, b] = STEPS[i];
        const inn = i === 0 ? 1 : smooth(range(Qs, a + 0.004, a + 0.04)); // the previous card is gone first
        const out = smooth(range(Qs, b - 0.04, b - 0.006));
        const v = inn * (1 - out);
        el.style.opacity = String(v);
        el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
        el.style.transform = `translate3d(0, ${((1 - inn) * -36 + out * 36).toFixed(1)}px, 0)`;
      });
      okTitle.style.opacity = String(1 - range(Qs, 0.86, 0.9));

      // the sorting
      const n = range(F, 0, 0.06);
      no.style.opacity = String(n);
      no.style.visibility = n > 0.01 ? 'visible' : 'hidden';
      // the rim, from the scene (the board's own px); without it yet, a stand-in over the middle
      const rim = scene ? scene.cargaRim(w, h) : null;
      // at u along the caçamba: the opening's middle (x), the near wall's top edge (front) and the far one's (back)
      const rimAt = (u: number) => {
        if (!rim) return { x: BW / 2, front: BH * 0.45, back: BH * 0.4 };
        const fx = lerp(rim.fl.x, rim.fr.x, u), fy = lerp(rim.fl.y, rim.fr.y, u);
        const kx = lerp(rim.bl.x, rim.br.x, u), ky = lerp(rim.bl.y, rim.br.y, u);
        return { x: (fx + kx) / 2 - bx, front: Math.max(fy, ky) - by, back: Math.min(fy, ky) - by };
      };
      items.forEach((it, i) => {
        const t = throws[i];
        if (!t) return;
        const s0 = ITEM0 + i * ITEM_STEP, top = s0 + RISE, go = top + HANG, rest = go + BOUNCE;
        // the caçamba jolts as each one is yanked out of the load (going forward only)
        if (lastF < s0 && F >= s0) gsap.fromTo(binJolt, { v: i % 2 ? 1 : -1 }, { v: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)', overwrite: true });
        const rp = rimAt(t.u), x1 = rp.x - t.w / 2;
        const yIn = rp.front + 4, yTop = rp.back - t.h - 14; // from just under the near wall's edge to clear above it
        let x: number, y: number, r: number, clip = 0;
        if (F < go) {
          const u = outCubic(range(F, s0, top));
          x = x1; y = lerp(yIn, yTop, u); r = t.r1 * u;
          // what is still inside the caçamba is hidden behind its near wall
          clip = Math.min(t.h, Math.max(0, y + t.h - rp.front));
        } else {
          const v = range(F, go, rest), e = outCubic(v);
          x = lerp(x1, t.x2, e); y = lerp(yTop, t.y2, v) - t.arc * Math.sin(Math.PI * Math.min(1, v * 1.08)); r = lerp(t.r1, t.r2, e);
          if (y < ceil) y = ceil - (ceil - y) * 0.2; // the arc flattens under the title instead of crossing it
        }
        // leaving with the tail: up and out, one after the other
        const o = smooth(range(L, 0.01 + i * 0.012, 0.09 + i * 0.012));
        y -= o * 90;
        const on = F > s0 && o < 0.995 && clip < t.h - 0.5;
        it.style.visibility = on ? 'visible' : 'hidden';
        it.style.opacity = (1 - o).toFixed(3);
        it.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg)`;
        it.style.clipPath = clip > 0.5 ? `inset(-40px -40px ${clip.toFixed(1)}px -40px)` : '';
        // stamped at the top, before the throw
        it.style.setProperty('--x', smooth(range(F, top - 0.006, top + 0.018)).toFixed(3));
      });
      lastF = F;
      if (noTitle) {
        const x = smooth(range(L, 0.1, 0.22));
        noTitle.style.opacity = String(1 - x);
        noTitle.style.transform = `translate3d(0, ${(-x * 60).toFixed(1)}px, 0)`;
      }
      if (meta) meta.style.opacity = String(1 - smooth(range(L, 0, 0.08)));
      let l = LABELS[0][1];
      for (const [at, s] of LABELS) if (Qs >= at) l = s;
      // the sorting counts like the loads did
      const out = F > 0 ? items.filter((_, i) => F >= ITEM0 + i * ITEM_STEP + RISE).length : 0;
      if (out) l = `${out} de ${items.length} recusados`;
      if (l !== lastLabel) { label.textContent = l; lastLabel = l; }
      meter.style.transform = `scaleX(${Q.toFixed(4)})`;

      // the street stays through the sorting; it goes once the truck has left, under the next section being built
      canvas.style.opacity = String(1 - range(L, 0.3, 0.45));
      if (!scene) return;
      // the truck drives in while the stage scrolls into view
      const top = root.getBoundingClientRect().top;
      const O = over();
      scene.state.enter = O > 0 ? smooth(range(clamp01(-top / O), 0.5, 1)) : smooth(clamp01(1 - top / h));
      scene.state.q = Qs;
      scene.state.sort = range(F, 0, 0.13);
      scene.state.leave = smooth(range(L, 0.02, 0.32));
      scene.state.jolt = binJolt.v;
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
      gsap.killTweensOf(binJolt);
      ScrollTrigger.removeEventListener('refresh', measureThrows);
      ScrollTrigger.removeEventListener('refreshInit', layoutOver);
      root.style.removeProperty('--over'); root.style.marginTop = ''; root.style.background = ''; stage.style.opacity = '';
      if (noTitle) noTitle.style.cssText = '';
      if (meta) meta.style.cssText = '';
    };
  });
}
