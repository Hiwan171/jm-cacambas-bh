// Page-level UI: menu overlay (focus trap, Escape), live Hipercentro status, painted numbers.
import { gsap } from 'gsap';
import { onPage, stopScroll, startScroll, prefersReducedMotion, ease } from '../engine';
import { hipercentroOpen } from '../data/rules';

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
    if (!prefersReducedMotion()) gsap.from(panel.querySelectorAll('.menu__link'), { yPercent: 100, autoAlpha: 0, duration: 0.8, stagger: 0.05, ease: ease.out, delay: 0.15 });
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

function bhNow() {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '0';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, hour: +get('hour') % 24, minute: +get('minute') };
}

function status() {
  const el = document.querySelector<HTMLElement>('[data-hiper-status]');
  const grid = document.querySelector<HTMLElement>('[data-hiper-grid]');
  if (!el && !grid) return;
  const update = () => {
    const { day, hour, minute } = bhNow();
    const open = hipercentroOpen(day, hour);
    if (el) {
      el.dataset.state = open ? 'open' : 'closed';
      const label = el.querySelector('[data-hiper-label]');
      const next = day === 6 ? '14 hr' : '20 hr';
      if (label) label.textContent = open ? 'Agora, em BH: horário liberado no hipercentro' : `Agora, em BH: fora do horário. Libera às ${next}`;
      const clock = el.querySelector('[data-hiper-clock]');
      if (clock) clock.textContent = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    }
    if (grid) {
      grid.querySelectorAll<HTMLElement>('[data-cell]').forEach((c) => {
        const [d, hh] = c.dataset.cell!.split('-').map(Number);
        c.classList.toggle('is-now', d === day && hh === hour);
      });
    }
  };
  update();
  const id = setInterval(update, 30_000);
  return () => clearInterval(id);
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
    const offs = [menu(), status()].filter(Boolean) as (() => void)[];
    paint();
    return () => offs.forEach((f) => f());
  });
}
