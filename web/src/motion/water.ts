// "Submerged" photos ([data-water] frames in the gallery).
// - Fine pointers: WebGL (motion/waterGL.ts). Once the photos have landed in the grid, a canvas draws each photo
//   card under a calm ripple, and the pointer leaves a smoky wake that bends the photo and its frame together.
//   The canvas runs only while the gallery is on screen and landed; the DOM photos stay underneath (hidden).
// - Touch screens: no pointer to follow; a calm SVG ripple (#jm-water-calm in components/Header.astro) on every
//   photo while it is on screen, ~30 fps.
// Never under reduced motion.
import { gsap } from 'gsap';
import { onPage, prefersReducedMotion } from '../engine';
import { createWaterGL } from './waterGL';

export function startWater() {
  onPage(() => {
    const frames = [...document.querySelectorAll<HTMLElement>('[data-water]')];
    if (prefersReducedMotion() || !frames.length) return;
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    return fine ? webgl() : calmSvg(frames);
  });
}

function webgl() {
  const root = document.querySelector<HTMLElement>('[data-gal]');
  const stage = root?.querySelector<HTMLElement>('.gal__stage');
  if (!root || !stage) return;
  let water: ReturnType<typeof createWaterGL> = null;
  let failed = false, inView = false, amp = 0, drawing = false;
  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { rootMargin: '200px' });
  io.observe(stage);
  const cards = [...root.querySelectorAll<HTMLElement>('[data-gal-card]')];

  const tick = (t: number) => {
    // runs while a photo is flying in or has landed (motion/gallery.ts marks those [data-fly])
    const flying = root.dataset.carousel === 'on' && cards.some((c) => c.dataset.fly === 'on');
    if (!inView || !flying || failed) {
      amp = 0;
      if (drawing) { water?.idle(); drawing = false; }
      return;
    }
    if (!water) {
      try { water = createWaterGL(root, stage); } catch (e) { console.warn('water: WebGL off', e); water = null; }
      if (!water) { failed = true; return; }
    }
    if (!water.ready()) return;
    // the strength follows the scroll (motion/gallery.ts), eased a touch so a flick of the wheel stays smooth
    const want = parseFloat(root.dataset.water || '0');
    amp += (want - amp) * (1 - Math.pow(0.85, gsap.ticker.deltaRatio()));
    water.render(t, amp);
    drawing = true;
  };
  gsap.ticker.add(tick);
  return () => {
    gsap.ticker.remove(tick);
    io.disconnect();
    water?.dispose();
  };
}

function calmSvg(frames: HTMLElement[]) {
  const noise = document.getElementById('jm-water-calm-noise');
  if (!noise) return;
  const html = document.documentElement;
  html.classList.add('water-on');
  let inView = 0;
  const io = new IntersectionObserver((es) => es.forEach((e) => { inView = Math.max(0, inView + (e.isIntersecting ? 1 : -1)); }), { rootMargin: '80px' });
  frames.forEach((f) => io.observe(f));
  let last = 0;
  const tick = (t: number) => {
    if (!inView || t - last < 1 / 30) return;
    last = t;
    const fx = 0.007 + Math.sin(t * 0.45) * 0.0012, fy = 0.018 + Math.cos(t * 0.35) * 0.003;
    noise.setAttribute('baseFrequency', `${fx.toFixed(5)} ${fy.toFixed(5)}`);
  };
  gsap.ticker.add(tick);
  return () => {
    gsap.ticker.remove(tick);
    io.disconnect();
    html.classList.remove('water-on');
  };
}
