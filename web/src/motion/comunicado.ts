// Cuidado com golpes, "área isolada":
// 1. The stage locks (sticky) and two caution tapes printed "CUIDADO COM GOLPES" are pulled across it, one after
//    the other, in an X: each comes off its roll a little slack (sagging), and when it reaches the far side it
//    is pulled taut with a jolt (a short wobble, the stage shakes). The giant ATENÇÃO sits behind them.
// 2. "Verifique antes de pagar": the checker compares a contact with the official channels (data/verify.ts)
//    and stamps the answer. It works with reduced motion too (the stamp just appears).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile } from '../engine';
import { idle } from './idle';
import type { PairScene } from '../scene/pair';
import { verify } from '../data/verify';
import { site } from '../data/site';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth = (t: number) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
const inOutQuad = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// ── THE KEYHOLE ─────────────────────────────────────────────────────────────────────────────────────────────────
// The way in from the Zona Hipercentral: the shop door is down and padlocked. When the curb reaches the bottom of
// the screen the door stops and the camera dives into the padlock's keyhole: through it, red, an alarm light
// turning and ATENÇÃO; the hole grows until it is the whole screen, and the caution tapes are pulled across.
// - this section rides up one screen over the end of the door (CSS: .com[data-keyhole]) and is clipped to the
//   keyhole, a path in screen space; the door (its pin-spacer box) is held still and scaled about the keyhole;
// - the padlock itself is redrawn in a fixed SVG over both (vector, sharp at any zoom), its keyhole cut out.
const SVGNS = 'http://www.w3.org/2000/svg';
const KX = 20, KY = 34, KR = 3.2; // the keyhole in the padlock's units (viewBox 0 0 40 52, components/Hipercentro.astro)
// one outline (round head + flared slot), so it cuts cleanly with any fill rule
const hole = (x: number, y: number, k: number) => {
  const r = KR * k, t = 1.4 * k, b = 2.3 * k, h = 9 * k, dy = Math.sqrt(r * r - t * t), f = (n: number) => n.toFixed(2);
  return `M${f(x + t)} ${f(y + dy)} A${f(r)} ${f(r)} 0 1 0 ${f(x - t)} ${f(y + dy)} L${f(x - b)} ${f(y + h)} L${f(x + b)} ${f(y + h)} Z`;
};
const BODY = `M7 22 H33 A3 3 0 0 1 36 25 V47 A3 3 0 0 1 33 50 H7 A3 3 0 0 1 4 47 V25 A3 3 0 0 1 7 22 Z ${hole(KX, KY, 1)}`;

