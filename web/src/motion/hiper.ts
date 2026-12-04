// Zona Hipercentral: the steel door of a closed shop. Live parts: the hanging sign (the real state in BH),
// the 24 h wall clock (the chosen day's window, the real time, a running seconds hand) and the taped notice
// (choose a day). Entrance, scroll-driven and never pinned: the door unrolls out of its housing, the bottom
// edge first, with everything on it; the sign swings with the door's motion. When the door is down it
// settles with a short bounce, the sign flips to the real state, and the clock hand runs from 7 hr to the
// real time while the hours of the window light up as it passes them.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onPage, prefersReducedMotion, isMobile, ease } from '../engine';
import { hipercentroOpen } from '../data/rules';
import { startShop, shopReady } from './shop';

gsap.registerPlugin(ScrollTrigger);

type DayInfo = { d: number; long: string; win: string };
const pad = (n: number) => String(n).padStart(2, '0');
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ORIGIN = '300 300';

function bhNow() {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '0';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, hour: +get('hour') % 24, minute: +get('minute') };
}

// the next hour at which the rule flips, counted from now
function nextChange(day: number, hour: number) {
  const open = hipercentroOpen(day, hour);
  for (let k = 1; k <= 24 * 8; k++) {
    const h = (hour + k) % 24, d = (day + Math.floor((hour + k) / 24)) % 7, ahead = Math.floor((hour + k) / 24);
    if (hipercentroOpen(d, h) !== open) return { d, h, ahead };
  }
  return null;
}

