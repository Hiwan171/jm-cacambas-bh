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
    lag.x += (pos.x - lag.x) * k;
    lag.y += (pos.y - lag.y) * k;
    dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    ring.style.transform = `translate3d(${lag.x.toFixed(1)}px, ${lag.y.toFixed(1)}px, 0)`;
    label.style.transform = `translate3d(${lag.x.toFixed(1)}px, ${lag.y.toFixed(1)}px, 0)`;
  });

  // page changes: forget the hovered state
  onPage(() => () => { root.dataset.state = ''; if (magnet) { magnet.style.transform = ''; magnet = null; } });
}
