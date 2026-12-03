// Cuidado com golpes, "área isolada":
// 1. The stage locks (sticky) and two caution tapes printed "CUIDADO COM GOLPES" are pulled across it, one after
//    the other, in an X: each comes off its roll a little slack (sagging), and when it reaches the far side it
//    is pulled taut with a jolt (a short wobble, the stage shakes). The giant ATENÇÃO sits behind them.
// 2. "Verifique antes de pagar": the checker compares a contact with the official channels (data/verify.ts)
//    and stamps the answer. It works with reduced motion too (the stamp just appears).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile } from '../engine';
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
  const Z = () => Math.round(innerHeight * (isMobile() ? 0.95 : 1.15)); // the length of the dive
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
  const boxStyle = (prop: 'translate' | 'scale' | 'transformOrigin' | 'visibility', v: string) => put(`box.${prop}`, (x) => { box.style[prop] = x; }, v);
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
    box.style.translate = ''; box.style.scale = ''; box.style.transformOrigin = ''; box.style.visibility = '';
    lock.style.visibility = ''; svg.style.visibility = ''; root.style.clipPath = '';
    vw = innerWidth; vh = innerHeight;
    const lr = lock.getBoundingClientRect(), sr = sill.getBoundingClientRect();
    base = lr.width / 40;
    const inHiper = { x: sill.offsetLeft + (lr.left - sr.left) + KX * base, y: door.offsetTop + sill.offsetTop + (lr.top - sr.top) + KY * base };
    const lift = box === hiper ? 0 : box.offsetHeight - hiper.offsetHeight; // the pinned door sits at the end of its spacer
    kBox = { x: inHiper.x, y: lift + inHiper.y };
    dBottom = box.offsetHeight - kBox.y; // keyhole → the door's bottom edge (the curb), unzoomed
    rel = { x: kBox.x, y: kBox.y - box.offsetHeight - (parseFloat(getComputedStyle(root).marginTop) || 0) };
  };

  // top = this section's top on screen
  const render = (top: number) => {
    const t = -top / Z();
    if (top >= vh || t > 1.6) { // out of the way: everything back to normal
      clearDoor();
      diving(t > 0 ? 'on' : ''); // past it the door stays flat until it is back at ×1 (t <= 0)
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
      diving('');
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
      clip('inset(0)'); svgVis('hidden'); boxStyle('visibility', 'hidden'); diving('on');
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
    // NO will-change anywhere in the door while it is zoomed (see `diving`): a layer with a fixed raster scale
    // picked up at ×50 here was later shown at ×1 on the way back up, a texture 50 times too big (a 12–30 s stall)
    diving('on');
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
  onRefreshed();
  return () => {
    st.kill();
    ScrollTrigger.removeEventListener('refreshInit', onInit);
    ScrollTrigger.removeEventListener('refresh', onRefreshed);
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

function tapes(root: HTMLElement) {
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
  const windows = [[0.04, 0.44], [0.42, 0.82]];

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
  };

  function render() {
    parts.forEach((t) => {
      const [a, b] = windows[t.i];
      const r = range(p, a, b);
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
      const k = outCubic(range(p, 0, 0.22));
      alert.style.opacity = (0.15 + 0.85 * k).toFixed(3);
      alert.style.transform = `scale(${(1.12 - 0.12 * k).toFixed(4)})`;
    }
    if (sub) sub.style.opacity = range(p, 0.78, 0.95).toFixed(3);
    stage!.style.transform = shake.x || shake.y ? `translate3d(${shake.x.toFixed(2)}px, ${shake.y.toFixed(2)}px, 0)` : '';
  }

  const tick = () => {
    if (!visible) return;
    const k = 1 - Math.pow(0.84, gsap.ticker.deltaRatio());
    const before = p;
    p += (target - p) * k;
    if (Math.abs(target - p) < 0.0005) p = target;
    if (p !== before) render();
  };
  gsap.ticker.add(tick);
  render();

  return () => {
    gsap.ticker.remove(tick); st.kill(); vis.kill();
    parts.forEach((t) => gsap.killTweensOf(t.snap));
    gsap.killTweensOf(shake);
    delete root.dataset.tapes;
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
    gsap.fromTo(form, { y: 0 }, { keyframes: [{ y: 5, duration: 0.06 }, { y: -2, duration: 0.1 }, { y: 0, duration: 0.14 }], delay: 0.3 });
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
    const offs = [reduced ? undefined : keyhole(root), reduced ? undefined : tapes(root), checker(root, reduced)].filter(Boolean) as (() => void)[];
    if (root.dataset.keyhole) ScrollTrigger.refresh(); // the section now overlaps the door: everything below moved
    return () => offs.forEach((f) => f());
  });
}
