// Diferencial, "pintado no molde": each painted item (the fixed line, then each panel's title) is painted the
// way JM paints its caçambas. A stencil plate with the letters cut out slides in and settles on the steel, the
// spray passes left to right (the cut-out letters fill with yellow under a mist), then the plate is lifted off
// and the paint stays, with a little overspray; the panel's text comes in with it.
// Desktop: the stage locks (sticky) and the painting is scrubbed by scroll, one item after another.
// Mobile: no lock; each item is painted as it comes into view.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile } from '../engine';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const inCubic = (t: number) => t * t * t;

type Item = { wrap: HTMLElement; plate: HTMLElement; mist: HTMLElement; ink: HTMLElement; texts: HTMLElement[] };

// t in [0, 1]: plate in (0–.25), spray (.25–.75), plate off (.75–1)
function paintAt(it: Item, t: number) {
  const tin = outCubic(range(t, 0, 0.25)), spray = range(t, 0.25, 0.75), off = inCubic(range(t, 0.75, 1));
  const s = it.wrap.style;
  s.setProperty('--px', `${((1 - tin) * 60).toFixed(2)}vw`);
  s.setProperty('--py', `${(-off * 0.5).toFixed(3)}em`);
  s.setProperty('--pr', `${((1 - tin) * 4 - off * 5).toFixed(2)}deg`);
  s.setProperty('--po', `${(tin * (1 - off)).toFixed(3)}`);
  s.setProperty('--s', `${spray.toFixed(3)}`);
  s.setProperty('--mo', `${(spray > 0 && spray < 1 ? Math.sin(spray * Math.PI) * 0.95 : 0).toFixed(3)}`);
  s.setProperty('--io', t >= 0.74 ? '1' : '0'); // the paint under the plate shows once the plate starts to lift
  const to = outCubic(range(t, 0.5, 0.88)).toFixed(3); // the panel's text comes while the spray passes, not after
  it.texts.forEach((el) => el.style.setProperty('--to', to));
}

export function startDiferencial() {
  onPage(() => {
    const root = document.querySelector<HTMLElement>('[data-dif]');
    // after the 3D hero the section is painted on the caçamba itself (motion/hero.ts)
    if (!root || prefersReducedMotion() || root.dataset.dif3d) return;
    root.dataset.painting = 'on';

    const items: Item[] = [...root.querySelectorAll<HTMLElement>('[data-dif-paint]')].map((wrap) => {
      const ink = wrap.querySelector<HTMLElement>('.dif__ink')!;
      const plate = document.createElement('span');
      plate.className = 'dif__plate';
      plate.setAttribute('aria-hidden', 'true');
      const hole = document.createElement('span');
      hole.className = `stencil dif__hole${ink.classList.contains('dif__number') ? ' dif__number' : ''}`;
      hole.textContent = ink.textContent;
      plate.append(hole);
      const mist = document.createElement('span');
      mist.className = 'dif__mist';
      mist.setAttribute('aria-hidden', 'true');
      wrap.append(plate, mist);
      const texts = [...(wrap.closest('li')?.querySelectorAll<HTMLElement>('[data-dif-text]') ?? [])];
      const it = { wrap, plate, mist, ink, texts };
      paintAt(it, 0);
      return it;
    });

    const offs: (() => void)[] = [];
    if (!isMobile()) {
      // locked stage: phone first, then each panel
      root.dataset.difPin = 'on';
      const n = items.length;
      const first = [0.06, 0.34];
      const rest = (i: number): [number, number] => { const a = 0.31 + ((i - 1) * 0.62) / Math.max(1, n - 1); return [a, a + 0.62 / Math.max(1, n - 1) + 0.02]; };
      const windows = items.map((_, i) => (i === 0 ? first : rest(i)));
      let target = 0, p = 0, visible = false;
      const st = ScrollTrigger.create({ trigger: root, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true, onUpdate: (s) => { target = s.progress; } });
      const vis = ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
      const tick = () => {
        if (!visible) return;
        const k = 1 - Math.pow(0.85, gsap.ticker.deltaRatio());
        const before = p;
        p += (target - p) * k;
        if (Math.abs(target - p) < 0.0004) p = target;
        if (p === before) return;
        items.forEach((it, i) => paintAt(it, range(p, windows[i][0], windows[i][1])));
      };
      gsap.ticker.add(tick);
      ScrollTrigger.refresh();
      offs.push(() => { gsap.ticker.remove(tick); st.kill(); vis.kill(); delete root.dataset.difPin; });
    } else {
      // mobile: each item painted once as it comes in
      items.forEach((it) => {
        const o = { t: 0 };
        const tw = gsap.to(o, {
          t: 1, duration: 1.7, ease: 'none', paused: true, onUpdate: () => paintAt(it, o.t),
        });
        const st = ScrollTrigger.create({ trigger: it.wrap, start: 'top 82%', once: true, onEnter: () => tw.play() });
        offs.push(() => { tw.kill(); st.kill(); });
      });
    }

    return () => {
      offs.forEach((f) => f());
      items.forEach((it) => {
        it.plate.remove(); it.mist.remove();
        ['--px', '--py', '--pr', '--po', '--s', '--mo', '--io'].forEach((v) => it.wrap.style.removeProperty(v));
        it.texts.forEach((el) => el.style.removeProperty('--to'));
      });
      delete root.dataset.painting;
    };
  });
}
