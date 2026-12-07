// The finale ("Fale com a gente", footer of the home). The site opens with the truck delivering a caçamba; it
// closes with one delivered at your door:
// 1. the section rides up one screen over the end of the gallery (CSS: .cta[data-fin]); the moment the gallery's
//    grid is still, its photos become 3D cards in exactly the same places (scene/photos.ts), seen from a camera
//    straight above an empty caçamba on a parked truck far below;
// 2. one by one they fall into it, tumbling; 3. the camera cranes down over the loaded truck; 4. it delivers the
//    caçamba to the parking box (the hero's own kinematics) and leaves; 5. the camera comes round in front of the
//    caçamba's painted side and the contact is laid over it. One variable (f, scroll) drives it all.
// No WebGL / reduced motion / save-data / another page: the plain contact block.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile } from '../engine';
import { idle } from './idle';
import type { TruckScene } from '../scene/truck';
import { FIN } from '../scene/fin';
import type { PhotoSource } from '../scene/photos';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

// narration (f windows; the delivery maps p 0 → 0.76 onto FIN.deliver, see scene/truck.ts)
const atP = (p: number) => FIN.deliver[0] + ((FIN.deliver[1] - FIN.deliver[0]) * p) / 0.76;
const STEPS: [number, string][] = [
  [0, 'Role para carregar'],
  [0.03, 'Carregando a caçamba'],
  [FIN.crane[0], 'Caçamba cheia'],
  [atP(0.04), 'Patolas no chão'],
  [atP(0.14), 'A caminho da sua porta'],
  [atP(0.5), 'Entregue na sua porta'],
  [atP(0.58), 'Caminhão liberado'],
];

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

// the "A empresa" tile, drawn on a canvas as it looks (blue, kicker, title and arrow)
function tileCanvas(tile: HTMLElement, rect: DOMRect) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = Math.round(rect.width * dpr); c.height = Math.round(rect.height * dpr);
  const ctx = c.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const a = tile.querySelector<HTMLElement>('.gal__tile') || tile;
  ctx.fillStyle = getComputedStyle(a).backgroundColor || '#1c3d93';
  ctx.fillRect(0, 0, rect.width, rect.height);
  // text exactly as laid out in the DOM: each word drawn where the browser put it (same font; the canvas does not
  // know every font-stretch / letter-spacing, so it is fitted to the word's own box)
  const text = (el: HTMLElement | null) => {
    if (!el) return;
    const cs = getComputedStyle(el);
    ctx.fillStyle = cs.color;
    ctx.textBaseline = 'alphabetic';
    const upper = cs.textTransform === 'uppercase';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent || '';
      const re = /\S+/g;
      for (let m = re.exec(t); m; m = re.exec(t)) {
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        const wr = range.getBoundingClientRect();
        if (!wr.width) continue;
        const ps = getComputedStyle(n.parentElement || el);
        ctx.font = `${ps.fontStyle} ${ps.fontWeight} ${ps.fontSize} ${ps.fontFamily}`;
        const word = upper ? m[0].toUpperCase() : m[0];
        const mw = ctx.measureText(word);
        const sx = mw.width ? wr.width / mw.width : 1;
        // baseline: the box's bottom less the font's descent
        const desc = mw.fontBoundingBoxDescent || parseFloat(ps.fontSize) * 0.2;
        ctx.save();
        ctx.translate(wr.left - rect.left, wr.bottom - rect.top - desc);
        ctx.scale(sx, 1);
        ctx.fillText(word, 0, 0);
        ctx.restore();
      }
    }
    // the arrow
    const svg = el.querySelector('svg');
    if (svg) {
      const sr = svg.getBoundingClientRect(), k = sr.width / 20;
      ctx.save();
      ctx.translate(sr.left - rect.left, sr.top - rect.top);
      ctx.scale(k, k);
      ctx.strokeStyle = cs.color; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(3, 10); ctx.lineTo(16, 10); ctx.moveTo(11, 5); ctx.lineTo(16, 10); ctx.lineTo(11, 15); ctx.stroke();
      ctx.restore();
    }
  };
  text(tile.querySelector<HTMLElement>('.gal__tile-k'));
  text(tile.querySelector<HTMLElement>('.gal__tile-t'));
  return c;
}

