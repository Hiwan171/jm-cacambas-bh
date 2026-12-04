// Services rail. One input (scroll progress through the locked section) moves the track sideways;
// each hanging caçamba is a damped pendulum driven by the track's velocity, so it lags when the
// rail speeds up and swings back to rest when it stops. Entering, the caçambas are lowered on
// their chains and settle with a small bounce ("baixar e assentar").
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, scrollToTarget } from '../engine';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function startRail() {
  onPage(() => {
    const root = document.querySelector<HTMLElement>('[data-svr]');
    if (!root || prefersReducedMotion()) return;
    if (root.dataset.svc3d) {
      // the 3D Serviços has it (motion/hero.ts); if the 3D fails it hands the section back
      let stop: (() => void) | undefined;
      const back = () => { stop = run(root); };
      root.addEventListener('svc:off', back, { once: true });
      return () => { root.removeEventListener('svc:off', back); stop?.(); };
    }
    return run(root);
  });
}

function run(root: HTMLElement) {
  {
    const stage = root.querySelector<HTMLElement>('.svr__stage')!;
    const track = root.querySelector<HTMLElement>('[data-svr-track]')!;
    const hangs = [...root.querySelectorAll<HTMLElement>('[data-svr-hang]')];
    const panels = [...root.querySelectorAll<HTMLElement>('[data-svr-panel]')];
    const imgs = panels.map((p) => p.querySelector<HTMLElement>('[data-svr-img]'));
    const count = root.querySelector<HTMLElement>('[data-svr-count]')!;
    const meter = root.querySelector<HTMLElement>('[data-svr-meter]')!;
    root.dataset.rail = 'on';

    let vw = innerWidth, vh = innerHeight, dist = 0;
    let centers: number[] = [];
    let chainPx = 60;
    const measure = () => {
      track.style.transform = 'none';
      vw = innerWidth; vh = stage.clientHeight;
      chainPx = parseFloat(getComputedStyle(hangs[0] ?? root).paddingTop) * 0.5; // the chain part of the drop, leaving a short length paid out
      dist = Math.max(0, track.scrollWidth - vw);
      root.style.height = `${Math.round(vh + dist)}px`;
      const t0 = track.getBoundingClientRect().left;
      centers = panels.map((p) => { const r = p.getBoundingClientRect(); return r.left - t0 + r.width / 2; });
    };
    measure();

    let target = 0, visible = false;
    const p = { v: 0 };
    const st = ScrollTrigger.create({
      trigger: root, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
      onRefreshInit: measure,
      onUpdate: (s) => { target = s.progress; },
    });
    const vis = ScrollTrigger.create({
      trigger: root, start: 'top bottom', end: 'bottom top',
      onToggle: (s) => { visible = s.isActive; },
    });
    ScrollTrigger.refresh();

    // one pendulum per caçamba; slightly different lengths so they never swing in lockstep
    const swing = hangs.map((_, i) => ({ a: 0, v: 0, w: (2 * Math.PI) / (1.45 + i * 0.17), y: -chainPx, yv: 0 }));
    let prevX = 0, lastIdx = -1;

    const tick = (time: number, dtMs: number) => {
      if (!visible) return;
      const dt = Math.min(dtMs, 50) / 1000 || 1 / 60;
      const r = gsap.ticker.deltaRatio();
      p.v += (target - p.v) * (1 - Math.pow(0.84, r));
      if (Math.abs(target - p.v) < 0.00005) p.v = target;
      const x = -p.v * dist;
      track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      const vx = (x - prevX) / dt; // px/s, negative while the rail runs left
      prevX = x;

      // entering: the chains pay out and each caçamba is lowered into place while the stage scrolls in
      const top = root.getBoundingClientRect().top;
      const e = clamp(1 - top / vh, 0, 1);
      const lift = (1 - e * e * (3 - 2 * e)) * -chainPx;
      root.style.setProperty('--rail-in', String(clamp(e * 1.4, 0, 1)));

      swing.forEach((s, i) => {
        const drive = clamp(vx * 0.00011, -0.21, 0.21) + Math.sin(time * 0.9 + i * 1.7) * 0.006; // + idle sway
        s.v += (s.w * s.w * (drive - s.a) - 2 * 0.13 * s.w * s.v) * dt;
        s.a += s.v * dt;
        // vertical: spring toward the lowering target (settles with a short bounce)
        const k = 90, c = 11;
        s.yv += (k * (lift - s.y) - c * s.yv) * dt;
        s.y += s.yv * dt;
        hangs[i].style.rotate = `${s.a.toFixed(4)}rad`;
        hangs[i].style.setProperty('--lower', `${s.y.toFixed(1)}px`);
        const img = imgs[i];
        if (img) {
          const n = (centers[i] + x - vw / 2) / vw;
          img.style.setProperty('--px', `${(-n * 7).toFixed(2)}%`);
        }
      });

      // which caçamba is in front
      let idx = 0, best = Infinity;
      centers.forEach((c, i) => { const d = Math.abs(c + x - vw / 2); if (d < best) { best = d; idx = i; } });
      if (idx !== lastIdx) { count.textContent = String(idx + 1).padStart(2, '0'); lastIdx = idx; }
      meter.style.transform = `scaleX(${p.v.toFixed(4)})`;
    };
    gsap.ticker.add(tick);

    // keyboard: a focused caçamba is brought to the middle of the rail (never focused off screen)
    const onFocus = (ev: FocusEvent) => {
      const i = panels.indexOf((ev.target as HTMLElement).closest('[data-svr-panel]') as HTMLElement);
      if (i < 0 || !dist) return;
      const prog = clamp((centers[i] - vw / 2) / dist, 0, 1);
      // jump the browser's own focus scroll back to where it was, then glide the rail
      track.parentElement!.scrollLeft = 0;
      scrollToTarget(st.start + prog * (st.end - st.start));
    };
    root.addEventListener('focusin', onFocus);

    return () => {
      root.removeEventListener('focusin', onFocus);
      gsap.ticker.remove(tick);
      st.kill(); vis.kill();
      delete root.dataset.rail;
      root.style.height = '';
      root.style.removeProperty('--rail-in');
      track.style.transform = '';
      hangs.forEach((h) => { h.style.rotate = ''; h.style.removeProperty('--lower'); });
      imgs.forEach((i) => i?.style.removeProperty('--px'));
    };
  }
}
