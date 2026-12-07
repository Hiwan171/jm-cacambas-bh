// Zona Hipercentral in 3D (the shop, scene/shop.ts + scene/truck.ts mode 'night'). One variable (h, scroll)
// tells it: dusk falls on a downtown street; the truck drives in and waits in front of a shop, hazard lights on;
// the clock on the wall runs to 20 hr; the steel door comes down, the lights go off, the sign turns to "caçamba
// liberada"; the truck sets the caçamba down at the curb and leaves; the camera ends square in front of the shop:
// ZONA HIPERCENTRAL painted on its sign band, the week's notice taped to the door (interactive: choose a day,
// the clock shows it), the sign and the clock back on the real time in BH, a padlock on the door (the keyhole into
// the next section, motion/comunicado.ts). Without WebGL / with reduced motion: the DOM door (motion/hiper.ts).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { isMobile } from '../engine';
import { idle } from './idle';
import { NIGHT, BUILD } from '../scene/night';
import type { TruckScene } from '../scene/truck';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');

// a box of w×h px mapped onto a screen quad (TL, TR, BR, BL)
function quadMatrix(w: number, h: number, q: { x: number; y: number }[]) {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-6;
  const g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + k * p3.x, c = p0.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + k * p3.y, f = p0.y;
  const n = (v: number) => v.toFixed(6);
  return `matrix3d(${n(a / w)},${n(d / w)},0,${n(g / w)},${n(b / h)},${n(e / h)},0,${n(k / h)},0,0,1,0,${n(c)},${n(f)},0,1)`;
}

export function shopReady() {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData) return false;
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

type Info = { day: number; hour: number; minute: number; open: boolean; next: string };
const STEPS: [number, string][] = [
  [0, 'Fim de tarde no hipercentro'],
  [NIGHT.wait[0], 'Esperando dar 20h'],
  [NIGHT.close[0], '20h: as lojas fecham'],
  [NIGHT.deliver[0] + 0.01, 'Colocação liberada'],
  [NIGHT.deliver[0] + 0.17, 'Caçamba na calçada'],
];

