// storyReveal.ts: the cards and images of the five story scenes ([data-reveal], set by panel() in story.ts and by a scene) appear
// when they enter the screen (IntersectionObserver, no motion library). Reduced motion shows everything at once; a scroll check
// backs the observer, so nothing is ever left invisible when it does not fire; whatever was scrolled past shows without the entrance.
import { reducedMotionQuery } from './util';

const ROOT_CLASS = 'story-rv';
const MARGIN = 40; // px: an element whose top is within this band at the bottom of the screen is not yet "on screen"
const MAX_STEP = 2; // stagger steps inside one scene

export function initStoryReveal(): void {
  const root = document.documentElement;
  if (reducedMotionQuery.matches) return; // everything is already visible, still
  const items = [...document.querySelectorAll<HTMLElement>('section[data-scene] [data-reveal]')];
  if (!items.length) return;
  const steps = new Map<Element, number>();
  for (const e of items) {
    const scene = e.closest('section[data-scene]') as Element;
    const i = steps.get(scene) ?? 0;
    steps.set(scene, i + 1);
    e.style.setProperty('--rv-i', String(Math.min(i, MAX_STEP)));
    e.classList.add('rv-wait'); // only these are hidden by story.css: a [data-reveal] built later is never hidden
  }
  const pending = new Set(items);
  let io: IntersectionObserver | null = null;
  let queued = false;

  const stop = (): void => {
    io?.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
  };
  const show = (e: HTMLElement, instant: boolean): void => {
    if (!pending.delete(e)) return;
    if (instant) e.classList.add('rv-instant');
    e.classList.add('rv-in');
    io?.unobserve(e);
    if (!pending.size) stop();
  };
  /** The fallback: anything on screen appears, anything already above it shows at once. */
  const scan = (): void => {
    const vh = window.innerHeight;
    for (const e of [...pending]) {
      const r = e.getBoundingClientRect();
      if (r.bottom <= 0) show(e, true);
      else if (r.top < vh - MARGIN) show(e, false);
    }
  };
  function onScroll(): void {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  }

  root.classList.add(ROOT_CLASS);
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          const e = en.target as HTMLElement;
          if (en.isIntersecting) show(e, false);
          else if (en.boundingClientRect.bottom <= 0) show(e, true);
        }
      },
      { threshold: 0, rootMargin: `0px 0px -${MARGIN}px 0px` },
    );
    for (const e of items) io.observe(e);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  // after the hidden state has been painted once, so what is on screen at load fades in instead of popping
  requestAnimationFrame(() => requestAnimationFrame(scan));
  window.setTimeout(scan, 1200);
  const all = (): void => {
    for (const e of [...pending]) show(e, true);
  };
  window.addEventListener('beforeprint', all);
  reducedMotionQuery.addEventListener('change', () => {
    if (!reducedMotionQuery.matches) return;
    all();
    root.classList.remove(ROOT_CLASS);
  });
}