function keyhole(root: HTMLElement) {
  const prev = root.previousElementSibling as HTMLElement | null;
  const hiper = prev?.matches('[data-hiper]') ? prev : prev?.querySelector<HTMLElement>(':scope > [data-hiper]');
  const lock = hiper?.querySelector<SVGSVGElement>('[data-hiper-lock]');
  const sill = hiper?.querySelector<HTMLElement>('.hiper__sill');
  const door = hiper?.querySelector<HTMLElement>('[data-hiper-door]');
  const stage = root.querySelector<HTMLElement>('[data-com-stage]');
  if (!hiper || !lock || !sill || !door || !stage) return;
  // the door's outer box: GSAP's pin-spacer when the door is pinned (it owns the pinned element's transforms)
  const box = hiper.parentElement?.classList.contains('pin-spacer') ? hiper.parentElement : hiper;
  const alert = root.querySelector<HTMLElement>('[data-com-alert]');
  const beacon = root.querySelector<HTMLElement>('[data-com-beacon]');
  const html = document.documentElement;
  root.dataset.keyhole = 'on';
  const Z = () => Math.round(innerHeight * (isMobile() ? 0.8 : 0.95)); // the length of the dive
  const setZ = () => root.style.setProperty('--kz', `${Z()}px`);
  setZ();

  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('class', 'com-lock');
  svg.setAttribute('aria-hidden', 'true');
  // the padlock in its own units; zoomed by a CSS transform on the <svg> itself (an SVG transform attribute would
  // send the SVG through layout every frame)
  svg.setAttribute('viewBox', '0 0 40 52');
  svg.innerHTML = `<defs>
    <linearGradient id="kl-brass" x1="0" y1="0" x2="0.55" y2="1"><stop offset="0" stop-color="#e6c25e"/><stop offset="0.42" stop-color="#b8912a"/><stop offset="1" stop-color="#6a5013"/></linearGradient>
    <linearGradient id="kl-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d7075"/><stop offset="0.5" stop-color="#cfd2d6"/><stop offset="1" stop-color="#7d8085"/></linearGradient>
    <radialGradient id="kl-glow" cx="${KX}" cy="${KY + 1}" r="15" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff4a33" stop-opacity="0.95"/><stop offset="0.3" stop-color="#e3170e" stop-opacity="0.5"/><stop offset="1" stop-color="#e3170e" stop-opacity="0"/></radialGradient>
    <clipPath id="kl-clip"><path clip-rule="evenodd" d="${BODY}"/></clipPath>
  </defs>
  <path class="s" d="M11 24 V15 a9 9 0 0 1 18 0 V24"/><path class="b" fill-rule="evenodd" d="${BODY}"/><rect class="o" x="4" y="22" width="32" height="28" rx="3"/><rect x="0" y="18" width="40" height="36" fill="url(#kl-glow)" clip-path="url(#kl-clip)" opacity="0" data-glow/>`;
  const host = root.parentElement || document.body;
  host.appendChild(svg);
  // the zoomed door must not widen the page: on phones overflow to the side makes the browser zoom the page out
  const hostOverflow = host.style.overflowX;
  host.style.overflowX = 'clip';
  const glow = svg.querySelector('[data-glow]')!;

  // natural geometry (no zoom), from layout, measured on refresh only: px per padlock unit, the keyhole inside the
  // box, and relative to this section's top (the box ends where this section would start without the overlap).
  // Nothing is read from layout while scrolling: the section's top comes from the trigger's cached start and
  // the scroll position GSAP already has for the frame.
  let base = 1, kBox = { x: 0, y: 0 }, rel = { x: 0, y: 0 }, dBottom = 0, vw = innerWidth, vh = innerHeight;
  // inline styles/attributes are written only when their value changes
  const memo = new Map<string, string>();
  const put = (key: string, write: (v: string) => void, v: string) => { if (memo.get(key) !== v) { memo.set(key, v); write(v); } };
  const boxStyle = (prop: 'translate' | 'scale' | 'transformOrigin' | 'visibility' | 'willChange', v: string) => put(`box.${prop}`, (x) => { box.style[prop] = x; }, v);
  // the door as one composited layer, made only at ×1 just before the dive (see LAYERS in render)
  let promoted = false;
  const promote = (on: boolean) => { if (promoted !== on) { promoted = on; boxStyle('willChange', on ? 'transform' : ''); } };
  // while the door is (or has been) zoomed, none of its parts keeps its own layer (CSS: .hiper[data-dive]):
  // such a layer keeps the resolution it was drawn at, so drawn at ×50 and shown again at ×1 it is enormous
  const diving = (v: string) => put('diving', (x) => { if (x) hiper.dataset.dive = x; else delete hiper.dataset.dive; }, v);
  const clip = (v: string) => put('clip', (x) => { root.style.clipPath = x; }, v);
  const lockVis = (v: string) => put('lock', (x) => { lock.style.visibility = x; }, v);
  const svgVis = (v: string) => put('svg', (x) => { svg.style.visibility = x; }, v);
  const head = (v: string) => { if (html.dataset.head !== v) html.dataset.head = v; };
  const dive = (v: string) => put('dive', (x) => { if (x) root.dataset.dive = x; else delete root.dataset.dive; }, v);
  const clearDoor = () => {
    boxStyle('translate', ''); boxStyle('scale', ''); boxStyle('transformOrigin', ''); boxStyle('visibility', '');
    lockVis(''); svgVis('');
  };
  const measure = () => {
    memo.clear();
    promoted = false; box.style.willChange = '';
    box.style.translate = ''; box.style.scale = ''; box.style.transformOrigin = ''; box.style.visibility = '';
    lock.style.visibility = ''; svg.style.visibility = ''; root.style.clipPath = '';
    vw = innerWidth; vh = innerHeight;
    const lr = lock.getBoundingClientRect();
    base = lr.width / 40;
    const stage3d = hiper.dataset.shop ? hiper.querySelector<HTMLElement>('[data-shop-stage]') : null;
    if (stage3d && lock.style.left) {
      // the 3D shop (motion/shop.ts): the padlock sits in the sticky stage, placed for the final camera; when
      // this section's dive begins that stage has come to rest at the bottom of the section
      const stageTop = hiper.offsetHeight - stage3d.offsetHeight;
      kBox = { x: parseFloat(lock.style.left) + KX * base, y: stageTop + parseFloat(lock.style.top) + KY * base };
    } else {
      const sr = sill.getBoundingClientRect();
      const inHiper = { x: sill.offsetLeft + (lr.left - sr.left) + KX * base, y: door.offsetTop + sill.offsetTop + (lr.top - sr.top) + KY * base };
      const lift = box === hiper ? 0 : box.offsetHeight - hiper.offsetHeight; // the pinned door sits at the end of its spacer
      kBox = { x: inHiper.x, y: lift + inHiper.y };
    }
    dBottom = box.offsetHeight - kBox.y; // keyhole → the door's bottom edge (the curb), unzoomed
    rel = { x: kBox.x, y: kBox.y - box.offsetHeight - (parseFloat(getComputedStyle(root).marginTop) || 0) };
  };

  // top = this section's top on screen
  const render = (top: number) => {
    const t = -top / Z();
    if (top >= vh || t > 1.6) { // out of the way: everything back to normal
      clearDoor();
      promote(false);
      diving(t > 0 ? 'deep' : ''); // past it the door stays flat until it is back at ×1 (t <= 0)
      // the section always keeps a clip (hidden before, whole after): adding/removing one mid-scroll rebuilt
      // the layers under it (a hitch)
      clip(t > 0 ? 'inset(0)' : 'inset(0 0 100% 0)');
      dive('');
      if (beacon) put('beacon', (x) => { beacon.style.opacity = x; }, t > 0 ? '0' : '');
      if (alert && t < 0) put('alert', () => { alert.style.cssText = ''; }, '');
      return;
    }
    const u = clamp01(t);
    dive(t < 1 ? 'in' : 'out');
    if (beacon) put('beacon', (x) => { beacon.style.opacity = x; }, (1 - range(t, 1, 1.5)).toFixed(2));
    if (alert) put('alert', (x) => { const [o, sc] = x.split('|'); alert.style.opacity = o; alert.style.transform = `scale(${sc})`; },
      `${(0.3 + 0.7 * smooth(range(u, 0.25, 1))).toFixed(3)}|${(1.35 - 0.35 * outCubic(u)).toFixed(4)}`);
    if (t <= 0) { // the door still scrolls up: plain door, this section hidden
      clearDoor();
      // LAYERS. Right before the dive, at ×1: the door's own layers are flattened into it and it becomes one
      // composited layer, so the zoom costs no repaint. That layer keeps the resolution it was made at (×1):
      // the zoom shows it soft, never a texture too big. Coming back from above (already zoomed) it is not
      // promoted: a layer made at ×50 and shown again at ×1 was a 12–30 s stall; it is repainted there instead.
      const near = t > -0.12;
      diving(near ? 'on' : '');
      promote(near);
      clip('inset(0 0 100% 0)');
      head('asfalto'); // the door is under the header here (scrolling either way)
      return;
    }
    // the keyhole: where it was when the dive began, drifting to the middle of the screen
    const k0 = rel;
    const m = smooth(u / 0.7);
    const c = { x: k0.x + (vw / 2 - k0.x) * m, y: k0.y + (vh * 0.5 - k0.y) * m };
    // the scale from the hole's size at the screen's middle (the target), so it does not depend on the clamp below
    const farMid = Math.hypot(Math.max(c.x, vw - c.x), vh * 0.5);
    const sMax = (farMid * 1.25) / (KR * base); // at the end the hole's round part covers the screen
    const s = Math.exp(Math.log(sMax) * inOutQuad(u));
    // the keyhole only rises as far as the zoom has pushed the door's bottom edge (the curb) off the screen:
    // below it there is nothing to show
    c.y = Math.max(c.y, vh - dBottom * s);
    const far = Math.max(Math.hypot(c.x, c.y), Math.hypot(vw - c.x, c.y), Math.hypot(c.x, vh - c.y), Math.hypot(vw - c.x, vh - c.y));
    const k = base * s, r = KR * k;
    if (u >= 1 || r > far * 1.08) { // through: the hole is the screen
      clip('inset(0)'); svgVis('hidden'); boxStyle('visibility', 'hidden'); diving('deep');
      head('vermelho');
      return;
    }
    clip(`path('${hole(c.x, c.y - top, k)}')`);
    svgVis('visible');
    svg.style.transform = `translate(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px) scale(${k.toFixed(4)}) translate(${-KX}px, ${-KY}px)`;
    put('glow', (x) => glow.setAttribute('opacity', x), (smooth(u / 0.2) * (1 - smooth((u - 0.35) / 0.3))).toFixed(2));
    lockVis('hidden');
    // the door: held still (it would scroll up by -top), scaled about the keyhole; once the padlock's body
    // covers the screen the door is not drawn at all
    // no layer of its own inside the door while it is zoomed (see `diving` and LAYERS above)
    // past ×1.2 the door's blurred shadows go (at ×50 a 26 px blur is 1300 px: very costly, and invisible)
    diving(s > 1.2 ? 'deep' : 'on');
    const covered = c.x - 16 * k <= 0 && c.x + 16 * k >= vw && c.y - 12 * k <= 0 && c.y + 16 * k >= vh;
    boxStyle('visibility', covered ? 'hidden' : '');
    if (!covered) {
      boxStyle('transformOrigin', `${kBox.x.toFixed(2)}px ${kBox.y.toFixed(2)}px`);
      boxStyle('translate', `${(c.x - k0.x).toFixed(2)}px ${(c.y - k0.y - top).toFixed(2)}px`);
      boxStyle('scale', s.toFixed(4));
    }
    head(r > c.y ? 'vermelho' : 'asfalto');
  };

  // driven by its own trigger, from this section's top entering the screen to the end of the dive (+60%).
  // "top bottom": at the start the top is at vh, so on screen top = start + vh - scroll (no layout read)
  const fromTrigger = (self: ScrollTrigger) => render(self.start + vh - self.scroll());
  const st = ScrollTrigger.create({
    trigger: root, start: 'top bottom', end: () => `top+=${Math.round(Z() * 1.6)} top`,
    onUpdate: fromTrigger, onToggle: fromTrigger,
  });
  const onInit = () => { clearDoor(); clip(''); setZ(); };
  // after every refresh (the "refresh" event comes once all triggers are recalculated): re-measure, re-draw
  const onRefreshed = () => { measure(); fromTrigger(st); };
  ScrollTrigger.addEventListener('refreshInit', onInit);
  ScrollTrigger.addEventListener('refresh', onRefreshed);
  hiper.addEventListener('hiper:lock', onRefreshed); // the 3D shop placed (or moved) its padlock
  onRefreshed();
  return () => {
    st.kill();
    ScrollTrigger.removeEventListener('refreshInit', onInit);
    ScrollTrigger.removeEventListener('refresh', onRefreshed);
    hiper.removeEventListener('hiper:lock', onRefreshed);
    memo.clear();
    box.style.translate = ''; box.style.scale = ''; box.style.transformOrigin = ''; box.style.visibility = ''; box.style.willChange = '';
    lock.style.visibility = '';
    svg.remove();
    host.style.overflowX = hostOverflow;
    root.style.clipPath = '';
    root.style.removeProperty('--kz');
    delete root.dataset.keyhole; delete root.dataset.dive; delete hiper.dataset.dive;
    if (beacon) beacon.style.cssText = '';
  };
}

