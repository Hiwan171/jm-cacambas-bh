// The cursor: the caçamba profile. A precise dot plus a small open trapezoid that trails it. Over links and
// buttons the trapezoid opens around the target (buttons lean towards the pointer, like a magnet); over a phone
// or WhatsApp link it fills yellow and says what will happen ("Ligar", "WhatsApp"); a click sprays a little
// yellow paint, like the stencil spray of the Diferencial. Inverts itself over light and dark sections.
// Fine pointers only, never under reduced motion; text fields keep the native caret.
import { gsap } from 'gsap';
import { onPage, prefersReducedMotion } from '../engine';

const SVGNS = 'http://www.w3.org/2000/svg';
const labelOf = (el: Element) => {
  const own = (el as HTMLElement).dataset?.cursor;
  if (own) return own;
  if (el.closest('.btn, .menu-btn')) return ''; // buttons already say what they do
  if (el.closest('.dif__call')) return 'Ligar'; // the phone painted on the caçamba (its text is hidden)
  const href = (el as HTMLAnchorElement).href || '';
  if (href.startsWith('tel:')) return 'Ligar';
  if (/wa\.me|whatsapp/i.test(href)) return 'WhatsApp';
  return '';
};

// what the trapezoid opens around: the link's content (its text, its logo), not its box, which can be much wider
const range = typeof document !== 'undefined' ? document.createRange() : null;
const snapRect = (el: Element) => {
  const box = el.getBoundingClientRect();
  if (!range) return box;
  range.selectNodeContents(el);
  const c = range.getBoundingClientRect();
  return c.width > 4 && c.height > 4 && c.width < box.width - 8 ? c : box;
};

let started = false;
export function startCursor() {
  if (started || prefersReducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  started = true;
  const html = document.documentElement;

  const root = document.createElement('div');
  root.className = 'cursor';
  root.setAttribute('aria-hidden', 'true');
  const ring = document.createElementNS(SVGNS, 'svg');
  ring.setAttribute('class', 'cursor__ring');
  ring.setAttribute('viewBox', '0 0 100 72');
  ring.setAttribute('preserveAspectRatio', 'none');
  const poly = document.createElementNS(SVGNS, 'polygon');
  poly.setAttribute('points', '1,1 99,1 88,71 12,71');
  ring.append(poly);
  const dot = document.createElement('span');
  dot.className = 'cursor__dot';
  const label = document.createElement('span');
  label.className = 'cursor__label plaqueta';
  root.append(ring, dot, label);
  document.body.append(root);
  html.classList.add('has-cursor');

  const pos = { x: innerWidth / 2, y: innerHeight / 2 }, lag = { ...pos };
  let seen = false;
  let magnet: HTMLElement | null = null;
  // the link a label is about: the tag docks beside it, never over it (a phone number stays readable)
  let anchor: Element | null = null;
  // a small link or control the trapezoid opens around (sized and centred on it, pulled a little to the pointer)
  let snap: Element | null = null;

  addEventListener('pointermove', (e) => {
    pos.x = e.clientX; pos.y = e.clientY;
    if (!seen) { seen = true; lag.x = pos.x; lag.y = pos.y; root.dataset.on = ''; }
    if (magnet) {
      const r = magnet.getBoundingClientRect();
      const dx = (pos.x - (r.left + r.width / 2)) * 0.18, dy = (pos.y - (r.top + r.height / 2)) * 0.3;
      magnet.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { delete root.dataset.on; seen = false; });

  document.addEventListener('pointerover', (e) => {
    const t = e.target as Element;
    if (t.closest('input, textarea, select, [contenteditable="true"]')) { root.dataset.state = 'text'; return; }
    const hit = t.closest('a, button, [data-cursor], label[for], summary');
    const text = hit ? labelOf(hit) : '';
    root.dataset.state = text ? 'label' : hit ? 'link' : '';
    label.textContent = text;
    anchor = text ? hit : null;
    snap = null;
    if (hit && !text) {
      const r = hit.getBoundingClientRect();
      if (r.width > 0 && r.width <= 360 && r.height <= 140) snap = hit;
    }
    if (snap) {
      const r = snapRect(snap);
      root.style.setProperty('--rw', `${Math.round(r.width + 22)}px`);
      root.style.setProperty('--rh', `${Math.round(r.height + 16)}px`);
    } else { root.style.removeProperty('--rw'); root.style.removeProperty('--rh'); }
    const m = hit?.closest<HTMLElement>('.btn, .menu-btn') ?? null;
    if (m !== magnet) {
      if (magnet) gsap.to(magnet, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.45)', clearProps: 'transform' });
      magnet = m;
    }
  });

  // a puff of yellow spray where the visitor clicks
  addEventListener('pointerdown', (e) => {
    root.dataset.down = '';
    const p = document.createElement('span');
    p.className = 'cursor__puff';
    const dots = Array.from({ length: 24 }, () => {
      const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 38, s = 1.5 + Math.random() * 4.5;
      return `radial-gradient(circle at ${50 + Math.cos(a) * r}% ${50 + Math.sin(a) * r}%, rgb(245 197 24 / ${0.7 + Math.random() * 0.3}) 0 ${s}px, transparent ${s + 0.6}px)`;
    });
    p.style.background = [...dots, 'radial-gradient(closest-side, rgb(245 197 24 / 0.55), rgb(245 197 24 / 0.15) 60%, transparent)'].join(',');
    p.style.left = `${e.clientX}px`; p.style.top = `${e.clientY}px`;
    document.body.append(p);
    gsap.fromTo(p, { scale: 0.35, opacity: 1 }, { scale: 1.3, opacity: 0, duration: 0.85, ease: 'power2.out', onComplete: () => p.remove() });
  }, { passive: true });
  addEventListener('pointerup', () => { delete root.dataset.down; }, { passive: true });

  gsap.ticker.add(() => {
    const k = 1 - Math.pow(0.78, gsap.ticker.deltaRatio());
    // the tag (CSS: 104x36, at +10,+16 from its point) docks beside the link, centred on its line, so it never
    // covers the link's text or the one above or below it: on the right, else on the left, else under it
    let tx = pos.x, ty = pos.y;
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      const cy = r.top + r.height / 2 - 34;
      if (r.right + 14 + 104 <= innerWidth - 8) { tx = r.right + 4; ty = cy; }
      else if (r.left - 14 - 104 >= 8) { tx = r.left - 128; ty = cy; }
      else ty = Math.max(pos.y, r.bottom - 10);
    } else if (snap) {
      const r = snapRect(snap);
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      tx = cx + (pos.x - cx) * 0.12; ty = cy + (pos.y - cy) * 0.12;
    }
    lag.x += (tx - lag.x) * k;
    lag.y += (ty - lag.y) * k;
    dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    ring.style.transform = `translate3d(${lag.x.toFixed(1)}px, ${lag.y.toFixed(1)}px, 0)`;
    label.style.transform = `translate3d(${lag.x.toFixed(1)}px, ${lag.y.toFixed(1)}px, 0)`;
  });

  // page changes: forget the hovered state
  onPage(() => () => { root.dataset.state = ''; anchor = null; snap = null; if (magnet) { magnet.style.transform = ''; magnet = null; } });
}
