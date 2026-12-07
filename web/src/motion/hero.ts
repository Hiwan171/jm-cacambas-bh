// The signature: scroll operates the poliguindaste. One variable (p) drives the 3D scene and every
// DOM element that narrates it (title, step label, payment note, 5 m³ dimensions, blue takeover).
import { servicesOverlay } from './services';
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

    // The Diferencial right after the hero is painted on the caçamba itself: the hero's stage stays on
    // through it (the hero is lengthened by the Diferencial's locked scroll, which overlaps it) and the
    // section's own text is laid over the 3D, next to the paint.
    const dif = root.nextElementSibling?.matches('.dif') ? (root.nextElementSibling as HTMLElement) : null;
    const far = dif ? {
      phone: dif.querySelector('.dif__number')?.textContent?.trim() || '',
      titles: [...dif.querySelectorAll('.dif__h .dif__ink')].map((e) => e.textContent?.trim() || ''),
    } : undefined;
    if (dif) { dif.dataset.dif3d = 'on'; dif.dataset.tone = 'concreto'; }
    // and Serviços right after it: the same scene goes on (scene/svc.ts), the section laid over it
    const svr = dif?.nextElementSibling?.matches('[data-svr]') ? (dif.nextElementSibling as HTMLElement) : null;
    if (svr && !prefersReducedMotion()) svr.dataset.svc3d = 'on';
    const svcOver = svr?.dataset.svc3d ? servicesOverlay(svr) : null;
    const svcOff = () => { if (!svr?.dataset.svc3d) return; svcOver?.reset(); delete svr.dataset.svc3d; svr.dispatchEvent(new Event('svc:off')); };
    const difPanels = dif ? [...dif.querySelectorAll<HTMLElement>('.dif__panel')] : [];
    const difPanelsBox = dif?.querySelector<HTMLElement>('.dif__panels') ?? null;
    // leader lines (desktop) from each painted title to its card
    const leaderSvg = dif && !isMobile() ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : null;
    const leaders = difPanels.map(() => {
      if (!leaderSvg) return null;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('pathLength', '1');
      path.style.strokeDasharray = '1';
      path.style.strokeDashoffset = '1';
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', '4');
      dot.style.opacity = '0';
      leaderSvg.append(path, dot);
      return { path, dot };
    });
    if (leaderSvg && dif) {
      leaderSvg.classList.add('dif__leaders');
      leaderSvg.setAttribute('aria-hidden', 'true');
      dif.querySelector('.dif__stage')?.prepend(leaderSvg);
    }
    const difCall = dif?.querySelector<HTMLElement>('.dif__call') ?? null;
    const difHead = dif?.querySelector<HTMLElement>('.dif__head') ?? null;
    // (Serviços overlaps the Diferencial's last screen: its length past that)
    const ext = () => (dif ? Math.max(0, dif.offsetHeight - innerHeight) : 0) + (svr?.dataset.svc3d ? Math.max(0, svr.offsetHeight - innerHeight) : 0);
    let sTarget = 0;
    const svcP = { v: 0 };
    const sst = svr?.dataset.svc3d ? ScrollTrigger.create({
      trigger: svr, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
      onUpdate: (s) => { sTarget = s.progress; },
    }) : null;
    let dTarget = 0;
    const dv = { v: 0 };

    const st = ScrollTrigger.create({
      trigger: root, start: 'top top', end: () => `+=${Math.max(1, root.offsetHeight - innerHeight - ext())}`, invalidateOnRefresh: true,
      onUpdate: (s) => { target = s.progress; },
    });
    const dst = dif ? ScrollTrigger.create({
      trigger: dif, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
      onUpdate: (s) => { dTarget = s.progress; },
    }) : null;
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
        .then((m) => m.createTruckScene(canvas, { mobile, base: import.meta.env.BASE_URL, far }))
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
          // the services' scale model: built when the page is idle, well before the section
          if (svcOver) {
            const s0 = scene;
            const go = () => { if (!dead) s0.loadServices()?.catch(() => { svcOff(); ScrollTrigger.refresh(); }); };
            // after the hero's entrance (it never competes with the truck arriving), when the page is idle
            setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 3000 }); else go(); }, 4500);
          }
        })
        .catch(() => {
          html.classList.remove('gl-on'); html.classList.add('no-gl');
          // no 3D after all: the Diferencial goes back to its own blue section
          if (dif) { delete dif.dataset.dif3d; dif.dataset.tone = 'azul'; }
          svcOff();
          ScrollTrigger.refresh();
        });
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
      dv.v += (dTarget - dv.v) * (1 - Math.pow(0.84, r));
      if (Math.abs(dTarget - dv.v) < 0.0002) dv.v = dTarget;
      svcP.v += (sTarget - svcP.v) * (1 - Math.pow(0.85, r));
      if (Math.abs(sTarget - svcP.v) < 0.0001) svcP.v = sTarget;
      if (!visible) return;
      const P = p.v, Dp = dv.v;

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
      html.dataset.head = !dif && P > (mobile ? 0.978 : 0.972) ? 'azul' : 'concreto';

      if (!scene) return;
      scene.state.p = P;
      scene.state.d = Dp;
      scene.state.s = svcP.v;
      svcOver?.update(svcP.v, dif ? range(dv.v, 0.94, 1) : 1);
      scene.state.t = time;
      scene.state.mx = idle.x;
      scene.state.my = idle.y;
      scene.render();
      if (dif) placeDif(Dp);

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
      steel.style.opacity = dif ? '0' : String(mobile ? range(P, 0.978, 0.992) : range(P, 0.972, 0.988));
    };

    // the Diferencial's text, laid over the 3D next to the paint
    function placeDif(Dp: number) {
      const lay = scene?.farLayout(w, h);
      if (!dif || !lay) return;
      const g = mobile ? 16 : 32;
      // the head comes in once the camera is parked; everything steps aside at the very end, as the Serviços title
      // comes in (motion/services.ts): the caçamba is never left alone on the page between the two
      const out = 1 - range(Dp, 0.95, 0.99);
      if (difHead) difHead.style.opacity = String(range(Dp, 0, 0.05) * out);
      // the phone: a transparent call target over the painted number
      const ph = lay.items[0];
      if (difCall) {
        // the painted number can be small on a phone: the call target is never under 48px a side
        const cw = ph.right - ph.left, ch = ph.bottom - ph.top;
        const ex = Math.max(0, (48 - cw) / 2), ey = Math.max(0, (48 - ch) / 2);
        difCall.style.transform = `translate3d(${Math.round(ph.left - ex)}px, ${Math.round(ph.top - ey)}px, 0)`;
        difCall.style.width = `${Math.round(cw + 2 * ex)}px`;
        difCall.style.height = `${Math.round(ch + 2 * ey)}px`;
        difCall.style.visibility = Dp > 0.2 && out > 0.5 ? 'visible' : 'hidden';
      }
      // the differentials as spec cards under the caçamba (phones: a column of compact cards)
      if (mobile && difPanelsBox) difPanelsBox.style.transform = `translate3d(0, ${Math.round(lay.bottom + 24)}px, 0)`;
      // desktop: cards centred under their painted titles, the outer ones pushed out just enough not to collide
      const gap = 28;
      const colW = Math.min(320, (w - 2 * g - 2 * gap) / 3);
      const cols = lay.items.slice(1).map((it) => it.x);
      if (!mobile && cols.length === 3) {
        cols[0] = Math.min(cols[0], cols[1] - colW - gap);
        cols[2] = Math.max(cols[2], cols[1] + colW + gap);
      }
      const cardTop = lay.bottom + 62;
      difPanels.forEach((el, i) => {
        const it = lay.items[i + 1];
        const [a, b] = lay.win[i + 1] || [0, 1];
        // the leader draws once the title is painted, then the card is set down at its end
        const lk = range(Dp, a + (b - a) * 0.72, a + (b - a) * 0.9) * out;
        const k = range(Dp, a + (b - a) * 0.82, b) * out;
        const settle = 1 - Math.pow(1 - k, 3);
        el.style.opacity = Math.min(1, k * 1.6).toFixed(3);
        el.style.visibility = k > 0.01 ? 'visible' : 'hidden';
        if (!it) return;
        if (mobile) {
          el.style.transform = `translate3d(0, ${Math.round((1 - settle) * 14)}px, 0)`;
          return;
        }
        el.style.width = `${Math.round(colW)}px`;
        const cx = Math.min(Math.max(g + colW / 2, cols[i] ?? it.x), w - g - colW / 2);
        el.style.transform = `translate3d(${Math.round(cx - colW / 2)}px, ${Math.round(cardTop - (1 - settle) * 22)}px, 0)`;
        // leader: from the caçamba's foot under the painted title (not across the number), across, down to the card
        const lead = leaders[i];
        if (lead) {
          const x0 = it.x, y0 = lay.bottom + 10, yb = lay.bottom + 34;
          lead.path.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)} V${yb.toFixed(1)} H${cx.toFixed(1)} V${(cardTop - 2).toFixed(1)}`);
          lead.path.style.strokeDashoffset = String(1 - lk);
          lead.dot.setAttribute('cx', x0.toFixed(1));
          lead.dot.setAttribute('cy', y0.toFixed(1));
          lead.dot.style.opacity = String(Math.min(1, lk * 3));
        }
      });
    }
    gsap.ticker.add(tick);

    return () => {
      dead = true;
      gsap.ticker.remove(tick);
      ro.disconnect();
      st.kill(); vis.kill(); dst?.kill(); sst?.kill();
      svcOver?.reset();
      if (svr) delete svr.dataset.svc3d;
      scene?.dispose();
      scene = null;
      if (dif) {
        delete dif.dataset.dif3d; dif.dataset.tone = 'azul';
        for (const el of [difHead, difCall, difPanelsBox, ...difPanels]) if (el) el.style.cssText = '';
        leaderSvg?.remove();
      }
      clearTimeout(waitTimer);
      html.classList.remove('gl-on', 'no-gl', 'gl-wait');
      delete html.dataset.head;
    };
  });
}