export function startHiper() {
  onPage(() => {
    const root = document.querySelector<HTMLElement>('[data-hiper]');
    if (!root) return;
    const q = <T extends Element>(s: string) => root.querySelector<T>(s);
    const qa = <T extends Element>(s: string) => [...root.querySelectorAll<T>(s)];
    const days: DayInfo[] = JSON.parse(root.dataset.days || '[]');
    const segs = qa<SVGPathElement>('[data-seg]');
    const hand = q<SVGGElement>('[data-hiper-hand]')!;
    const sec = q<SVGGElement>('[data-hiper-sec]');
    const dial = q<HTMLElement>('[data-hiper-dial]')!;
    const title = q('[data-hiper-dial-title]');
    const faceDay = q('[data-hiper-face-day]');
    const faceWin = q('[data-hiper-face-win]');
    const sign = q<HTMLElement>('[data-hiper-status]')!;
    const live = q('[data-hiper-live]');
    const label = q('[data-hiper-label]');
    const clocks = qa('[data-hiper-clock]');
    const nexts = qa('[data-hiper-next]');
    const buttons = qa<HTMLButtonElement>('[data-hiper-day]');
    const rows = qa<HTMLButtonElement>('[data-hiper-row]');
    const states = qa('[data-hiper-state-text]');
    const panel = q<HTMLElement>('[data-hiper-panel]');
    const inRow = (r: HTMLElement, d: number) => r.dataset.hiperRow!.split(',').includes(String(d));
    const door = q<HTMLElement>('[data-hiper-door]')!;
    const swing = q<HTMLElement>('[data-hiper-swing]');
    const reduced = prefersReducedMotion();
    const longOf = (d: number) => days.find((x) => x.d === d)?.long || '';

    let now = bhNow();
    let selected = now.day;
    let shown = false; // the hand shows the real time (entrance done or skipped)
    const hourAngle = () => ((now.hour + now.minute / 60) / 24) * 360;

    const render = () => {
      const info = days.find((x) => x.d === selected);
      segs.forEach((s, h) => {
        s.classList.toggle('is-open', hipercentroOpen(selected, h));
        s.classList.toggle('is-now', selected === now.day && h === now.hour);
      });
      dial.dataset.today = selected === now.day ? 'true' : 'false';
      if (info) {
        if (faceDay) faceDay.textContent = selected === now.day ? `Hoje · ${info.long}` : info.long;
        if (faceWin) faceWin.replaceChildren(...info.win.split(' · ').map((l) => Object.assign(document.createElement('span'), { textContent: l })));
        if (title) title.textContent = `Relógio de 24 horas, ${info.long}: ${info.d === 0 ? 'colocação liberada o dia todo' : `colocação liberada ${info.win.replace(' · ', ' e ')}`}.`;
      }
      buttons.forEach((b) => {
        const d = +b.dataset.hiperDay!;
        b.setAttribute('aria-pressed', d === selected ? 'true' : 'false');
        b.classList.toggle('is-today', d === now.day);
      });
      rows.forEach((r) => {
        r.setAttribute('aria-pressed', inRow(r, selected) ? 'true' : 'false');
        r.classList.toggle('is-today', inRow(r, now.day));
      });
    };

    let lastNext = '';
    const update = () => {
      const prevDay = now.day;
      now = bhNow();
      if (selected === prevDay) selected = now.day; // follow midnight unless another day was chosen
      const open = hipercentroOpen(now.day, now.hour);
      sign.dataset.state = open ? 'open' : 'closed';
      const time = `${pad(now.hour)}:${pad(now.minute)}`;
      clocks.forEach((c) => { c.textContent = time; });
      if (label) label.innerHTML = 'Fora do<br>horário';
      const n = nextChange(now.day, now.hour);
      let nextText = '';
      if (n) {
        const when = n.ahead === 0 ? 'hoje' : n.ahead === 1 ? 'amanhã' : longOf(n.d).toLowerCase();
        nextText = open ? `Pode colocar, permanecer e retirar até ${when} às ${n.h} hr.` : `A colocação no hipercentro libera ${when} às ${n.h} hr.`;
      }
      lastNext = nextText;
      nexts.forEach((x) => { x.textContent = nextText; });
      states.forEach((x) => { x.textContent = open ? 'Liberado agora' : 'Fora do horário'; });
      if (panel) {
        panel.dataset.open = open ? 'true' : 'false';
        panel.style.setProperty('--now', ((now.hour + now.minute / 60) / 24).toFixed(4));
      }
      if (live) live.textContent = `Agora em BH, ${time}. ${open ? 'Horário liberado' : 'Fora do horário'}. ${nextText}`;
      render();
      if (shown) gsap.to(hand, { rotation: hourAngle(), svgOrigin: ORIGIN, duration: 0.6, ease: ease.soft });
    };

    const ac = new AbortController();
    buttons.forEach((b) => b.addEventListener('click', () => { selected = +b.dataset.hiperDay!; render(); root.dispatchEvent(new Event('hiper:day')); }, { signal: ac.signal }));
    // the panel's rows: that group's day on the wall clock
    rows.forEach((r) => r.addEventListener('click', () => { selected = inRow(r, now.day) ? now.day : +r.dataset.hiperPick!; render(); root.dispatchEvent(new Event('hiper:day')); }, { signal: ac.signal }));

    // the seconds hand runs while the clock is on screen
    let onScreen = false;
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }, { rootMargin: '100px' });
    io.observe(root);
    const secTick = () => {
      if (!onScreen || !sec) return;
      const t = Date.now() / 1000;
      const s = reduced ? Math.floor(t % 60) : t % 60;
      gsap.set(sec, { rotation: (s / 60) * 360, svgOrigin: ORIGIN });
    };

    update();
    const kills: (() => void)[] = [];
    if (reduced) {
      shown = true;
      gsap.set(hand, { rotation: hourAngle(), svgOrigin: ORIGIN });
    } else if (shopReady()) {
      // the 3D shop (motion/shop.ts): the street, the truck waiting for 20 hr, the door coming down
      shown = true;
      kills.push(startShop(root, {
        info: () => ({ day: now.day, hour: now.hour, minute: now.minute, open: hipercentroOpen(now.day, now.hour), next: lastNext }),
        selected: () => selected,
      }));
    } else {
      root.dataset.door = 'on';
      root.dataset.sweep = 'on';
      sign.dataset.pre = '';
      const H0 = 7;
      const sweep = { t: H0 };
      const paintSweep = () => {
        gsap.set(hand, { rotation: (sweep.t / 24) * 360, svgOrigin: ORIGIN });
        const passed = sweep.t - H0;
        segs.forEach((s, h) => s.classList.toggle('is-lit', (h - H0 + 24) % 24 < passed));
      };
      paintSweep();

      // the door
      const bump = { y: 0 };
      let landed = false, mounted = false, lastU = -1;
      // the sign: a damped pendulum pushed by the door's motion
      const pend = { a: 0, w: 0 };

      // the day runs on the clock from 7 hr up to the real time, the hours of the window lighting up as it passes
      const startSweep = () => {
        let target = now.hour + now.minute / 60;
        while (target < H0) target += 24;
        gsap.to(sweep, {
          t: target, duration: 2, ease: ease.carga, onUpdate: paintSweep,
          onComplete: () => { delete root.dataset.sweep; segs.forEach((s) => s.classList.remove('is-lit')); gsap.set(hand, { rotation: hourAngle(), svgOrigin: ORIGIN }); shown = true; },
        });
      };

      // THE MOUNT. The door comes down bare steel; once it is down the shop's things are put up on it, one by
      // one, each with its own physics: the heading is sprayed on, the clock is hung on its nail and rocks
      // still, the sign drops onto its hook and swings, the notice is slapped on and taped, then the pen rings
      // today. The rules are sprayed when they scroll in. Reset (instantly) only once the door is rolled up out of
      // sight, so the next time it comes down bare again.
      const kicker = q<HTMLElement>('.hiper__kicker');
      const words = qa<HTMLElement>('.hiper__title .w');
      const leadP = q<HTMLElement>('.hiper__head .hiper__lead');
      const notice = q<HTMLElement>('.hiper__notice');
      const tapes = qa<HTMLElement>('.hiper__tape');
      const SPRAY_FROM = { clipPath: 'inset(-25% 100% -25% -2%)', filter: 'blur(12px)', autoAlpha: 0.2 };
      const SPRAY_TO = { clipPath: 'inset(-25% 0% -25% -2%)', filter: 'blur(0px)', autoAlpha: 1, ease: 'power2.inOut', clearProps: 'clipPath,filter' };
      const mount = gsap.timeline({ paused: true });
      mount
        .fromTo(kicker, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'power2.out', clearProps: 'clipPath', immediateRender: true }, 0)
        .fromTo(words, SPRAY_FROM, { ...SPRAY_TO, duration: 0.8, stagger: 0.18, immediateRender: true }, 0.08)
        .fromTo(leadP, { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: ease.soft, immediateRender: true }, 0.5)
        // the clock: brought up off the wall, hung on its nail, rocks still
        .fromTo(dial, { y: -46, rotation: -9, scale: 1.07, autoAlpha: 0, transformOrigin: '50% 3%' },
          { y: 0, rotation: 4, scale: 1, autoAlpha: 1, duration: 0.55, ease: 'power3.out', immediateRender: true }, 0.3)
        .to(dial, { rotation: 0, duration: 1.1, ease: 'elastic.out(1, 0.32)' }, 0.85)
        .call(() => (mount.reversed() ? unsweep() : startSweep()), undefined, 1.2)
        // the sign: falls onto its hook, the cord gives a little, it swings, then turns to the real state
        .fromTo(sign, { yPercent: -170 }, { yPercent: 0, duration: 0.5, ease: 'power2.in', immediateRender: true }, 0.55)
        .to(sign, { keyframes: [{ y: 10, duration: 0.09, ease: 'power1.out' }, { y: -3, duration: 0.16, ease: 'power1.inOut' }, { y: 0, duration: 0.2, ease: 'power1.inOut' }] }, 1.05)
        .call(() => { pend.w += mount.reversed() ? -120 : 230; }, undefined, 1.05)
        .call(() => { if (mount.reversed()) sign.dataset.pre = ''; else delete sign.dataset.pre; }, undefined, 1.55)
        // the notice: slapped on, then each tape pressed over its corner, then the week
        .fromTo(notice, { x: 90, y: -40, rotation: 11, scale: 1.1, autoAlpha: 0 },
          { x: 0, y: 0, rotation: 0, scale: 1, autoAlpha: 1, duration: 0.55, ease: 'power4.out', immediateRender: true }, 0.95)
        .fromTo(tapes, { scaleX: 0 }, { scaleX: 1, duration: 0.26, stagger: 0.16, ease: 'power2.out', immediateRender: true }, 1.35)
        .fromTo(buttons, { autoAlpha: 0, x: -10 }, { autoAlpha: 1, x: 0, duration: 0.4, stagger: 0.045, ease: ease.soft, immediateRender: true, clearProps: 'transform' }, 1.4)
        .call(() => { if (mount.reversed()) delete root.dataset.pen; else root.dataset.pen = 'on'; }, undefined, 1.95);
      // (the calls above run both ways: played backwards they undo what they did)
      // the hand runs back to 7 hr when the clock is taken down
      const unsweep = () => {
        gsap.killTweensOf(sweep);
        root.dataset.sweep = 'on'; shown = false;
        gsap.to(sweep, { t: H0, duration: 0.35, ease: 'power2.in', onUpdate: paintSweep });
      };
      const playMount = () => {
        if (mounted) return;
        mounted = true;
        mount.timeScale(1).play(); // from where it is (it may be on its way off)
      };
      // UNMOUNT: on the way back up, the things come off the door before it rolls up (the mount backwards,
      // faster), so it goes up bare, as it came down
      const unmount = () => {
        if (!mounted) return;
        mounted = false;
        mount.timeScale(2.4).reverse();
      };
      const resetMount = () => {
        if (!mounted && mount.progress() === 0 && !root.dataset.pen) return;
        mounted = false;
        mount.timeScale(1).pause(0);
        gsap.killTweensOf(sweep);
        sweep.t = H0; root.dataset.sweep = 'on'; paintSweep(); shown = false;
        sign.dataset.pre = ''; delete root.dataset.pen;
      };
      const finishMount = () => {
        mounted = true;
        mount.timeScale(1).progress(1, true).pause();
        gsap.killTweensOf(sweep);
        root.dataset.pen = 'on'; delete sign.dataset.pre; delete root.dataset.sweep; shown = true;
        segs.forEach((s) => s.classList.remove('is-lit'));
        gsap.set(hand, { rotation: hourAngle(), svgOrigin: ORIGIN });
      };

      const land = () => {
        gsap.fromTo(bump, { y: 0 }, { keyframes: [{ y: 9, duration: 0.12, ease: 'power2.in' }, { y: -3, duration: 0.18, ease: 'power2.out' }, { y: 0, duration: 0.22, ease: 'power1.inOut' }] });
        pend.w += 160; // the stop sets the sign swinging
        playMount();
      };

      // pendulum: pushed against the door's speed (px/s, positive while it comes down), springs back, damped
      const swingStep = (u: number, dt: number) => {
        if (!swing || dt <= 0) return;
        const v = lastU < 0 ? 0 : (u - lastU) / dt;
        lastU = u;
        const acc = -60 * pend.a - 5 * pend.w - clamp(v, -3000, 3000) * 0.012;
        pend.w += acc * dt;
        pend.a = clamp(pend.a + pend.w * dt, -14, 14);
        swing.style.transform = `rotate(${pend.a.toFixed(2)}deg)`;
      };

      // LOCKED (the normal case): the previous section is Materiais with its pinned stage. Its stage holds the
      // last frame (Materiais proibidos) for LOCK px of extra scroll (--tail); this section overlaps that tail
      // and is pinned at the top of the screen for the same LOCK px, while the door comes down from its housing
      // over the locked stage, its sill leading. When the door is down the pin lets go and everything scrolls on.
      const prev = root.previousElementSibling as HTMLElement | null;
      const html = document.documentElement;
      const housing = q<HTMLElement>('.hiper__housing');
      const lead = q<HTMLElement>('[data-hiper-lead]');
      const lockable = () => !!prev && prev.hasAttribute('data-carga');
      const LOCK = () => innerHeight * (isMobile() ? 1.1 : 1.25);
      // after the door is down the pin holds a little longer, while the things are put up on it
      const HOLD = () => innerHeight * (isMobile() ? 0.45 : 0.6);
      let pq = 0, pinActive = false, hpMax = 0, hpOff = 0;
      const layout = () => {
        if (lockable()) {
          root.dataset.lock = 'on';
          prev!.style.setProperty('--tail', `${Math.round(LOCK())}px`);
          // overlap the previous section by its stage (100svh, not innerHeight: they differ on mobile) + the tail.
          // The negative margin sits on the previous section: a margin on this (pinned) one would be copied once
          // onto GSAP's pin-spacer and go stale on resize.
          const stageH = prev!.querySelector<HTMLElement>('.mat__stage')?.offsetHeight || innerHeight;
          prev!.style.marginBottom = `${-Math.round(stageH + LOCK())}px`;
        } else {
          delete root.dataset.lock;
          prev?.style.removeProperty('--tail');
          if (prev) prev.style.marginBottom = '';
        }
      };
      layout();
      ScrollTrigger.addEventListener('refreshInit', layout);
      const pin = ScrollTrigger.create({
        trigger: root, pin: true, pinSpacing: true, start: 'top top', end: () => `+=${Math.round(LOCK() + HOLD())}`,
        refreshPriority: 1, invalidateOnRefresh: true,
        onUpdate: (s) => { pq = s.progress; },
        onToggle: (s) => { pinActive = s.isActive; },
      });

      const paintLocked = (dt: number) => {
        const vh = innerHeight, over = 70; // the sill runs out below the screen
        const L = LOCK(), H = HOLD(), pd = clamp((pq * (L + H)) / L, 0, 1); // the door's own progress (the hold follows)
        const hp = (pq * (L + H) - L) / H; // the hold's progress (< 0 while the door moves)
        const foot = (vh + over) * Math.pow(pd, 1.5); // the door's leading edge, from the top of the screen
        door.style.transform = `translate(0, ${(foot - vh - over + bump.y).toFixed(1)}px)`;
        // relative to the exact height (offsetHeight is rounded: a sub-pixel row stayed open at the top, showing the
        // housing's dark lower edge as a line across the previous section)
        root.style.clipPath = pd >= 1 ? '' : foot <= 0 ? 'inset(0 0 100% 0)' : `inset(0 0 calc(100% - ${foot.toFixed(1)}px) 0)`;
        if (housing) housing.style.transform = `translate(0, ${(-100 * (1 - clamp(pd / 0.06, 0, 1))).toFixed(1)}%)`;
        if (lead) { lead.style.transform = `translate(0, ${foot.toFixed(1)}px)`; lead.style.visibility = pd > 0 && pd < 1 ? 'visible' : 'hidden'; }
        if (pd >= 1 && !landed) { landed = true; hpMax = hp; land(); } else if (pd < 0.85) landed = false;
        // back up through the hold: take the things down (before the door moves); down again: put them back.
        // By distance, not by the scroll's direction (a smooth-scroll settle can step back a few px): off once the
        // hold is scrolled back 12% from the deepest point reached, on again 12% past where they came off
        if (mounted) {
          hpMax = Math.max(hpMax, hp);
          if (pd < 1 || (hp < 0.55 && hp < hpMax - 0.12)) { unmount(); hpOff = hp; }
        } else if (landed && pd >= 1 && hp > hpOff + 0.12) { playMount(); hpMax = hp; }
        if (pd <= 0) resetMount(); // rolled up out of sight
        // the header ink follows the door while it covers the top of the screen
        // (also in the last few px before the pin starts, where the section's own header trigger already fired)
        const top = root.getBoundingClientRect().top;
        if (pinActive || (pq <= 0 && top >= -1 && top < 44)) html.dataset.head = foot > 44 ? 'asfalto' : (prev?.dataset.tone || 'concreto');
        swingStep(foot, dt);
      };

      // FREE (fallback, e.g. Materiais could not load its 3D stage): the door unrolls out of its housing as the
      // section comes up, bottom edge first, no lock.
      const paintFree = (dt: number) => {
        const vh = innerHeight, Hd = door.offsetHeight;
        const s = root.getBoundingClientRect().top;
        const k = clamp(Hd / (vh * 1.05), 1, 2.2);
        const u = clamp(k * (vh - s), 0, Hd);
        door.style.transform = `translate(0, ${(u - Hd + bump.y).toFixed(1)}px)`;
        if (u >= Hd && !landed) { landed = true; land(); } else if (u < Hd * 0.8) landed = false;
        if (mounted && u < Hd) unmount();
        else if (!mounted && landed && u >= Hd) playMount();
        if (u <= 0) resetMount();
        swingStep(u, dt);
      };
      const paintDoor = (dt: number) => (root.dataset.lock ? paintLocked(dt) : paintFree(dt));

      let visible = false;
      // on screen: the section's own box plus the pin's length (a trigger on the pinned element itself is not pushed
      // by its own pin; with a short section it would switch off before the door is down)
      const vis = ScrollTrigger.create({
        trigger: root, start: 'top bottom', end: () => `bottom+=${Math.round(LOCK() + HOLD())} top`,
        onToggle: (s) => { visible = s.isActive; paintDoor(0); },
      });
      ScrollTrigger.refresh();
      const tick = (_t: number, dtMs: number) => {
        secTick();
        if (visible) paintDoor(Math.min(0.05, dtMs / 1000));
      };
      gsap.ticker.add(tick);
      paintDoor(0);
      // opened past the section already (reload, anchor): everything in its final state, no entrance
      if (root.getBoundingClientRect().bottom < 0) { landed = true; finishMount(); }
      kills.push(() => {
        gsap.ticker.remove(tick); vis.kill(); pin.kill(); gsap.killTweensOf([bump, sweep]);
        mount.progress(1, true).kill();
        gsap.set([kicker, ...words, leadP, dial, sign, notice, ...tapes, ...buttons].filter(Boolean), { clearProps: 'all' });
        delete root.dataset.pen;
        ScrollTrigger.removeEventListener('refreshInit', layout);
        delete root.dataset.door; delete root.dataset.sweep; delete root.dataset.lock; delete sign.dataset.pre;
        door.style.transform = ''; root.style.clipPath = '';
        prev?.style.removeProperty('--tail');
        if (prev) prev.style.marginBottom = '';
        if (housing) housing.style.transform = '';
        if (lead) lead.style.cssText = '';
        if (swing) swing.style.transform = '';
        segs.forEach((s) => s.classList.remove('is-lit'));
      });
    }
    if (reduced) {
      const id1 = setInterval(secTick, 1000);
      kills.push(() => clearInterval(id1));
    }
    const id = setInterval(update, 30_000);

    return () => {
      clearInterval(id);
      ac.abort();
      io.disconnect();
      kills.forEach((k) => k());
      gsap.killTweensOf([...segs, hand]);
    };
  });
}
