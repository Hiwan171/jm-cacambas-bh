// Gallery: a lasso being pulled. The photos sit edge to edge on one rope (a 3D path). Scroll pulls
// the rope, so the photos travel along it; meanwhile the path itself changes from a closed, tilted
// loop around the giant title into an open, twisting S that runs out through the top-right corner.
// Each photo is oriented by the path (tangent + twist) through a matrix3d, so the band bends and
// turns like a strip of film. Then the photos leave the rope one by one and settle in the grid,
// while the title rises to become the heading.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile } from '../engine';

type V = [number, number, number];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const scale = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
const D = Math.PI / 180;

// rotate v about unit axis k by angle a (Rodrigues)
const rotAxis = (v: V, k: V, a: number): V => {
  const c = Math.cos(a), s = Math.sin(a), kv = cross(k, v), kd = dot(k, v);
  return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
};

// uniform Catmull-Rom through points, t in [0, 1]
const spline = (P: V[], t: number): V => {
  const n = P.length - 1;
  const x = clamp01(t) * n;
  const i = Math.min(n - 1, Math.floor(x)), u = x - i;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)];
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), f(p0[2], p1[2], p2[2], p3[2])];
};

export function startGallery() {
  onPage(() => {
    const root = document.querySelector<HTMLElement>('[data-gal]');
    if (!root || prefersReducedMotion()) return;
    root.dataset.carousel = 'on';

    const stage = root.querySelector<HTMLElement>('.gal__stage')!;
    const head = root.querySelector<HTMLElement>('[data-gal-head]')!;
    const cards = [...root.querySelectorAll<HTMLElement>('[data-gal-card]')];
    const twins = [...root.querySelectorAll<HTMLElement>('[data-gal-twin]')];
    const orbits = [...root.querySelectorAll<HTMLElement>('[data-gal-orbit]')];
    const mobile = isMobile();
    // twins[i] copies cards[i] so the rope is long enough to read as a band
    const rope = [...cards, ...twins];
    const n = rope.length;

    const tiltX = (mobile ? -24 : -18) * D, tiltZ = (mobile ? -8 : -10) * D;
    const tilt = (v: V): V => { // Rz(tiltZ) · Rx(tiltX), CSS axes (y down, z toward the viewer)
      const y1 = v[1] * Math.cos(tiltX) - v[2] * Math.sin(tiltX), z1 = v[1] * Math.sin(tiltX) + v[2] * Math.cos(tiltX);
      return [v[0] * Math.cos(tiltZ) - y1 * Math.sin(tiltZ), v[0] * Math.sin(tiltZ) + y1 * Math.cos(tiltZ), z1];
    };
    const loopUp = norm(tilt([0, -1, 0]));

    let w = 0, h = 0, cw = 0, ch = 0, R = 0, total = 1, ropeScale = 1, gap = 0;
    let slots: V[] = [];
    let S: V[] = [];
    let headTo = { x: 0, y: 0, s: 1 };
    const measure = () => {
      w = stage.clientWidth; h = stage.clientHeight;
      const cols = mobile ? 2 : 3;
      const gutter = parseFloat(getComputedStyle(root).getPropertyValue('--gutter')) || 24;
      gap = mobile ? 10 : gutter * 0.8;
      const gridW = mobile ? w - gutter * 2 : Math.min(w * 0.76, 1320);
      cw = (gridW - gap * (cols - 1)) / cols;
      ch = cw * (mobile ? 0.78 : 0.64);
      R = mobile ? w * 0.62 : w * 0.4;
      total = Math.PI * 2 * R;
      ropeScale = (total / n - (mobile ? 8 : 10)) / cw; // edge to edge around the loop
      root.style.setProperty('--cw', `${cw}px`);
      root.style.setProperty('--ch', `${ch}px`);
      root.style.setProperty('--r', `${R}px`);
      // the pulled rope: in big and near from the lower left, across the title, out through the top right
      S = mobile
        ? [[-1.4 * w, 0.1 * h, 260], [-0.6 * w, 0.24 * h, 200], [0, 0.2 * h, 60], [0.4 * w, 0, -160], [0.62 * w, -0.34 * h, -460], [0.9 * w, -0.9 * h, -900]]
        : [[-1.1 * w, -0.02 * h, 360], [-0.5 * w, 0.2 * h, 300], [-0.04 * w, 0.2 * h, 120], [0.3 * w, 0.02 * h, -120], [0.48 * w, -0.34 * h, -460], [0.66 * w, -0.95 * h, -900]];
      const rows = Math.ceil(cards.length / cols);
      const gridH = rows * ch + (rows - 1) * gap;
      const cy = (mobile ? 0.58 : 0.57) * h - h / 2;
      slots = cards.map((_, i) => {
        const row = Math.floor(i / cols), col = i % cols;
        const inRow = Math.min(cols, cards.length - row * cols);
        const rowW = inRow * cw + (inRow - 1) * gap;
        return [-rowW / 2 + cw / 2 + col * (cw + gap), cy - gridH / 2 + ch / 2 + row * (ch + gap), 0] as V;
      });
      head.style.transform = 'none';
      const hw = head.offsetWidth, hh = head.offsetHeight;
      const s = mobile ? 0.42 : 0.3;
      const left = mobile ? -w / 2 + gutter : -gridW / 2;
      const top = cy - gridH / 2 - (mobile ? 28 : 40);
      headTo = { x: left + (hw * s) / 2, y: top - (hh * s) / 2, s };
    };
    measure();

    let target = 0, visible = false;
    const g = { v: 0 };
    const st = ScrollTrigger.create({
      trigger: root, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
      onRefreshInit: measure, onUpdate: (s) => { target = s.progress; },
    });
    const vis = ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
    ScrollTrigger.refresh();

    // a point on the rope at arc position u, for path shape k (0 loop → 1 pulled S)
    const loopAt = (u: number): V => { const th = u / R; return tilt([R * Math.sin(th), 0, R * Math.cos(th)]); };
    const sAt = (u: number): V => spline(S, ((u / total) % 1 + 1) % 1);
    const at = (u: number, k: number) => lerpV(loopAt(u), sAt(u), k);

    let drift = 0, lastTime = 0;
    const tick = (time: number) => {
      const dt = Math.min(0.05, time - lastTime || 0);
      lastTime = time;
      if (!visible) return;
      const r = gsap.ticker.deltaRatio();
      g.v += (target - g.v) * (1 - Math.pow(0.86, r));
      if (Math.abs(target - g.v) < 0.0002) g.v = target;
      const G = g.v;

      const k = smooth(range(G, 0.2, 0.55)); // the loop is pulled open
      drift += dt * 40 * (1 - range(G, 0.5, 0.62)); // the rope creeps on its own while it is a loop
      // pulled: slowly while looped, fast while it opens, easing off as the photos leave it
      const pull = total * (0.35 * range(G, 0, 0.2) + 1.15 * smooth(range(G, 0.15, 0.7))) + drift;

      rope.forEach((el, i) => {
        const twin = i >= cards.length;
        const slotIdx = twin ? i - cards.length : i;
        const u = (i / n) * total + pull;
        const p = at(u, k);
        const t = sub(at(u + 4, k), at(u - 4, k));
        const tN = norm(t);
        // up: the loop's axis, or world up twisted along the pulled S
        const tt = ((u / total) % 1 + 1) % 1;
        const twist = Math.sin(tt * Math.PI * 2) * 38 * D * k;
        let up = norm(lerpV(loopUp, [0, -1, 0], k));
        up = rotAxis(up, tN, twist);
        let xA = tN;
        let yA = norm(sub(scale(up, -1), scale(tN, dot(scale(up, -1), tN)))); // CSS y points down
        let pos = p, sc = ropeScale * lerp(1, mobile ? 1.1 : 1.25, k); // bigger on the open rope (they overlap like film)

        // leave the rope for the grid, one after another
        const m = smooth(range(G, 0.6 + slotIdx * 0.03, 0.79 + slotIdx * 0.03)); // last one lands at 0.94
        if (m > 0) {
          pos = lerpV(p, slots[slotIdx], m);
          xA = norm(lerpV(xA, [1, 0, 0], m));
          yA = lerpV(yA, [0, 1, 0], m);
          yA = norm(sub(yA, scale(xA, dot(yA, xA))));
          sc = lerp(ropeScale * lerp(1, mobile ? 1.1 : 1.25, k), 1, m);
        }
        const zA = cross(xA, yA);
        el.style.transform = `matrix3d(${[
          xA[0] * sc, xA[1] * sc, xA[2] * sc, 0,
          yA[0] * sc, yA[1] * sc, yA[2] * sc, 0,
          zA[0] * sc, zA[1] * sc, zA[2] * sc, 0,
          pos[0], pos[1], pos[2], 1,
        ].map((v) => +v.toFixed(4)).join(',')})`;

        // the rope's ends sit off screen; fade photos crossing the seam while it is open
        const seam = Math.min(tt, 1 - tt);
        let o = 1 - k * (1 - smooth(range(seam, 0.02, 0.09)));
        if (twin) o *= 1 - range(m, 0.15, 0.7);
        else o = Math.max(o, m);
        el.style.opacity = String(o.toFixed(3));
        el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
        el.style.pointerEvents = m > 0.98 ? 'auto' : 'none';
      });

      const ok = 1 - smooth(range(G, 0.18, 0.4));
      orbits.forEach((o, i) => {
        const hy = (ch * ropeScale) / 2 + 18;
        o.style.transform = `rotateZ(${tiltZ}rad) rotateX(${tiltX}rad) translate3d(0, ${i ? hy : -hy}px, 0) rotateX(90deg)`;
        o.style.opacity = String(ok);
      });

      const hm = smooth(range(G, 0.66, 0.9));
      head.style.transform = `translate3d(${lerp(0, headTo.x, hm).toFixed(1)}px, ${lerp(0, headTo.y, hm).toFixed(1)}px, 0) scale(${lerp(1, headTo.s, hm).toFixed(4)})`;
    };
    gsap.ticker.add(tick);

    const ro = new ResizeObserver(() => ScrollTrigger.refresh());
    ro.observe(stage);

    return () => {
      gsap.ticker.remove(tick);
      ro.disconnect();
      st.kill(); vis.kill();
      delete root.dataset.carousel;
      for (const el of [...cards, ...twins, ...orbits, head]) el.style.cssText = '';
      for (const v of ['--cw', '--ch', '--r']) root.style.removeProperty(v);
    };
  });
}