// ── THE PAIR ────────────────────────────────────────────────────────────────────────────────────────────────────
// In the red room, the real caçamba (left, the fleet paint) and a scammer's fake (right) are lowered in; the
// tapes are pulled across the fake one and it is stamped GOLPE; then the checker comes into the stage: an
// official contact makes the real one hop and get stamped, any other number is sprayed on the fake one.
type Part = { el: HTMLElement; i: number };
type PairHooks = { layout: (p: number, parts: Part[], P: number) => void; hit: () => void; dispose: () => void };
// the whole stage's progress P: the pair and the checker (moment 1), the rules (2), the official channels (3)
// (P runs over 4.2 screens on desktop, 3.7 on phones: CSS .com[data-pair] .com__intro)
const P1 = 0.33;

// a box of w×h px mapped onto a screen quad (TL, TR, BR, BL): a homography as a CSS matrix3d (origin 0 0)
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

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

function pairScene(root: HTMLElement): PairHooks | null {
  const stage = root.querySelector<HTMLElement>('[data-com-stage]');
  const canvas = root.querySelector<HTMLCanvasElement>('[data-com-canvas]');
  const form = root.querySelector<HTMLFormElement>('[data-com-verify]');
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!stage || !canvas || !form || saveData || !webglOK()) return null;
  root.dataset.pair = 'on';
  // the tape under the caçamba runs in a loop: its second run is a copy made here (the markup holds the words once)
  const run = root.querySelector<HTMLElement>('.com__doc-run');
  const runCopy = run?.cloneNode(true) as HTMLElement | undefined;
  if (run && runCopy) { runCopy.setAttribute('aria-hidden', 'true'); run.after(runCopy); }
  const mobile = isMobile();
  const tagReal = root.querySelector<HTMLElement>('[data-com-tag="real"]');
  const tagFake = root.querySelector<HTMLElement>('[data-com-tag="fake"]');
  const slam = root.querySelector<HTMLElement>('[data-com-slam]');
  const verdict = root.querySelector<HTMLElement>('[data-com-verdict]');
  const tapesBox = root.querySelector<HTMLElement>('.com__tapes');
  const sub = root.querySelector<HTMLElement>('[data-com-sub]');
  const rulesK = root.querySelector<HTMLElement>('[data-com-rules-k]');
  const rules = [...root.querySelectorAll<HTMLElement>('[data-com-rule]')];
  const ruleBodies = rules.map((r) => r.querySelector<HTMLElement>('.com__rule-body')!);
  const ruleTaut = rules.map(() => false);
  const doc = root.querySelector<HTMLElement>('[data-com-doc]');
  const plate = root.querySelector<HTMLElement>('[data-com-plate]');
  // the checker moves into the stage (back where it was on teardown)
  const home = form.parentElement!, next = form.nextSibling;
  stage.append(form);

  let scene: PairScene | null = null, dead = false, canvasOn = true;
  const tapeMemo: string[] = [];
  let formMemo = '';
  let w = stage.clientWidth, h = stage.clientHeight;
  // the official channels, painted on the real one's far side as a decal (it takes the ribs and the light);
  // the DOM plate stays on top of it, transparent, for the links and for screen readers
  const paintChannels = async (sc: PairScene) => {
    if (!plate || dead) return;
    try { await document.fonts.ready; } catch { /* fallback faces */ }
    type Item = { text: string; x: number; y: number; w: number; h: number; kind: 'label' | 'value' | 'mail' };
    let items: Item[] = [];
    if (!mobile) {
      // exactly where the DOM plate has them (its own 1000×360 box, before the matrix3d)
      const pos = (el: HTMLElement) => {
        let x = 0, y = 0, n: HTMLElement | null = el;
        while (n && n !== plate) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
        return { x, y, w: el.offsetWidth, h: el.offsetHeight };
      };
      plate.querySelectorAll<HTMLElement>('dt').forEach((el) => items.push({ text: el.textContent?.trim() || '', ...pos(el), kind: 'label' }));
      plate.querySelectorAll<HTMLElement>('dd > a.stencil, dd.stencil').forEach((el) => items.push({ text: el.textContent?.trim() || '', ...pos(el), kind: 'value' }));
      plate.querySelectorAll<HTMLElement>('.com__plate-mail').forEach((el) => items.push({ text: el.textContent?.trim() || '', ...pos(el), kind: 'mail' }));
    } else {
      // phones show the channels as a list: the paint uses the desktop layout
      const t = (sel: string) => [...plate.querySelectorAll<HTMLElement>(sel)].map((e) => e.textContent?.trim() || '');
      const [l1, l2, l3, l4, l5] = t('dt');
      const [v1, v2, v4] = t('dd > a.stencil');
      const v3 = t('dd.stencil')[0] || '';
      const [m1, m2] = t('.com__plate-mail');
      items = [
        { text: l1, x: 54, y: 50, w: 0, h: 21, kind: 'label' }, { text: v1, x: 54, y: 73, w: 0, h: 52, kind: 'value' },
        { text: l2, x: 54, y: 143, w: 0, h: 21, kind: 'label' }, { text: v2, x: 54, y: 166, w: 0, h: 52, kind: 'value' },
        { text: l3, x: 54, y: 236, w: 0, h: 21, kind: 'label' }, { text: v3, x: 54, y: 259, w: 0, h: 52, kind: 'value' },
        { text: l4, x: 500, y: 85, w: 0, h: 21, kind: 'label' }, { text: v4, x: 500, y: 108, w: 0, h: 52, kind: 'value' },
        { text: l5, x: 500, y: 178, w: 0, h: 21, kind: 'label' }, { text: m1, x: 500, y: 201, w: 0, h: 33, kind: 'mail' }, { text: m2 || '', x: 500, y: 236, w: 0, h: 33, kind: 'mail' },
      ];
    }
    const bodyFont = getComputedStyle(document.body).fontFamily;
    await sc.paintFar((ctx, cw, ch) => {
      ctx.save();
      // the plate's box on the side: the same rectangle the DOM plate is mapped onto (scene/pair.ts farQuad)
      ctx.translate(cw * 0.13, ch * 0.14);
      ctx.scale((cw * 0.74) / 1000, (ch * 0.66) / 360);
      for (const it of items) {
        if (!it.text) continue;
        const size = it.kind === 'label' ? 21 : it.kind === 'value' ? 52 : 27;
        ctx.font = it.kind === 'mail' ? `700 ${size}px ${bodyFont}` : `850 ${size}px Stencil, 'Stencil Fallback', sans-serif`;
        const color = it.kind === 'label' ? 'rgba(232, 230, 222, 0.85)' : '#f2c21a';
        const text = it.kind === 'mail' ? it.text : it.text.toUpperCase(); // stencil: caps only
        const mw = ctx.measureText(text).width || 1;
        const sx = it.w ? Math.min(1.25, it.w / mw) : 1;
        ctx.save();
        ctx.translate(it.x, it.y + it.h / 2);
        ctx.scale(sx, 1);
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.shadowColor = color; ctx.shadowBlur = 4; // overspray
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    });
    if (!dead) root.dataset.painted = 'on';
  };
  const load = () =>
    import('../scene/pair')
      .then((m) => m.createPairScene(canvas, { mobile, base: import.meta.env.BASE_URL }))
      .then(async (s) => {
        if (dead) { s.dispose(); return; }
        scene = s;
        s.resize(w, h);
        bands();
        await s.warm();
        await paintChannels(s);
      })
      .catch(() => { teardown(); ScrollTrigger.refresh(); });
  // built while the page above is still (the 3D shop parked in front of its door draws nothing then), or when
  // this section is near, whichever comes first (in small steps, see scene/pair.ts)
  let asked = false;
  const ask = () => { if (asked) return; asked = true; return load(); };
  const pre = ScrollTrigger.create({ trigger: root, start: 'top bottom+=60%', once: true, onEnter: ask });
  const prevSection = root.previousElementSibling as HTMLElement | null;
  prevSection?.addEventListener('hiper:still', ask, { once: true });
  // the free bands of the stage, measured from the layout (no transforms): the camera fits the caçambas into them
  const alertEl = root.querySelector<HTMLElement>('[data-com-alert]');
  const docT = root.querySelector<HTMLElement>('.com__doc-t');
  const docTape = root.querySelector<HTMLElement>('.com__doc-tape');
  const bands = () => {
    const gap = Math.max(16, h * 0.035);
    const tags = 46; // the labels under the caçambas
    const t1 = alertEl ? alertEl.offsetTop + alertEl.offsetHeight * 0.92 + gap : h * 0.36;
    const b1 = form.offsetTop - tags - gap;
    const t3 = docT ? docT.offsetTop + docT.offsetHeight + gap : h * 0.22;
    const under = mobile ? plate?.offsetTop ?? h * 0.6 : docTape?.offsetTop ?? h * 0.86;
    const b3 = under - gap * (mobile ? 1 : 1.6);
    scene?.setBands({ top: t1, bottom: Math.max(t1 + 80, b1) }, { top: t3, bottom: Math.max(t3 + 80, b3) });
  };
  const ro = new ResizeObserver(() => { w = stage.clientWidth; h = stage.clientHeight; scene?.resize(w, h); bands(); });
  ro.observe(stage);

  // the verdict stamp: on the real one (official) or on the fake one (anything else)
  let target: 'real' | 'fake' | null = null;
  const stampIn = { k: 0 };
  const spray = { k: 1 };
  const onVerdict = (e: Event) => {
    const { kind, raw } = (e as CustomEvent<{ kind: string; raw: string }>).detail;
    if (!scene || !verdict) return;
    gsap.killTweensOf([stampIn, spray, scene.react]);
    if (kind === 'official') {
      target = 'real';
      verdict.dataset.kind = 'official';
      verdict.innerHTML = 'Canal<br>oficial JM';
      gsap.fromTo(scene.react, { real: 0 }, { real: 1, duration: 0.7, ease: 'power2.out' });
      gsap.fromTo(stampIn, { k: 0 }, { k: 1, duration: 0.3, ease: 'power4.in', delay: 0.25 });
    } else if (kind === 'unknown') {
      target = 'fake';
      verdict.dataset.kind = 'unknown';
      verdict.innerHTML = 'Não é<br>da JM';
      // the pasted contact is sprayed on the fake one, then the stamp comes down and it shakes
      const t = raw.trim();
      const text = t.length > 18 ? `${t.slice(0, 17)}…` : t;
      scene.setFakeNumber(text, 0);
      const sc = scene;
      gsap.fromTo(spray, { k: 0 }, { k: 1, duration: 0.9, ease: 'power1.inOut', onUpdate: () => sc.sprayFake(spray.k) });
      gsap.fromTo(stampIn, { k: 0 }, { k: 1, duration: 0.3, ease: 'power4.in', delay: 0.95 });
      gsap.fromTo(scene.react, { fake: 0 }, { fake: 1, duration: 0.6, ease: 'power1.out', delay: 1.2 });
    } else {
      target = null;
    }
  };
  root.addEventListener('com:verdict', onVerdict);

  const last = new Map<HTMLElement, string>();
  const put = (el: HTMLElement | null, x: number, y: number, v: number, extra = '') => {
    if (!el) return;
    const key = v <= 0.01 ? 'off' : `${Math.round(x)}|${Math.round(y)}|${v.toFixed(2)}|${extra}`;
    if (last.get(el) === key) return;
    last.set(el, key);
    el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
    if (v <= 0.01) return;
    el.style.opacity = v.toFixed(3);
    el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) ${extra}`;
  };

  let dimMemo = '';
  const vis = (el: HTMLElement | null, v: number, tf = '') => {
    if (!el) return;
    const key = v <= 0.005 ? 'off' : `${v.toFixed(3)}|${tf}`;
    if (last.get(el) === key) return;
    last.set(el, key);
    el.style.visibility = v > 0.005 ? 'visible' : 'hidden';
    if (v <= 0.005) return;
    el.style.opacity = Math.min(1, v).toFixed(3);
    el.style.transform = tf;
  };
  // moments 2 and 3 (DOM): the rules pulled across on giant tapes, then the official channels
  // each rule's tape is pulled across the screen along its own length: in from one side, slowing to a stop (a
  // jolt as it goes taut), then on and out through the other side; long, overlapping windows, pure movement
  // the three hang still together, readable, for most of the moment (0.53 → 0.675, about half a screen); the entry and
  // the exit are short and close-packed
  const RULE_IN: [number, number][] = [[0.42, 0.49], [0.44, 0.51], [0.46, 0.53]];
  const RULE_OUT: [number, number][] = [[0.675, 0.715], [0.683, 0.723], [0.691, 0.731]];
  const inCubic = (t: number) => t * t * t;
  const moments = (P: number) => {
    // which moment (CSS: ATENÇÃO steps back for the rules and leaves for the channels)
    const m = P > 0.72 ? '3' : P > 0.42 ? '2' : '1';
    if (root.dataset.moment !== m) root.dataset.moment = m;
    const inK = smooth(range(P, 0.42, 0.47)), outK = smooth(range(P, 0.66, 0.72));
    vis(rulesK, inK * (1 - outK), `translate3d(0, ${((1 - inK) * 16 - outK * 16).toFixed(1)}px, 0)`);
    rules.forEach((el, i) => {
      const r = range(P, RULE_IN[i][0], RULE_IN[i][1]), o = range(P, RULE_OUT[i][0], RULE_OUT[i][1]);
      const dir = i === 1 ? -1 : 1; // 01 and 03 come from the left, 02 from the right
      // in: pulled along its own length, from off one side (vw) to its place; out: cut loose, it drops and fades
      // where it hangs (a sideways exit cropped the sentence in every frame of it)
      const x = -(1 - outCubic(r)) * 135 * dir;
      const drop = inCubic(o);
      // pulled taut with a jolt (on the tape's body: the tape itself is driven by the scroll)
      if (r >= 1 && !ruleTaut[i]) { ruleTaut[i] = true; gsap.fromTo(ruleBodies[i], { scaleY: 1.16 }, { scaleY: 1, duration: 0.6, ease: 'elastic.out(1.1, 0.35)' }); }
      else if (r < 0.95) ruleTaut[i] = false;
      vis(el, r > 0 && o < 1 ? 1 - smooth(o) : 0, `translate3d(${x.toFixed(2)}vw, ${(drop * 28).toFixed(2)}vh, 0) rotate(${(drop * dir * 4).toFixed(2)}deg)`);
    });
    // the claim and its tape come with moment 3, while the real one turns (the red room is never left with only
    // the caçamba in it); the channels themselves come once the painted side faces the visitor
    const dk = smooth(range(P, 0.735, 0.785));
    if (doc) { const v = dk > 0.005 ? 'visible' : 'hidden'; if (doc.style.visibility !== v) doc.style.visibility = v; const o = dk.toFixed(3); if (doc.style.opacity !== o) doc.style.opacity = o; }
    const pk = smooth(range(P, 0.88, 0.94));
    if (plate) { const v = pk > 0.005 ? '' : 'hidden'; if (plate.style.visibility !== v) plate.style.visibility = v; const o = pk.toFixed(3); if (plate.style.opacity !== o) plate.style.opacity = o; }
  };
  const layout = (p: number, parts: Part[], P: number) => {
    // moment 2 dims the scene; moment 3 brings it back
    const dim = 1 - smooth(range(P, 0.4, 0.45)) * (1 - smooth(range(P, 0.7, 0.75)));
    // the checker comes in at the end of moment 1 and goes when the rules come
    const ck = smooth(range(p, 0.84, 0.92)) * (1 - smooth(range(P, 0.395, 0.43)));
    const ckKey = ck.toFixed(3);
    if (ckKey !== formMemo) {
      formMemo = ckKey;
      form.style.visibility = ck > 0.01 ? 'visible' : 'hidden';
      form.style.opacity = ckKey;
      form.style.transform = `translate3d(0, ${((1 - ck) * 30).toFixed(1)}px, 0)`;
    }
    moments(P);
    if (!scene) return;
    // before the caçambas come in (the keyhole dive): no canvas, no render (a WebGL layer under the moving
    // keyhole clip made every frame of the dive heavy)
    const on = p > 0.001;
    if (on !== canvasOn) { canvasOn = on; canvas.style.visibility = on ? 'visible' : 'hidden'; }
    if (!on) return;
    const dimKey = dim.toFixed(3);
    if (dimKey !== dimMemo) { dimMemo = dimKey; canvas.style.opacity = dimKey; if (tapesBox) tapesBox.style.opacity = dimKey; }
    if (dim < 0.003) { // moment 2: only the rules on the red (the 3D is not drawn at all, its labels hidden)
      for (const el of [tagReal, tagFake, slam, verdict]) put(el, 0, 0, 0);
      return;
    }
    scene.state.lift = range(P, 0.72, 0.8);
    scene.state.orbit = range(P, 0.75, 0.9);
    scene.state.p = p;
    scene.state.t = performance.now() / 1000;
    scene.state.mx = idle.x;
    scene.state.my = idle.y;
    scene.render();
    const r = scene.rect('real', w, h), f = scene.rect('fake', w, h);
    // the tapes: an X over the fake one
    // across its upper half: the number on the lower part stays readable (the checker sprays there)
    const len = Math.max((f.right - f.left) * (mobile ? 1.08 : 1.32), 120);
    parts.forEach((t) => {
      const dy = (f.bottom - f.top) * (t.i ? -0.12 : -0.2);
      const key = `${Math.round(f.x)}|${Math.round(f.y + dy)}|${Math.round(len)}`;
      if (tapeMemo[t.i] === key) return; // only when the caçamba moved (style writes are not free)
      tapeMemo[t.i] = key;
      t.el.style.left = `${Math.round(f.x)}px`;
      t.el.style.top = `${Math.round(f.y + dy)}px`;
      t.el.style.width = `${Math.round(len)}px`;
      t.el.style.setProperty('--ang', `${t.i ? (mobile ? 10 : 11) : (mobile ? -12 : -13)}deg`);
    });
    // GOLPE slammed on the fake one once both tapes are taut; the tags under each
    const sk = range(p, 0.78, 0.81);
    const hideSlam = target === 'fake' && stampIn.k > 0.5;
    put(slam, f.x, f.top + (f.bottom - f.top) * 0.3, hideSlam ? 0 : Math.min(1, sk * 2) * dim, `rotate(${(-14 + sk * 6).toFixed(1)}deg) scale(${(1.9 - sk * 0.9).toFixed(3)})`);
    const away = 1 - smooth(range(P, 0.72, 0.76)); // moment 3: the labels and stamps go
    const tk = smooth(range(p, 0.8, 0.86)) * dim * away;
    put(tagReal, r.x, r.bottom + 14 + (1 - tk) * 10, tk);
    put(tagFake, f.x, f.bottom + 14 + (1 - tk) * 10, tk);
    // the verdict
    if (verdict) {
      const tr = target === 'real' ? r : target === 'fake' ? f : null;
      const k = tr ? stampIn.k * dim * away : 0;
      put(verdict, tr ? tr.x : 0, tr ? tr.top + (tr.bottom - tr.top) * 0.42 : 0, Math.min(1, k * 1.5), `rotate(${(-16 + k * 9).toFixed(1)}deg) scale(${(1.8 - k * 0.8).toFixed(3)})`);
    }
    // moment 3: the channels laid on the real one's far side (desktop; phones get a list)
    if (plate && !mobile && P > 0.86) plate.style.transform = quadMatrix(1000, 360, scene.farQuad(w, h));
  };

  const teardown = () => {
    dead = true;
    pre.kill(); ro.disconnect();
    root.removeEventListener('com:verdict', onVerdict);
    if (scene) gsap.killTweensOf([stampIn, spray, scene.react]);
    scene?.dispose(); scene = null;
    delete root.dataset.pair;
    runCopy?.remove();
    home.insertBefore(form, next);
    form.style.cssText = '';
    for (const el of [tagReal, tagFake, slam, verdict, tapesBox, sub, rulesK, doc, plate, ...rules, ...ruleBodies]) if (el) el.style.cssText = '';
    delete root.dataset.moment; delete root.dataset.painted;
    gsap.killTweensOf(ruleBodies);
    canvas.style.visibility = '';
  };
  return {
    layout,
    hit: () => { if (scene) gsap.fromTo(scene.react, { fake: 0 }, { fake: 1, duration: 0.5, ease: 'power1.out' }); },
    dispose: teardown,
  };
}

function tapes(root: HTMLElement, pair: PairHooks | null) {
  const intro = root.querySelector<HTMLElement>('[data-com-intro]');
  const stage = root.querySelector<HTMLElement>('[data-com-stage]');
  const alert = root.querySelector<HTMLElement>('[data-com-alert]');
  const sub = root.querySelector<HTMLElement>('[data-com-sub]');
  if (!intro || !stage) return;
  root.dataset.tapes = 'on';

  const parts = [...root.querySelectorAll<HTMLElement>('[data-com-tape]')].map((el, i) => ({
    el, i,
    body: el.querySelector<HTMLElement>('[data-com-body]')!,
    run: el.querySelector<HTMLElement>('[data-com-run]')!,
    roll: el.querySelector<HTMLElement>('[data-com-roll]'),
    ang: parseFloat(getComputedStyle(el).getPropertyValue('--ang')) || 0,
    snap: { r: 0, s: 1 }, taut: false,
  }));
  const shake = { x: 0, y: 0 };
  // tape a: pulled left → right, then b: right → left
  // with the pair: after the two caçambas are lowered in, before GOLPE and the checker
  const windows = pair ? [[0.18, 0.5], [0.46, 0.77]] : [[0.04, 0.44], [0.42, 0.82]];

  let target = 0, p = 0, visible = false;
  // after the keyhole dive (when there is one) the stage is already full screen: the tapes start once it is through
  const kz = () => parseFloat(root.style.getPropertyValue('--kz')) || 0;
  const st = ScrollTrigger.create({
    trigger: intro, start: () => (root.dataset.keyhole ? `top+=${kz()} top` : 'top 65%'), end: 'bottom bottom',
    onUpdate: (s) => { target = s.progress; }, invalidateOnRefresh: true,
  });
  const vis = ScrollTrigger.create({ trigger: intro, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; render(); } });

  const jolt = (t: typeof parts[number]) => {
    // pulled taut: overshoot past the line, wobble, settle; the whole stage takes the hit
    gsap.fromTo(t.snap, { r: t.i ? -1.6 : 1.6, s: 1.12 }, { r: 0, s: 1, duration: 0.7, ease: 'elastic.out(1.1, 0.35)', onUpdate: render });
    gsap.fromTo(shake, { x: t.i ? -6 : 6, y: 3 }, { x: 0, y: 0, duration: 0.45, ease: 'elastic.out(1, 0.3)', onUpdate: render });
    pair?.hit();
  };

  function render() {
    // with the pair this stage holds two more moments after the tapes: the tapes and the checker run in P1
    const p1 = pair ? clamp01(p / P1) : p;
    pair?.layout(p1, parts, p);
    parts.forEach((t) => {
      const [a, b] = windows[t.i];
      const r = range(p1, a, b);
      // with the pair the tapes are short and on screen: none until it is pulled
      if (pair) { const v = r > 0.001 ? '' : 'hidden'; if (t.el.style.visibility !== v) t.el.style.visibility = v; }
      // the visible part of a 175vw tape runs from ~20% to ~80% of its length: start just before it shows
      const edge = 0.16 + 0.84 * outCubic(r);
      const fromLeft = t.i === 0;
      t.body.style.clipPath = fromLeft ? `inset(0 ${((1 - edge) * 100).toFixed(2)}% 0 0)` : `inset(0 0 0 ${((1 - edge) * 100).toFixed(2)}%)`;
      // slack while it is pulled: it sags a little more the less of it there is, then it is taut
      const sag = (1 - r) * (1 - r) * (fromLeft ? 5 : -5);
      t.el.style.transform = `rotate(${(sag + t.snap.r).toFixed(3)}deg) scaleY(${t.snap.s.toFixed(3)})`;
      t.run.style.transform = `translate3d(${((1 - r) * (fromLeft ? -260 : 260)).toFixed(1)}px, 0, 0)`;
      if (t.roll) {
        t.roll.style.left = `${(fromLeft ? edge : 1 - edge) * 100}%`;
        t.roll.style.visibility = r > 0 && r < 1 ? 'visible' : 'hidden';
        t.roll.style.transform = `rotate(${(r * (fromLeft ? 900 : -900)).toFixed(0)}deg)`;
      }
      if (r >= 1 && !t.taut) { t.taut = true; jolt(t); } else if (r < 0.9) t.taut = false;
    });
    if (alert && !root.dataset.keyhole) { // with the keyhole, ATENÇÃO comes in through it
      const k = outCubic(range(p1, 0, 0.22));
      alert.style.opacity = (0.15 + 0.85 * k).toFixed(3);
      alert.style.transform = `scale(${(1.12 - 0.12 * k).toFixed(4)})`;
    }
    if (sub) sub.style.opacity = (pair ? range(p1, 0.8, 0.9) * (1 - smooth(range(p, 0.39, 0.42))) : range(p, 0.78, 0.95)).toFixed(3);
    stage!.style.transform = shake.x || shake.y ? `translate3d(${shake.x.toFixed(2)}px, ${shake.y.toFixed(2)}px, 0)` : '';
  }

  const tick = () => {
    if (!visible) return;
    const k = 1 - Math.pow(0.84, gsap.ticker.deltaRatio());
    const before = p;
    p += (target - p) * k;
    if (Math.abs(target - p) < 0.0005) p = target;
    if (p !== before || pair) render(); // the pair idles and reacts: every frame
  };
  gsap.ticker.add(tick);
  render();

  return () => {
    gsap.ticker.remove(tick); st.kill(); vis.kill();
    parts.forEach((t) => gsap.killTweensOf(t.snap));
    gsap.killTweensOf(shake);
    delete root.dataset.tapes;
    pair?.dispose();
    [stage, alert, sub, ...parts.flatMap((t) => [t.el, t.body, t.run, t.roll])].forEach((el) => { if (el) el.style.cssText = ''; });
  };
}

function checker(root: HTMLElement, reduced: boolean) {
  const form = root.querySelector<HTMLFormElement>('[data-com-verify]');
  const input = root.querySelector<HTMLInputElement>('[data-com-q]');
  const result = root.querySelector<HTMLElement>('[data-com-result]');
  const stamp = root.querySelector<HTMLElement>('[data-com-stamp]');
  const msg = root.querySelector<HTMLElement>('[data-com-msg]');
  if (!form || !input || !result || !stamp || !msg) return;
  form.hidden = false;
  const fixo = site.phones.fixed.label;
  const idle = msg.textContent || '';

  const show = () => {
    const v = verify(input.value);
    result.dataset.kind = v.kind;
    root.dispatchEvent(new CustomEvent('com:verdict', { detail: { kind: v.kind, raw: input.value } }));
    gsap.killTweensOf([stamp, form]);
    const art = v.kind !== 'invalid' && v.what.startsWith('chave') ? 'Esta' : 'Este';
    if (v.kind === 'official') {
      stamp.innerHTML = 'Canal<br>oficial JM';
      msg.innerHTML = `${art} ${v.what} é um canal oficial da JM Caçambas. Mesmo assim, na dúvida, <b>ligue para o nosso fixo ${fixo}</b> antes de pagar.`;
    } else if (v.kind === 'unknown') {
      stamp.innerHTML = 'Não é<br>da JM';
      msg.innerHTML = `${art} ${v.what} não é um canal oficial da JM Caçambas. <b>Não faça pagamentos nem repasse informações.</b> Ligue para o nosso fixo ${fixo}.`;
    } else {
      stamp.textContent = '';
      msg.textContent = 'Digite um telefone com DDD, uma chave Pix (CNPJ, telefone ou e-mail), um e-mail ou o endereço de um site.';
      return;
    }
    if (reduced) { gsap.set(stamp, { opacity: 1, scale: 1 }); return; }
    // the stamp comes down hard, the card takes the hit
    gsap.fromTo(stamp, { opacity: 0, scale: 1.9, rotate: -16 }, { opacity: 1, scale: 1, rotate: -7, duration: 0.32, ease: 'power4.in' });
    // the card takes the hit (in the 3D stage the caçambas react instead; the stage owns the card's transform)
    if (!root.dataset.pair) gsap.fromTo(form, { y: 0 }, { keyframes: [{ y: 5, duration: 0.06 }, { y: -2, duration: 0.1 }, { y: 0, duration: 0.14 }], delay: 0.3 });
  };
  const onSubmit = (e: Event) => { e.preventDefault(); show(); };
  const onInput = () => { if (result.dataset.kind) { delete result.dataset.kind; stamp.textContent = ''; msg.textContent = idle; } };
  form.addEventListener('submit', onSubmit);
  input.addEventListener('input', onInput);
  return () => {
    form.removeEventListener('submit', onSubmit);
    input.removeEventListener('input', onInput);
    gsap.killTweensOf([stamp, form]);
  };
}

export function startComunicado() {
  onPage(() => {
    const root = document.querySelector<HTMLElement>('[data-com]');
    if (!root) return;
    const reduced = prefersReducedMotion();
    const kh = reduced ? undefined : keyhole(root);
    const pair = reduced ? null : pairScene(root);
    const offs = [kh, reduced ? undefined : tapes(root, pair), checker(root, reduced)].filter(Boolean) as (() => void)[];
    // the section now overlaps the door / is longer with the pair: everything below moved
    if (root.dataset.keyhole || root.dataset.pair) ScrollTrigger.refresh();
    return () => offs.forEach((f) => f());
  });
}
