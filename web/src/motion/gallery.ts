// Gallery, after the "Design in motion" passage on trionn.com (studied frame by frame):
// 1. The two title words come in from opposite sides, drift towards each other, cross and leave
//    through the opposite side, all scrubbed by scroll.
// 2. The photos run edge to edge as one band along a fixed S through space: in big from the lower
//    left, along the bottom and away to the right, back past the camera from right to left, then up
//    and away out of the top right corner. Each photo lies along the path (tangent + world up) and
//    always shows its face to the camera, so the photos never read mirrored.
// 3. As each real photo leaves the band (its copies still trailing), it comes back from outside the frame, from the
//    direction of its own slot, and settles in the grid.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile } from '../engine';

type V = [number, number, number];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const scale = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];

// centripetal Catmull-Rom segment (no cusps or self loops between close points)
const crSegment = (p0: V, p1: V, p2: V, p3: V, u: number): V => {
  const tj = (a: V, b: V) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-4, 0.5);
  const t1 = tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3);
  const t = t1 + (t2 - t1) * u;
  const L = (a: V, b: V, ta: number, tb: number): V => {
    const k = (t - ta) / (tb - ta || 1e-4);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  };
  const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
  const B1 = L(A1, A2, 0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
};

// a path sampled by arc length: at(d) for d in [0, length]
function buildPath(P: V[], samples = 900) {
  const n = P.length - 1;
  const pts: V[] = [];
  for (let k = 0; k <= samples; k++) {
    const x = (k / samples) * n;
    const i = Math.min(n - 1, Math.floor(x)), u = x - i;
    pts.push(crSegment(P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(n, i + 2)], u));
  }
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(...sub(pts[k], pts[k - 1])));
  const length = cum[cum.length - 1];
  const at = (d: number): V => {
    const c = Math.min(length, Math.max(0, d));
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < c) lo = mid; else hi = mid; }
    const f = (c - cum[lo]) / (cum[hi] - cum[lo] || 1);
    return [lerp(pts[lo][0], pts[hi][0], f), lerp(pts[lo][1], pts[hi][1], f), lerp(pts[lo][2], pts[hi][2], f)];
  };
  return { at, length };
}

const matrix = (xA: V, yA: V, zA: V, p: V, s: number) => `matrix3d(${[
  xA[0] * s, xA[1] * s, xA[2] * s, 0,
  yA[0] * s, yA[1] * s, yA[2] * s, 0,
  zA[0] * s, zA[1] * s, zA[2] * s, 0,
  p[0], p[1], p[2], 1,
].map((v) => +v.toFixed(4)).join(',')})`;