export function startShop(root: HTMLElement, api: { info: () => Info; selected: () => number }) {
  const stage = root.querySelector<HTMLElement>('[data-shop-stage]');
  const canvas = root.querySelector<HTMLCanvasElement>('[data-shop-canvas]');
  const step = root.querySelector<HTMLElement>('[data-shop-step]');
  const head = root.querySelector<HTMLElement>('.hiper__head');
  const notice = root.querySelector<HTMLElement>('.hiper__notice');
  const lock = root.querySelector<SVGSVGElement>('[data-hiper-lock]');
  if (!stage || !canvas || !step || !head || !notice || !lock) return () => {};
  const html = document.documentElement;
  const mobile = isMobile();
  root.dataset.shop = 'on';
  // the head, the notice and the padlock go into the stage (back where they were on teardown)
  const homes = [head, notice, lock].map((el) => ({ el, parent: el.parentNode!, next: el.nextSibling }));
  stage.append(head, notice, lock);

  let ready = false;
  let scene: TruckScene | null = null, dead = false, visible = false, target = 0, span = 1, lastStep = '';
  let w = stage.clientWidth, h = stage.clientHeight;
  const hv = { v: 0 };
  // one scroll for all of it, from the top entering the screen: the way in (b: the scene built while the stage
  // comes up, then BUILD.svh locked), then the story (H)
  const st = ScrollTrigger.create({
    trigger: root, start: 'top bottom', end: 'bottom bottom', invalidateOnRefresh: true,
    onUpdate: (s) => { target = s.progress; span = Math.max(1, s.end - s.start); },
    onRefresh: (s) => { span = Math.max(1, s.end - s.start); },
  });
  const vis = ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
  let asked = false;
  const load = () => {
    if (asked) return;
    asked = true;
    return import('../scene/truck')
      .then((m) => m.createTruckScene(canvas, { mobile, base: import.meta.env.BASE_URL, mode: 'night' }))
      .then((s) => {
        if (dead) { s.dispose(); return; }
        scene = s;
        s.resize(w, h);
        measure();
        // drawn only once warm (shaders compiled, textures up): until then the poster shows, not an empty clear
        return s.warm().then(() => { if (!dead) { ready = true; canvas.classList.add('is-ready'); } });
      })
      .catch((e) => { console.warn('shop: 3D off', e); teardown(); ScrollTrigger.refresh(); });
  };
  const pre = ScrollTrigger.create({ trigger: root, start: 'top bottom+=200%', once: true, onEnter: load });

  // Over Materiais: its stage holds its last frame (Materiais proibidos) for the build's length (--tail, it lets
  // its list go meanwhile: motion/carga.ts), and this section is pulled up over it by its stage + that tail, so
  // it is pinned at the top, still empty and see-through, when the tail starts: the city is built over the page.
  const prev = root.previousElementSibling as HTMLElement | null;
  const over = () => !!prev && prev.hasAttribute('data-carga');
  const layout = () => {
    if (!prev) return;
    if (!over()) { prev.style.removeProperty('--tail'); prev.style.marginBottom = ''; return; }
    const sh = stage.offsetHeight || innerHeight, tail = Math.round((sh * BUILD.svh) / 100);
    prev.style.setProperty('--tail', `${tail}px`);
    const prevStage = prev.querySelector<HTMLElement>('.mat__stage')?.offsetHeight || innerHeight;
    prev.style.marginBottom = `${-Math.round(prevStage + tail)}px`;
  };
  layout();
  ScrollTrigger.addEventListener('refreshInit', layout);
  ScrollTrigger.refresh();

  // the padlock (DOM, the keyhole's) on the closed door, where the final camera sees the sill
  const place = () => {
    if (!scene?.shop) return;
    const p = scene.projectFinal(scene.shop.lock, w, h);
    const lw = Math.max(26, p.pxPerM * 0.22); // a big padlock (it is the way into the next section)
    lock.style.width = `${lw.toFixed(1)}px`;
    lock.style.left = `${(p.x - lw / 2).toFixed(1)}px`;
    lock.style.top = `${(p.y - lw * 0.4).toFixed(1)}px`;
    root.dispatchEvent(new Event('hiper:lock')); // the keyhole (motion/comunicado.ts) measures it
  };
  // the free part of the screen for the shop's frames: right of (desktop) or under (narrow) the head, above the
  // bottom bar, above the week card (phones). Measured from the DOM, so it holds at any size.
  // desktop (wide): the rule is a lambe-lambe poster pasted on the wall left of the shop (mapped onto it like the
  // notice was on the door), so the final view takes the wall in and the door keeps only its clock and sign
  const wallMode = () => !mobile && w >= 900;
  let wall = false;
  const measure = () => {
    if (!scene) return;
    wall = wallMode();
    if (wall) root.dataset.wall = ''; else delete root.dataset.wall;
    if (!wall) head.style.transform = '';
    const sr = stage.getBoundingClientRect();
    const box = { l: w, t: h, r: 0, b: 0 };
    // desktop: the head is a card (its whole box); phones: the kicker and the status line
    (mobile ? [...head.querySelectorAll<HTMLElement>('.hiper__kicker, .hiper__lead, .hiper__panel')] : [head]).forEach((el) => {
      if (getComputedStyle(el).display === 'none') return;
      const r = el.getBoundingClientRect();
      box.l = Math.min(box.l, r.left - sr.left); box.t = Math.min(box.t, r.top - sr.top);
      box.r = Math.max(box.r, r.right - sr.left); box.b = Math.max(box.b, r.bottom - sr.top);
    });
    const side = Math.max(16, Math.min(box.l < w ? box.l : w * 0.05, w * 0.05)); // the page's gutter
    const gap = Math.max(18, Math.min(w, h) * 0.035);
    const foot = Math.min(step.getBoundingClientRect().top - sr.top, h * 0.9) - gap; // the step / the bottom bar
    let f: { l: number; t: number; r: number; b: number };
    if (wall) {
      const hb = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? h * 0.1;
      f = { l: side, t: Math.max(h * 0.11, hb - sr.top + gap * 0.5), r: w - side, b: foot }; // the whole screen: no card
    } else if (mobile) {
      const n = notice.getBoundingClientRect();
      f = { l: side * 0.5, t: box.b + gap, r: w - side * 0.5, b: Math.min(foot, n.top - sr.top - gap * 1.4) };
    } else if (w >= 900) {
      f = { l: box.r + gap * 2, t: Math.max(box.t, h * 0.06), r: w - side, b: foot }; // the head, a column on the left
    } else {
      f = { l: side, t: box.b + gap, r: w - side, b: foot }; // the head, a band on top
    }
    scene.setFrame({ l: f.l / w, t: f.t / h, r: f.r / w, b: f.b / h }, wall);
    place();
  };
  const ro = new ResizeObserver(() => { w = stage.clientWidth; h = stage.clientHeight; scene?.resize(w, h); measure(); });
  ro.observe(stage);

  // the sign's faces and the dial: redrawn only when what they say changes
  let signKey = '', dialKey = '', drawnKey = '', stillOnce = false;
  const today = () => api.info().day;
  const drawSign = (k: string, front: { title: string[]; note: string; k: string }, back: { title: string[]; note: string; k: string }) => {
    if (!scene?.shop || k === signKey) return;
    signKey = k;
    scene.shop.setSign({ ...front, bg: '#f2f1ec' }, { ...back, bg: '#f5c518' });
  };
  const onDay = () => { dialKey = ''; };
  root.addEventListener('hiper:day', onDay);

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const bgDay = [217, 216, 211], bgNight = [14, 16, 21];
  let bgKey = '';

  const tick = (time: number) => {
    if (!visible) return;
    const r = gsap.ticker.deltaRatio();
    hv.v += (target - hv.v) * (1 - Math.pow(0.85, r));
    if (Math.abs(target - hv.v) < 0.00005) hv.v = target;
    // the top comes up the screen unseen (b = 0), the city is built once it is pinned, then the story
    const px = hv.v * span, bPx = (h * BUILD.svh) / 100, inPx = innerHeight + bPx;
    const B = clamp01((px - innerHeight) / bPx);
    const H = clamp01((px - inPx) / Math.max(1, span - inPx));
    const cv = B > 0.0005 ? 'visible' : 'hidden';
    if (canvas.style.visibility !== cv) canvas.style.visibility = cv;

    // the stage: see-through while it is built over Materiais (its text leaves), the page's concreto once built,
    // then from it to the night
    const k = smooth(range(H, NIGHT.dusk[0], NIGHT.dusk[1]));
    const fill = smooth(range(B, 0.55, 0.9));
    const bg = `${bgDay.map((c, i) => Math.round(lerp(c, bgNight[i], k))).join(',')},${fill.toFixed(3)}`;
    if (bg !== bgKey) { bgKey = bg; stage.style.background = `rgba(${bg})`; }
    const ink = k > 0.45 ? 'asfalto' : 'concreto';
    if (html.dataset.head !== ink) html.dataset.head = ink;
    if (step.dataset.ink !== ink) step.dataset.ink = ink; // the narration reads on the concreto as on the night

    // narration (then the rule takes over)
    let label = B < 1 ? 'Rumo ao hipercentro' : STEPS[0][1];
    if (B >= 1) for (const [at, l] of STEPS) if (H >= at) label = l;
    if (label !== lastStep) { step.textContent = label; lastStep = label; }
    const sv = (range(B, 0.3, 0.42) * (1 - range(H, NIGHT.rule[0] - 0.02, NIGHT.rule[0] + 0.02))).toFixed(3);
    if (step.style.opacity !== sv) step.style.opacity = sv;

    // the story's time: 19:30 → 20:00 while it waits; then back to the real time once square in front
    const info = api.info();
    const story = 19.5 + 0.5 * smooth(range(H, NIGHT.wait[0], NIGHT.wait[1]));
    const real = info.hour + info.minute / 60;
    const toReal = smooth(range(H, NIGHT.rule[0], NIGHT.rule[1]));
    const hours = lerp(story, real < 12 && story > 18 ? real + 24 : real, toReal) % 24;
    const minutes = (hours % 1) * 60;
    const closed = smooth(range(H, NIGHT.close[0] + 0.04, NIGHT.close[1]));
    // the sign: fora do horário → liberada at 20 hr (story); then the real state
    const flip = lerp(closed, info.open ? 1 : 0, toReal);

    if (scene?.shop && ready) {
      // dial: the day shown (the story's today, then the chosen day), the hour now, the window lighting at 20 hr
      const realPhase = H > NIGHT.rule[0];
      const day = realPhase ? api.selected() : today();
      const nowH = realPhase ? (day === info.day ? info.hour : null) : Math.floor(hours);
      const dk = `${day}|${nowH}`;
      if (dk !== dialKey) { dialKey = dk; scene.shop.setDial(day, nowH); }
      const storyMin = Math.round(minutes);
      const t = realPhase ? `${pad(info.hour)}:${pad(info.minute)}` : `${pad(hours)}:${pad(storyMin % 60)}`;
      if (realPhase) {
        drawSign(`real|${t}|${info.next}`,
          { k: `Agora em BH · ${t}`, title: ['Fora do', 'horário'], note: info.open ? '' : info.next },
          { k: `Agora em BH · ${t}`, title: ['Caçamba', 'liberada'], note: info.open ? info.next : '' });
      } else {
        drawSign(`story|${t}`,
          { k: `Agora em BH · ${t}`, title: ['Fora do', 'horário'], note: 'A colocação no hipercentro libera hoje às 20h.' },
          { k: 'Agora em BH · 20:00', title: ['Caçamba', 'liberada'], note: 'Pode colocar, permanecer e retirar até amanhã às 7h.' });
      }
      scene.state.h = H;
      scene.state.b = B;
      scene.state.hour = hours;
      scene.state.minute = minutes;
      scene.state.flip = flip;
      scene.state.t = time;
      scene.state.mx = idle.x;
      scene.state.my = idle.y;
      // drawn only when something moves: once square in front of the door (and during the keyhole dive, which
      // zooms this very canvas) the scene is still, so it is not redrawn every frame
      const still = H >= NIGHT.rule[1] - 0.005;
      if (still && !stillOnce) { stillOnce = true; root.dispatchEvent(new Event('hiper:still')); } // the next section may load now
      const key = still ? `${H.toFixed(4)}|${hours.toFixed(3)}|${flip.toFixed(3)}|${signKey}|${dialKey}|${w}x${h}` : '';
      if (!still || key !== drawnKey) { drawnKey = key; scene.render(); }

      // the rule: the head, the notice on the door, the padlock
      // the head with the shop front; the notice and the padlock once in at the door
      const hk = smooth(range(H, NIGHT.rule[0] + 0.02, NIGHT.rule[0] + 0.06));
      const rk = smooth(range(H, NIGHT.rule[1] - 0.03, NIGHT.rule[1] + 0.02));
      head.style.opacity = hk.toFixed(3);
      head.style.visibility = hk > 0.01 ? 'visible' : 'hidden';
      if ((hk > 0.6) !== (head.dataset.in === '')) { if (hk > 0.6) head.dataset.in = ''; else delete head.dataset.in; }
      if (wall && hk > 0.01) {
        const q = scene.wallQuad(w, h);
        if (q) head.style.transform = quadMatrix(head.offsetWidth, head.offsetHeight, q);
      }
      notice.style.visibility = !wall && rk > 0.01 ? 'visible' : 'hidden';
      notice.style.opacity = rk.toFixed(3);
      if (!mobile && !wall && rk > 0.01) {
        const q = scene.noticeQuad(w, h);
        if (q) notice.style.transform = quadMatrix(notice.offsetWidth, notice.offsetHeight, q);
      }
      const lk = range(H, NIGHT.rule[1] - 0.02, NIGHT.rule[1] + 0.03);
      lock.style.visibility = lk > 0.01 ? 'visible' : 'hidden';
      lock.style.transform = `translate3d(0, ${((1 - smooth(lk)) * -10).toFixed(1)}px, 0)`;
    }
  };
  gsap.ticker.add(tick);

  const teardown = () => {
    dead = true;
    gsap.ticker.remove(tick);
    st.kill(); vis.kill(); pre.kill(); ro.disconnect();
    root.removeEventListener('hiper:day', onDay);
    ScrollTrigger.removeEventListener('refreshInit', layout);
    if (prev) { prev.style.removeProperty('--tail'); prev.style.marginBottom = ''; }
    scene?.dispose(); scene = null;
    delete root.dataset.shop;
    delete root.dataset.wall;
    for (const { el, parent, next } of homes) parent.insertBefore(el, next);
    for (const el of [head, notice, step, stage]) el.style.cssText = '';
    delete step.dataset.ink;
    canvas.classList.remove('is-ready');
    lock.style.cssText = '';
  };
  return teardown;
}
