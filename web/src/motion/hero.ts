// The signature: scroll operates the poliguindaste. One variable (p) drives the 3D scene and every
// DOM element that narrates it (title, step label, payment note, 5 m³ dimensions, blue takeover).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile } from '../engine';
import { idle } from './idle';
import type { TruckScene } from '../scene/truck';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

const STEPS: [number, string][] = [
  [0, 'Role para descarregar'],
  [0.04, 'Patolas no chão'],
  [0.15, 'Braços em movimento'],
  [0.5, 'Caçamba posicionada'],
  [0.58, 'Caminhão liberado'],
  [0.76, 'Caçamba padrão'],
];

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

export function startHero() {
  onPage(({ intro, first }) => {
    const root = document.querySelector<HTMLElement>('[data-hero]');
    if (!root) return;
    const html = document.documentElement;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (prefersReducedMotion() || saveData || !webglOK()) {
      html.classList.add('no-gl');
      return () => html.classList.remove('no-gl');
    }
    html.classList.add('gl-on');

    const stage = root.querySelector<HTMLElement>('.hero__stage')!;
    const canvas = root.querySelector<HTMLCanvasElement>('[data-hero-canvas]')!;
    const type = root.querySelector<HTMLElement>('[data-hero-type]')!;
    const ui = root.querySelector<HTMLElement>('[data-hero-ui]')!;
    const step = root.querySelector<HTMLElement>('[data-hero-step]')!;
    const meter = root.querySelector<HTMLElement>('[data-hero-meter]')!;
    const note = root.querySelector<HTMLElement>('[data-hero-note]')!;
    const spec = root.querySelector<HTMLElement>('[data-hero-spec]')!;
    const dims = root.querySelector<SVGSVGElement>('[data-hero-dims]')!;
    const dimPath = dims.querySelector<SVGPathElement>('[data-dim]')!;
    const steel = root.querySelector<HTMLElement>('[data-hero-steel]')!;
    const m3 = root.querySelector<HTMLElement>('.hero__m3')!;
    const std = root.querySelector<HTMLElement>('.hero__std')!;

    let scene: TruckScene | null = null;
    let dead = false;
    let visible = true;
    let target = 0;
    const p = { v: 0 };
    let w = stage.clientWidth, h = stage.clientHeight;
    let lastStep = '';

    const st = ScrollTrigger.create({
      trigger: root, start: 'top top', end: 'bottom bottom',
      onUpdate: (s) => { target = s.progress; },
    });
    const vis = ScrollTrigger.create({
      trigger: root, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => { visible = s.isActive; },
    });

    const mobile = isMobile();
    // The model never blocks the loader: the truck simply arrives when it is ready.
    // On phones the 3D bundle starts after the loader, so the first paint stays light.
    let introStarted = !first;
    let driving = false;
    let requested = false;
    const maybeDrive = () => {
      if (!scene || !introStarted || driving) return;
      driving = true;
      if (scene.state.enter < 1) gsap.to(scene.state, { enter: 1, duration: 2.9, ease: 'power3.out' });
    };
    const load = () => {
      if (requested) return;
      requested = true;
      import('../scene/truck')
        .then((m) => m.createTruckScene(canvas, { mobile, base: import.meta.env.BASE_URL }))
        .then((s) => {
          if (dead) { s.dispose(); return; }
          scene = s;
          scene.state.enter = first ? 0 : 1;
          if (html.classList.contains('gl-wait')) {
            // the visitor already sees the parked truck (poster): take over in place, no second arrival
            scene.state.enter = 1;
            driving = true;
            setTimeout(() => html.classList.remove('gl-wait'), 700);
          }
          scene.resize(w, h);
          canvas.classList.add('is-ready');
          maybeDrive();
        })
        .catch(() => { html.classList.remove('gl-on'); html.classList.add('no-gl'); });
    };
    if (!(first && mobile)) load();
    let waitTimer = 0;
    intro.add(() => {
      introStarted = true; load(); maybeDrive();
      waitTimer = window.setTimeout(() => { if (!scene && !dead) html.classList.add('gl-wait'); }, 700);
    }, 0);

    const ro = new ResizeObserver(() => {
      w = stage.clientWidth; h = stage.clientHeight;
      scene?.resize(w, h);
      dims.setAttribute('viewBox', `0 0 ${w} ${h}`);
    });
    ro.observe(stage);

    const tick = (time: number) => {
      const r = gsap.ticker.deltaRatio();
      p.v += (target - p.v) * (1 - Math.pow(0.82, r));
      if (Math.abs(target - p.v) < 0.0002) p.v = target;
      if (!visible) return;
      const P = p.v;

      // title leaves as the operation starts; UI steps aside for the annotations
      const k = range(P, 0.03, 0.14);
      type.style.transform = `translate3d(0, ${-k * 14}vh, 0)`;
      type.style.opacity = String(1 - k);
      ui.style.opacity = String(1 - range(P, 0.86, 0.9));

      // narration
      let label = STEPS[0][1];
      for (const [at, l] of STEPS) if (P >= at) label = l;
      if (label !== lastStep) { step.textContent = label; lastStep = label; }
      meter.style.transform = `scaleX(${P})`;
      html.dataset.head = P > (mobile ? 0.978 : 0.972) ? 'azul' : 'concreto';

      if (!scene) return;
      scene.state.p = P;
      scene.state.t = time;
      scene.state.mx = idle.x;
      scene.state.my = idle.y;
      scene.render();

      // annotations pinned to the landed caçamba
      const rect = scene.cacambaRect(w, h);
      const n = range(P, 0.48, 0.54) * (1 - range(P, 0.7, 0.75));
      note.style.opacity = String(n);
      note.style.visibility = n > 0.01 ? 'visible' : 'hidden';
      if (n > 0) {
        // above the landed caçamba, left-aligned to it, kept inside the viewport
        const nw = note.offsetWidth, nh = note.offsetHeight, g = mobile ? 16 : 32;
        const x = Math.min(Math.max(g, rect.left), w - nw - g);
        const y = Math.max(mobile ? 76 : 96, rect.top - nh - (mobile ? 20 : 36));
        note.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y + (1 - n) * 18)}px, 0)`;
      }

      const sIn = range(P, 0.76, 0.83), sOut = range(P, 0.88, 0.91);
      const sv = sIn * (1 - sOut);
      spec.style.opacity = String(sv);
      spec.style.visibility = sv > 0.01 ? 'visible' : 'hidden';
      if (sv > 0) {
        const c = scene.landed, L = scene.cSize.x, H = scene.cSize.y, W = scene.cSize.z;
        const q = (x: number, y: number, z: number) => scene!.project(x, y, z, w, h);
        const zf = W / 2 + 0.75;
        const a = q(c.x - L / 2, 0, zf), b = q(c.x + L / 2, 0, zf);
        const a1 = q(c.x - L / 2, 0, W / 2 + 0.35), a2 = q(c.x - L / 2, 0, zf + 0.3);
        const b1 = q(c.x + L / 2, 0, W / 2 + 0.35), b2 = q(c.x + L / 2, 0, zf + 0.3);
        const xh = c.x + L / 2 + 0.7;
        const v0 = q(xh, 0, W / 2), v1 = q(xh, H, W / 2);
        const t0 = q(xh - 0.3, 0, W / 2), t0b = q(xh + 0.3, 0, W / 2);
        const t1 = q(xh - 0.3, H, W / 2), t1b = q(xh + 0.3, H, W / 2);
        const f = (o: { x: number; y: number }) => `${o.x.toFixed(1)} ${o.y.toFixed(1)}`;
        dimPath.setAttribute('d',
          `M${f(a)} L${f(b)} M${f(a1)} L${f(a2)} M${f(b1)} L${f(b2)} M${f(v0)} L${f(v1)} M${f(t0)} L${f(t0b)} M${f(t1)} L${f(t1b)}`);
        const len = 2400;
        dimPath.style.strokeDasharray = String(len);
        dimPath.style.strokeDashoffset = String(len * (1 - sIn));
        const g = mobile ? 16 : 32;
        const mw = m3.offsetWidth, mh = m3.offsetHeight;
        const mx = Math.min(Math.max(g, rect.left), w - mw - g);
        const my = Math.max(mobile ? 84 : 100, rect.top - mh - (mobile ? 12 : 24));
        m3.style.transform = `translate3d(${Math.round(mx)}px, ${Math.round(my + (1 - sIn) * 24)}px, 0)`;
        const sw = std.offsetWidth, sh = std.offsetHeight;
        let sx: number, sy: number;
        if (rect.left > sw + 2 * g + 40) { sx = rect.left - sw - 56; sy = rect.bottom - sh; }
        else if (w - v1.x > sw + 2 * g + 40) { sx = v1.x + 48; sy = v1.y; }
        else { sx = Math.min(Math.max(g, rect.left), w - sw - g); sy = Math.min(rect.bottom + 56, h - sh - 190); }
        std.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy + (1 - sIn) * 16)}px, 0)`;
      }

      // the camera dives to the caçamba's floor (azul, drawn in 3D); once it fills the frame the DOM
      // azul takes over invisibly and the next section continues the same color
      steel.style.opacity = String(mobile ? range(P, 0.978, 0.992) : range(P, 0.972, 0.988));
    };
    gsap.ticker.add(tick);

    return () => {
      dead = true;
      gsap.ticker.remove(tick);
      ro.disconnect();
      st.kill(); vis.kill();
      scene?.dispose();
      scene = null;
      clearTimeout(waitTimer);
      html.classList.remove('gl-on', 'no-gl', 'gl-wait');
      delete html.dataset.head;
    };
  });
}