export function startGallery() {
  onPage(() => {
    const root = document.querySelector<HTMLElement>('[data-gal]');
    if (!root || prefersReducedMotion()) return;
    root.dataset.carousel = 'on';

    const stage = root.querySelector<HTMLElement>('.gal__stage')!;
    const words = [...root.querySelectorAll<HTMLElement>('[data-gal-word]')];
    const kicker = root.querySelector<HTMLElement>('[data-gal-kicker]')!;
    const cards = [...root.querySelectorAll<HTMLElement>('[data-gal-card]')];
    const twins = [...root.querySelectorAll<HTMLElement>('[data-gal-twin]')];
    const orbits = [...root.querySelectorAll<HTMLElement>('[data-gal-orbit]')];
    const mobile = isMobile();
    // the band: the real photos lead (they leave the path first, then come back for the grid),
    // their copies follow so the band is long enough to read as one strip
    const band = [...cards, ...twins];

    let w = 0, h = 0, cw = 0, ch = 0, bandS = 1, spacing = 0;
    let path = buildPath([[0, 0, 0], [1, 0, 0]]);
    let slots: V[] = [];
    let wordX: number[] = [];
    const measure = () => {
      w = stage.clientWidth; h = stage.clientHeight;
      const cols = mobile ? 2 : 3;
      const gutter = parseFloat(getComputedStyle(root).getPropertyValue('--gutter')) || 24;
      const gap = mobile ? 10 : Math.max(12, gutter * 0.6);
      const gridW = mobile ? w - gutter * 2 : Math.min(w * 0.77, 1320);
      cw = (gridW - gap * (cols - 1)) / cols;
      ch = cw * (mobile ? 0.78 : 0.68);
      root.style.setProperty('--cw', `${cw}px`);
      root.style.setProperty('--ch', `${ch}px`);

      // on the band the photos are a bit smaller than in the grid, with a thin gap between them
      bandS = mobile ? 0.82 : 0.86;
      spacing = cw * bandS + (mobile ? 6 : 10);

      // the S, in px from the stage centre (y down, z towards the viewer)
      const z = mobile ? 0.55 : Math.min(1.2, w / 1440);
      const P: V[] = (mobile
        ? [[-1.25, 0.56, 260], [-0.42, 0.34, 120], [0.18, 0.2, -300], [0.42, 0.06, -520], [0.32, -0.02, 160], [0, 0.0, 420],
          [-0.42, -0.08, 200], [-0.36, -0.22, -380], [0.1, -0.32, -600], [0.62, -0.46, -560], [1.4, -0.7, -480]]
        : [[-0.9, 0.62, 520], [-0.42, 0.44, 200], [-0.06, 0.3, -260], [0.26, 0.14, -560], [0.3, 0.0, 160], [0.04, -0.01, 640],
          [-0.3, -0.06, 380], [-0.34, -0.22, -320], [0.04, -0.36, -700], [0.44, -0.5, -640], [0.9, -0.82, -540]]
      ).map(([x, y, d]) => [x * w, y * h, d * z] as V);
      path = buildPath(P);

      const rows = Math.ceil(cards.length / cols);
      const gridH = rows * ch + (rows - 1) * gap;
      const cy = (mobile ? -0.02 : -0.03) * h;
      slots = cards.map((_, i) => {
        const row = Math.floor(i / cols), col = i % cols;
        const inRow = Math.min(cols, cards.length - row * cols);
        const rowW = inRow * cw + (inRow - 1) * gap;
        return [-rowW / 2 + cw / 2 + col * (cw + gap), cy - gridH / 2 + ch / 2 + row * (ch + gap), 0] as V;
      });

      // resting x of each word (its centre), before the drift
      wordX = words.map((el, i) => {
        el.style.transform = 'none';
        const half = el.offsetWidth / 2;
        return i === 0 ? -w * (mobile ? 0.02 : 0.24) + half * (mobile ? 0 : 0.1) : w * (mobile ? 0.02 : 0.2) - half * (mobile ? 0 : 0.1);
      });
    };
    measure();

    let target = 0, enterTarget = 0, visible = false;
    const g = { v: 0, e: 0 };
    const st = ScrollTrigger.create({
      trigger: root, start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
      onRefreshInit: measure, onUpdate: (s) => { target = s.progress; },
    });
    const enter = ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'top top', onUpdate: (s) => { enterTarget = s.progress; } });
    const vis = ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
    ScrollTrigger.refresh();

    // band timing (progress of the locked part)
    // (the locked part is 3.6 screens on desktop, 2.9 on phones: CSS .gal[data-carousel])
    const BAND_END = 0.66; // the tail has left through the top right
    // 3. each photo comes back as soon as it has left the band (never before: it would jump), on a schedule that
    // overlaps the band's tail, so the frame is never empty between the two; the grid is whole by ~0.79 and holds
    // still well under a screen (the finale takes it over from there)
    const FLY_START = 0.48, FLY_STEP = 0.035, FLY_DUR = 0.13;
    const flyAt = (i: number) => {
      const leave = BAND_END * (path.length + i * spacing) / (path.length + band.length * spacing);
      return Math.max(leave + 0.008, FLY_START + i * FLY_STEP);
    };

    const tick = () => {
      if (!visible) return;
      const r = gsap.ticker.deltaRatio();
      const k = 1 - Math.pow(0.86, r);
      g.v += (target - g.v) * k;
      g.e += (enterTarget - g.e) * k;
      if (Math.abs(target - g.v) < 0.0002) g.v = target;
      if (Math.abs(enterTarget - g.e) < 0.0002) g.e = enterTarget;
      const G = g.v, E = g.e;

      // 1. title words: in from the sides while the section arrives, then across and out
      const drift = Math.pow(range(G, 0, BAND_END + 0.02), 1.35);
      words.forEach((el, i) => {
        const dir = i === 0 ? 1 : -1; // first word travels left → right, the second right → left
        const from = -dir * (w * 0.5 + el.offsetWidth / 2 + 40);
        const x0 = lerp(from, wordX[i], outCubic(E));
        const toExit = w * 0.5 + el.offsetWidth / 2 + 40 - dir * wordX[i];
        const x = x0 + dir * drift * toExit;
        el.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      });
      kicker.style.opacity = String((smooth(range(E, 0.55, 1)) * (1 - smooth(range(G, 0.48, 0.64)))).toFixed(3));

      // 2. the band along the S
      const L = path.length;
      const pull = range(G, 0, BAND_END) * (L + band.length * spacing);
      band.forEach((el, i) => {
        const isCard = i < cards.length;
        const f0 = isCard ? flyAt(i) : 1;
        const m = isCard ? outCubic(range(G, f0, f0 + FLY_DUR)) : 0;
        const started = isCard && G >= f0;
        // a photo flying in (or landed) is drawn under water by motion/waterGL.ts; it starts outside the frame,
        // so the hand-over is never seen
        if (isCard && started !== (el.dataset.fly === 'on')) { if (started) el.dataset.fly = 'on'; else delete el.dataset.fly; }

        if (started) {
          // 3. back from outside the frame, from the side of its own slot, larger and turned
          const s = slots[i];
          const dx = Math.sign(s[0]) || 0, dy = Math.sign(s[1]) || -1;
          const from: V = [s[0] * 2.2 + dx * w * 0.18, s[1] * 2.6 + dy * h * 0.22, mobile ? 260 : 420];
          const p: V = [lerp(from[0], s[0], m), lerp(from[1], s[1], m), lerp(from[2], 0, m)];
          const rz = lerp(dx * -9 + dy * 3, 0, m), ry = lerp(dx * 24, 0, m), rx = lerp(dy * -14, 0, m);
          el.style.transform = `translate3d(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px, ${p[2].toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
          el.style.opacity = '1';
          el.style.visibility = 'visible';
          el.style.pointerEvents = m > 0.98 ? 'auto' : 'none';
          return;
        }

        const d = pull - i * spacing; // the first photo leads the band
        if (d <= 0 || d >= L) {
          el.style.visibility = 'hidden';
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const p = path.at(d);
        let xA = norm(sub(path.at(d + 6), path.at(d - 6)));
        const yA = norm(sub([0, 1, 0], scale(xA, xA[1]))); // world down, square to the path
        let zA = cross(xA, yA);
        if (zA[2] < 0) { xA = scale(xA, -1); zA = cross(xA, yA); } // always show the face, never the back
        el.style.transform = matrix(xA, yA, zA, p, bandS);
        // the path's ends are outside the frame; a short fade keeps the entry and exit soft
        const o = smooth(range(d, 0, spacing * 0.6)) * (1 - smooth(range(d, L - spacing * 0.6, L)));
        el.style.opacity = o.toFixed(3);
        el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
        el.style.pointerEvents = 'none';
      });

      // the water's strength (motion/water.ts) grows as the first photo flies in and is full before it lands
      root.dataset.water = smooth(range(G, flyAt(0), flyAt(0) + 0.08)).toFixed(3);

      // faint orbit lines turning slowly behind everything, gone before the grid
      const ok = smooth(range(E, 0.4, 1)) * (1 - smooth(range(G, 0.5, 0.68)));
      orbits.forEach((o, i) => {
        const a = (i ? 150 : -20) + (E + G * 2) * (i ? -40 : 50);
        o.style.transform = `translate(-50%, -50%) rotate(${i ? -10 : 8}deg) scaleY(${i ? 0.22 : 0.3}) rotate(${a.toFixed(2)}deg)`;
        o.style.opacity = (ok * 0.9).toFixed(3);
      });
    };
    gsap.ticker.add(tick);

    const ro = new ResizeObserver(() => ScrollTrigger.refresh());
    ro.observe(stage);

    return () => {
      gsap.ticker.remove(tick);
      ro.disconnect();
      st.kill(); enter.kill(); vis.kill();
      delete root.dataset.carousel;
      delete root.dataset.water;
      cards.forEach((c) => delete c.dataset.fly);
      for (const el of [...cards, ...twins, ...orbits, ...words, kicker]) el.style.cssText = '';
      for (const v of ['--cw', '--ch']) root.style.removeProperty(v);
    };
  });
}
