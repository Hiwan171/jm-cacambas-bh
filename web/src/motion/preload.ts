// Things further down the page are fetched ahead of time, once the first screen has settled, so a visitor who
// scrolls fast (or a slow connection) meets them ready. Only the network is used here: the 3D scenes are still
// built by their own scroll triggers as their section comes near (building one on the main thread while the
// visitor reads the first screen would cost frames), and until a scene is drawn its stage shows a poster.
import { modelFile, modelUrl } from '../scene/bytes';

const settled = () => new Promise<void>((resolve) => {
  const html = document.documentElement;
  if (html.classList.contains('is-loaded')) return resolve();
  const mo = new MutationObserver(() => { if (html.classList.contains('is-loaded')) { mo.disconnect(); resolve(); } });
  mo.observe(html, { attributes: true, attributeFilter: ['class'] });
});

const idle = (ms: number) => new Promise<void>((resolve) => {
  setTimeout(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 2000 });
    else setTimeout(resolve, 50);
  }, ms);
});

/** Resolves once the loader has gone (at once on pages opened without it). */
export const whenLoaded = settled;

/** Resolves once the first screen has settled (loader gone) and ms more have passed, in idle time. */
export const whenSettled = (ms: number) => settled().then(() => idle(ms));

const TRUCK = ['body', 'cacamba', 'arms', 'leg', 'wheel', 'dual'];
const SHOP = ['fachada', 'porta', 'caixa-porta', 'placa', 'poste'];

/** Fetch the models this page's 3D stages will ask for, one file at a time, low priority. */
export async function prefetchModels(base: string) {
  const html = document.documentElement;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData || !html.classList.contains('motion')) return;
  const names = new Set<string>();
  if (document.querySelector('[data-mat], [data-cta], [data-com]')) TRUCK.forEach((n) => names.add(n));
  if (document.querySelector('[data-hiper]')) { TRUCK.forEach((n) => names.add(n)); SHOP.forEach((n) => names.add(n)); }
  for (const n of names) {
    try { await modelFile(modelUrl(base, n), true); } catch { return; } // one at a time
  }
}
