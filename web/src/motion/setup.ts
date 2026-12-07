// Global motion for this site: runs once on the client, before the first page initializes.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { setLoaderFormat, setLoaderProgress, setLoaderExit, setTransition, onPage, onScroll, ease } from '../engine';
import { startIdle } from './idle';
import { startHero } from './hero';
import { startUi } from './ui';
import { startRail } from './rail';
import { startDiferencial } from './diferencial';
import { startCursor } from './cursor';
import { whenSettled, whenLoaded, prefetchModels } from './preload';

export function setupMotion() {
  // loader: the caçamba fills, 0,0 → 5,0 m³
  setLoaderFormat((p) => ((p / 100) * 5).toFixed(1).replace('.', ','));
  setLoaderProgress((p) => {
    const fill = document.querySelector<SVGRectElement>('[data-loader-fill]');
    if (fill) fill.style.transform = `scaleY(${p / 100})`;
  });
  setLoaderExit((root) =>
    gsap.timeline()
      .to(root.querySelector('.loader__shape'), { y: 22, duration: 0.3, ease: ease.carga })
      .to(root.querySelectorAll('[data-loader-out]'), { autoAlpha: 0, duration: 0.25, ease: ease.soft, stagger: 0.03 }, 0.12)
      .to(root, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.5, ease: ease.inOut }, 0.15),
  );

  // page transition: a blue caçamba is carried past the camera, right to left
  setTransition({
    leave: (c) => gsap.timeline()
      .set(c, { autoAlpha: 1 })
      .fromTo(c.querySelector('.curtain__panel'), { xPercent: 85 }, { xPercent: 0, duration: 0.8, ease: ease.inOut })
      .fromTo(c.querySelector('.curtain__paint'), { xPercent: 30 }, { xPercent: 0, duration: 0.8, ease: ease.inOut }, 0),
    enter: (c) => gsap.timeline()
      .to(c.querySelector('.curtain__panel'), { xPercent: -95, duration: 0.85, ease: ease.inOut })
      .to(c.querySelector('.curtain__paint'), { xPercent: -30, duration: 0.85, ease: ease.inOut }, 0)
      .set(c, { autoAlpha: 0 }),
  });

  startIdle();
  startCursor();
  startHero();
  startDiferencial();
  startUi();
  startRail();
  // the sections further down: fetched now, started once the loader has gone (none of them is on the first screen)
  const lower = import('./lower');
  void Promise.all([lower, whenLoaded()]).then(([m]) => {
    m.startLower();
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  });

  // the fixed frame steps aside while scrolling down, returns on scroll up
  let last = 0;
  onScroll(({ y }) => {
    document.documentElement.classList.toggle('is-scrolled', y > 60);
    if (Math.abs(y - last) < 4) return;
    document.documentElement.classList.toggle('frame-away', y > 200 && y > last);
    last = y;
  });

  // photos and models further down are fetched once the first screen has settled: lazy loading alone leaves blank
  // frames to a visitor who scrolls fast (the gallery's band, the material cards, a 3D stage over a slow link)
  onPage(() => {
    let off = false;
    whenSettled(1500).then(() => {
      if (off) return;
      document.documentElement.classList.add('is-settled'); // the 3D stages' posters may load now
      document.querySelectorAll<HTMLImageElement>('main img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
      // and the 3D models, bytes only (each scene is still built when its section comes near)
      void prefetchModels(import.meta.env.BASE_URL);
    });
    return () => { off = true; };
  });

  // header ink follows the section under it
  onPage(() => {
    const html = document.documentElement;
    const triggers = [...document.querySelectorAll<HTMLElement>('main [data-tone], footer[data-tone]')]
      .filter((el) => !el.hasAttribute('data-hero'))
      .map((el) => ScrollTrigger.create({
        trigger: el, start: 'top 36px', end: 'bottom 36px', refreshPriority: -1, // after the sections' pins (some start later)
        onToggle: (s) => { if (s.isActive) html.dataset.head = el.dataset.tone; },
      }));
    return () => triggers.forEach((t) => t.kill());
  });
}
