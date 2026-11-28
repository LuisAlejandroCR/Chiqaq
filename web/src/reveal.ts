// reveal.ts: scroll-driven entrance choreography per chapter (IntersectionObserver, no motion library).
// A chapter ties a knot on a thin cord, then its parts settle in order. Reduced motion shows everything at once.
import { el, reducedMotionQuery } from './util';

const MAX_STEP = 5;

export function initReveal(): void {
  if (!('IntersectionObserver' in window)) return;
  const root = document.documentElement;
  const apply = (): void => {
    root.classList.toggle('rv', !reducedMotionQuery.matches);
  };
  apply();
  reducedMotionQuery.addEventListener('change', apply);

  const targets: HTMLElement[] = [];
  document.querySelectorAll<HTMLElement>('main > .chapter').forEach((ch) => {
    const hero = ch.classList.contains('hero');
    if (!hero) {
      const rule = el('div', 'rule');
      rule.setAttribute('aria-hidden', 'true');
      rule.append(el('span', 'rule-line'), el('span', 'rule-knot'));
      ch.prepend(rule);
    }
    let step = 0;
    Array.from(ch.children).forEach((c) => {
      const e = c as HTMLElement;
      // the hero khipu has its own drop-in; only its caption settles
      if (e.classList.contains('hero-stage')) return;
      e.dataset.rv = '';
      e.style.setProperty('--i', String(Math.min(step++, MAX_STEP)));
      targets.push(e);
    });
  });

  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        const t = en.target as HTMLElement;
        if (en.isIntersecting) {
          t.classList.add('in');
          io.unobserve(t);
        } else if (en.boundingClientRect.bottom < 0) {
          // scrolled past before it could play: show it, without the entrance
          t.classList.add('in', 'in-instant');
          io.unobserve(t);
        }
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -8% 0px' },
  );
  targets.forEach((t) => io.observe(t));
}
