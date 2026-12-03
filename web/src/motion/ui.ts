// Page-level UI: menu overlay (focus trap, Escape), painted numbers. (Hipercentro status: motion/hiper.ts)
import { gsap } from 'gsap';
import { onPage, stopScroll, startScroll, prefersReducedMotion, ease } from '../engine';

function menu() {
  const panel = document.querySelector<HTMLElement>('[data-menu]');
  const openBtn = document.querySelector<HTMLButtonElement>('[data-menu-open]');
  const closeBtn = document.querySelector<HTMLButtonElement>('[data-menu-close]');
  if (!panel || !openBtn || !closeBtn) return;
  const focusables = () => [...panel.querySelectorAll<HTMLElement>('a, button')];
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
    if (e.key !== 'Tab') return;
    const f = focusables();
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  let hideTimer = 0;
  const open = () => {
    clearTimeout(hideTimer);
    panel.hidden = false;
    void panel.offsetWidth; // commit display before the clip-path transition
    panel.classList.add('is-open');
    openBtn.setAttribute('aria-expanded', 'true');
    stopScroll();
    document.addEventListener('keydown', onKey);
    if (!prefersReducedMotion()) {
      gsap.from(panel.querySelectorAll('.menu__link'), { yPercent: 100, autoAlpha: 0, duration: 0.8, stagger: 0.06, ease: ease.out, delay: 0.2 });
      gsap.from(panel.querySelectorAll('.menu__side > *, .menu__foot'), { y: 24, autoAlpha: 0, duration: 0.8, stagger: 0.06, ease: ease.out, delay: 0.35 });
    }
    setTimeout(() => closeBtn.focus(), 50);
  };
  const close = () => {
    panel.classList.remove('is-open');
    hideTimer = window.setTimeout(() => { panel.hidden = true; }, 700);
    openBtn.setAttribute('aria-expanded', 'false');
    startScroll();
    document.removeEventListener('keydown', onKey);
    openBtn.focus();
  };
  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  panel.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => {
    panel.classList.remove('is-open');
    hideTimer = window.setTimeout(() => { panel.hidden = true; }, 700);
    openBtn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', onKey);
  }));
  return () => {
    openBtn.removeEventListener('click', open);
    closeBtn.removeEventListener('click', close);
    document.removeEventListener('keydown', onKey);
  };
}

// big painted numbers: the stencil is sprayed on from left to right as it enters
function paint() {
  if (prefersReducedMotion()) return;
  document.querySelectorAll<HTMLElement>('[data-paint]').forEach((el) => {
    gsap.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, {
      clipPath: 'inset(0 0% 0 0)', duration: 1.4, ease: 'steps(9)',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    });
  });
}

export function startUi() {
  onPage(() => {
    const offs = [menu()].filter(Boolean) as (() => void)[];
    paint();
    return () => offs.forEach((f) => f());
  });
}