export function startFinale() {
  onPage(() => {
    const root = document.querySelector<HTMLElement>('[data-cta]');
    const gal = document.querySelector<HTMLElement>('[data-gal]');
    // only right after the gallery in its 3D (carousel) mode, and only on the home: it closes the story the hero opens
    // (on A empresa it was eleven screens of the home's own ending again; there the plain contact block follows)
    if (!root || !gal || gal.dataset.carousel !== 'on' || !document.querySelector('[data-hero]')) return;
    for (let n = gal.nextElementSibling; n; n = n.nextElementSibling) if (n.matches('section, [data-tone]')) return; // the last section
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (prefersReducedMotion() || saveData || !webglOK()) return;

    const stage = root.querySelector<HTMLElement>('[data-cta-stage]')!;
    const canvas = root.querySelector<HTMLCanvasElement>('[data-cta-canvas]')!;
    const step = root.querySelector<HTMLElement>('[data-cta-step]')!;
    const call = root.querySelector<HTMLElement>('[data-cta-call]')!;
    const copy = root.querySelector<HTMLElement>('[data-cta-copy]')!;
    const top = copy.querySelector<HTMLElement>('.cta__top');
    const row = copy.querySelector<HTMLElement>('.cta__row');
    const cards = [...gal.querySelectorAll<HTMLElement>('[data-gal-card]')];
    const html = document.documentElement;
    const mobile = isMobile();
    root.dataset.fin = 'on';
    stage.dataset.tone = 'concreto';
    const Z = () => Math.round(innerHeight * (mobile ? 2.3 : 2.7)); // the length of the scene (scroll)
    const setZ = () => root.style.setProperty('--fz', `${Z()}px`);
    setZ();

    let scene: TruckScene | null = null;
    let dead = false, visible = false, target = 0, built = false, handed = false, prepping = false, lastStep = '';
    let w = stage.clientWidth, h = stage.clientHeight;
    const f = { v: 0 };
    const memo = new Map<string, string>();
    const put = (k: string, v: string, write: (v: string) => void) => { if (memo.get(k) !== v) { memo.set(k, v); write(v); } };

    const st = ScrollTrigger.create({
      trigger: root, start: 'top top', end: () => `+=${Z()}`, invalidateOnRefresh: true,
      onUpdate: (s) => { target = s.progress; },
    });
    const vis = ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
    let asked = false;
    const load = () => {
      if (asked) return;
      asked = true;
      return import('../scene/truck')
        .then((m) => m.createTruckScene(canvas, { mobile, base: import.meta.env.BASE_URL, mode: 'final' }))
        .then((s) => {
          if (dead) { s.dispose(); return; }
          s.resize(w, h);
          // shaders and textures ready before the handoff; until then the stage shows the poster, never an empty clear
          return s.warm().then(() => {
            if (dead) { s.dispose(); return; }
            scene = s;
            scene.resize(w, h);
            canvas.classList.add('is-ready');
          });
        })
        .catch(() => { teardown(); ScrollTrigger.refresh(); });
    };
    // the scene loads (and its shaders compile) from a screen and a half before the gallery, so it is there when the
    // grid settles: the gallery is short now and alone would not give it time on a slow phone
    const pre = ScrollTrigger.create({ trigger: gal, start: 'top bottom+=150%', once: true, onEnter: load });
    ScrollTrigger.addEventListener('refreshInit', setZ);
    ScrollTrigger.refresh();

    const ro = new ResizeObserver(() => {
      w = stage.clientWidth; h = stage.clientHeight;
      scene?.resize(w, h);
      if (!handed) built = false; // the cards are rebuilt from the grid at the next handoff
    });
    ro.observe(stage);

    // the grid as it is on the screen now → the 3D cards
    const handoff = () => {
      if (!scene || built) return;
      const sources: PhotoSource[] = [];
      for (const card of cards) {
        const r = card.getBoundingClientRect();
        if (r.width < 2) continue;
        const img = card.querySelector<HTMLImageElement>('img');
        const image = card.classList.contains('gal__card--tile') ? tileCanvas(card, r) : img && img.complete && img.naturalWidth ? img : null;
        if (!image) continue;
        sources.push({ image, rect: { left: r.left, top: r.top, width: r.width, height: r.height }, cut: card.classList.contains('gal__card--tile') ? 0.06 : 0.06 });
      }
      scene.finHandoff(sources, w, h);
      built = true;
    };

    const tick = (time: number) => {
      if (!visible) return;
      const r = gsap.ticker.deltaRatio();
      f.v += (target - f.v) * (1 - Math.pow(0.84, r));
      if (Math.abs(target - f.v) < 0.0002) f.v = target;
      const F = f.v;
      const topOnScreen = st.start - st.scroll(); // this section's top (no layout read)

      // before the handoff: hidden, the gallery plays underneath. In its last moments the grid is already still:
      // the 3D cards are built then, when the browser is idle, so the handoff itself costs nothing
      if (topOnScreen > 0.5) {
        put('clip', 'inset(0 0 100% 0)', (v) => { root.style.clipPath = v; });
        if (handed) { handed = false; delete gal.dataset.fin; }
        if (scene && !built && !prepping && topOnScreen < h * 0.2) {
          prepping = true;
          const go = () => { prepping = false; if (!dead && !built) handoff(); };
          if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 400 }); else setTimeout(go, 60);
        }
        return;
      }
      put('clip', '', (v) => { root.style.clipPath = v; });
      if (!handed) { handed = true; gal.dataset.fin = 'on'; }
      if (!built) handoff();

      // narration, then the contact
      let label = STEPS[0][1];
      for (const [at, l] of STEPS) if (F >= at) label = l;
      if (label !== lastStep) { step.textContent = label; lastStep = label; }
      const sv = 1 - range(F, 0.69, 0.73);
      put('step', sv.toFixed(3), (v) => { step.style.opacity = v; step.style.visibility = +v > 0.01 ? 'visible' : 'hidden'; });
      const k = smooth(range(F, 0.71, 0.81));
      put('copy', k.toFixed(3), (v) => {
        const x = +v;
        copy.style.visibility = x > 0.01 ? 'visible' : 'hidden';
        if (top) { top.style.opacity = v; top.style.transform = `translate3d(0, ${((1 - x) * -28).toFixed(1)}px, 0)`; }
        if (row) { row.style.opacity = v; row.style.transform = `translate3d(0, ${((1 - x) * 28).toFixed(1)}px, 0)`; }
      });

      // header ink: concreto over the stage, asfalto once the footer's dark columns reach it
      const stageBottom = Math.min(h, topOnScreen + Z() + h);
      const ink = stageBottom > 40 ? 'concreto' : 'asfalto';
      if (html.dataset.head !== ink) html.dataset.head = ink;

      if (!scene) return;
      scene.state.f = F;
      scene.state.t = time;
      scene.state.mx = idle.x;
      scene.state.my = idle.y;
      scene.render();

      // a call target over the number painted on the caçamba (the fixed line)
      if (F > 0.77) {
        const n = scene.sideNumberRect(w, h);
        call.style.visibility = 'visible';
        call.style.transform = `translate3d(${Math.round(n.left)}px, ${Math.round(n.top)}px, 0)`;
        call.style.width = `${Math.round(n.right - n.left)}px`;
        call.style.height = `${Math.round(n.bottom - n.top)}px`;
        call.tabIndex = 0;
      } else if (call.style.visibility !== 'hidden') { call.style.visibility = 'hidden'; call.tabIndex = -1; }
    };
    gsap.ticker.add(tick);

    const teardown = () => {
      gsap.ticker.remove(tick);
      ro.disconnect();
      st.kill(); vis.kill(); pre.kill();
      ScrollTrigger.removeEventListener('refreshInit', setZ);
      scene?.dispose();
      scene = null;
      delete root.dataset.fin; delete stage.dataset.tone; delete gal.dataset.fin;
      root.style.clipPath = ''; root.style.removeProperty('--fz');
      for (const el of [step, call, copy, top, row]) if (el) el.style.cssText = '';
      call.tabIndex = -1;
    };
    return () => { dead = true; teardown(); };
  });
}
