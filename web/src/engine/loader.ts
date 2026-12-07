// First-load sequence. Progress follows REAL work (fonts, critical images, and any task registered
// with addLoaderTask, e.g. the truck model), with a floor and a hard ceiling.
import { gsap } from 'gsap';
import { ease, prefersReducedMotion } from './env';

let format = (p: number) => String(Math.round(p)).padStart(3, '0');
export const setLoaderFormat = (fn: (p: number) => string) => { format = fn; };
let exit: ((root: HTMLElement) => gsap.core.Timeline) | null = null;
export const setLoaderExit = (fn: (root: HTMLElement) => gsap.core.Timeline) => { exit = fn; };
let progressHook: ((p: number) => void) | null = null;
/** Called every frame with the shown progress 0..100 (drives the loader's visual). */
export const setLoaderProgress = (fn: (p: number) => void) => { progressHook = fn; };

const extra: Promise<unknown>[] = [];
/** Register real work the loader should wait for (never longer than MAX). */
export const addLoaderTask = (p: Promise<unknown>) => { extra.push(p.catch(() => {})); };

// seconds from navigation start: the fill never takes less than MIN, and is cut off at MAX whatever is still loading
const MIN = 0.8;
const MAX = 1.3;
const SEEN = 'jm:loader';

function criticalAssets(): Promise<unknown>[] {
  const imgs = [...document.querySelectorAll<HTMLImageElement>('img[data-critical], [data-intro] img')];
  return [document.fonts.ready, ...imgs.map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))), ...extra];
}

/** Resolves once the loader is gone: true when it left on the quick path (a slow device, the budget already spent),
 *  so the page should appear at once rather than play its intro. */
export async function runLoader(): Promise<boolean> {
  const root = document.getElementById('loader');
  if (!root || root.hidden) return false;
  // once per visit: later pages (opened fresh, from a link or a reload) start without it (see the inline script in Base)
  if (document.documentElement.classList.contains('no-loader')) { finish(root); return false; }
  if (prefersReducedMotion()) {
    await Promise.race([Promise.all(criticalAssets()), wait(1.2)]);
    progressHook?.(100);
    await gsap.to(root, { autoAlpha: 0, duration: 0.3 });
    finish(root);
    return false;
  }
  const count = root.querySelector<HTMLElement>('[data-loader-count]');
  // Slow device: the budget is already spent booting JS. Fill at once and get out of the way.
  if (performance.now() / 1000 > MAX) {
    if (count) count.textContent = format(100);
    progressHook?.(100);
    await gsap.to(root, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.35, ease: ease.inOut });
    finish(root);
    return true;
  }
  const tasks = criticalAssets();
  let done = 0;
  const shown = { v: 0 };
  const target = { v: 0 };
  tasks.forEach((t) => t.then(() => { done++; target.v = (done / tasks.length) * 100; }));
  // Measured from navigation start: time spent fetching and booting JS already counts toward the budget.
  const start = 0;

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      const timeCap = Math.min(100, (elapsed / MIN) * 100);
      const goal = elapsed > MAX ? 100 : Math.min(Math.max(target.v, 10), timeCap);
      shown.v += (goal - shown.v) * 0.22;
      if (goal === 100 && elapsed > MAX) shown.v = Math.max(shown.v, 100 - (elapsed - MAX) * 400);
      if (goal === 100 && shown.v > 99.5) shown.v = 100;
      if (count) count.textContent = format(shown.v);
      progressHook?.(shown.v);
      if (shown.v === 100) { gsap.ticker.remove(tick); resolve(); }
    };
    gsap.ticker.add(tick);
  });

  if (exit) { await exit(root); finish(root); return false; }
  await gsap.to(root, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: ease.inOut });
  finish(root);
  return false;
}

function finish(root: HTMLElement) {
  root.hidden = true;
  document.documentElement.classList.add('is-loaded');
  try { sessionStorage.setItem(SEEN, '1'); } catch { /* private mode: the loader simply shows again */ }
}

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
