// Serviços over the hero's 3D (scene/truck.ts, s > 0; timeline in scene/svc.ts). The section is see-through and
// overlaps the hero's lengthened stage, like the Diferencial: only its text is laid over the scene. The title comes
// in while the truck hoists the caçamba, then one card per service (number, name, text, the link) beside the
// action, the days counted at the house, the statement over the recycling yard. motion/hero.ts drives it.
import { SVC } from '../scene/svc';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const pad = (n: number) => String(n).padStart(2, '0');

export function servicesOverlay(root: HTMLElement) {
  const intro = root.querySelector<HTMLElement>('.svr__intro');
  const items = [...root.querySelectorAll<HTMLElement>('.svr__item')];
  const end = root.querySelector<HTMLElement>('.svr__end');
  const count = root.querySelector<HTMLElement>('[data-svr-count]');
  const meter = root.querySelector<HTMLElement>('[data-svr-meter]');
  const meta = root.querySelector<HTMLElement>('.svr__meta');
  const days = root.querySelector<HTMLElement>('[data-svc-days]');
  let lastCount = '', lastDay = '';

  const show = (el: HTMLElement | null, v: number, dy: number) => {
    if (!el) return;
    el.style.opacity = v.toFixed(3);
    el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
    el.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
  };

  // pre: the end of the Diferencial (0..1 over its last stretch, motion/hero.ts): the title comes in while the
  // Diferencial's text steps aside, so the two cross and the caçamba is never alone on the page
  function update(s: number, pre = 0) {
    // the title: up while the caçamba is hoisted, away when the truck drives off
    const ii = Math.max(smooth(range(s, 0, 0.03)), smooth(clamp01(pre))), io = smooth(range(s, SVC.intro[1] - 0.03, SVC.intro[1] + 0.01));
    show(intro, ii * (1 - io), (1 - ii) * 30 - io * 40);
    // one card per service
    let cur = 0;
    items.forEach((el, i) => {
      const [a, b] = SVC.cards[i];
      const ci = smooth(range(s, a, a + 0.025)), co = i === items.length - 1 ? smooth(range(s, b - 0.01, b + 0.015)) : smooth(range(s, b - 0.02, b + 0.005));
      const v = ci * (1 - co);
      show(el, v, (1 - ci) * 36 - co * 36);
      el.style.pointerEvents = v > 0.5 ? 'auto' : 'none';
      if (s >= a) cur = i + 1;
    });
    // the days at the house
    if (days) {
      const d = Math.min(SVC.days_n, 1 + Math.floor(range(s, SVC.days[0], SVC.days[1]) * SVC.days_n));
      const t = s < SVC.days[0] ? 'Dia 1 na obra' : `Dia ${d} na obra`;
      if (t !== lastDay) { days.textContent = t; lastDay = t; }
    }
    // the statement over the yard
    const ei = smooth(range(s, SVC.statement[0], SVC.statement[0] + 0.03)), eo = smooth(range(s, SVC.statement[1] - 0.025, SVC.statement[1]));
    show(end, ei * (1 - eo), (1 - ei) * 30 - eo * 40);
    // progress
    const c = `${pad(Math.max(1, cur))}`;
    if (count && c !== lastCount) { count.textContent = c; lastCount = c; }
    if (meter) meter.style.transform = `scaleX(${range(s, SVC.cards[0][0], SVC.cards[2][1]).toFixed(4)})`;
    if (meta) meta.style.opacity = String(smooth(range(s, SVC.cards[0][0] - 0.02, SVC.cards[0][0])) * (1 - smooth(range(s, SVC.statement[0] - 0.02, SVC.statement[0]))));
  }

  function reset() {
    for (const el of [intro, end, meta, ...items]) if (el) el.style.cssText = '';
  }
  return { update, reset };
}
