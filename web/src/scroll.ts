// scroll.ts: one requestAnimationFrame scroll engine shared by every scroll-linked effect.
// Subscribers get a read phase (measure) and then a write phase (mutate), so a frame never interleaves layout reads with writes.
import { reduced } from './util';

export interface Scrolly {
  read?: (now: number) => void;
  write?: (now: number) => void;
  /** return true to keep the loop running even when the page is not scrolling */
  busy?: () => boolean;
}

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** True when CSS scroll-driven animations (view-timeline) run natively; the JS engine covers the rest. */
export const nativeTimeline: boolean = typeof CSS !== 'undefined' && CSS.supports('animation-timeline', 'view()');

export const state = {
  y: 0,
  /** scroll speed in px per frame, smoothed (signed) */
  vel: 0,
  vh: window.innerHeight,
  vw: window.innerWidth,
};

const subs: Scrolly[] = [];
let raf = 0;
let lastY = window.scrollY;
let quiet = 0;

export function onScroll(s: Scrolly): void {
  subs.push(s);
  wake();
}

export function wake(): void {
  if (!raf) raf = requestAnimationFrame(frame);
}

function frame(now: number): void {
  raf = 0;
  state.y = window.scrollY;
  state.vh = window.innerHeight;
  state.vw = window.innerWidth;
  const dy = state.y - lastY;
  lastY = state.y;
  state.vel += (dy - state.vel) * 0.25;
  if (Math.abs(state.vel) < 0.02) state.vel = 0;
  for (const s of subs) s.read?.(now);
  for (const s of subs) s.write?.(now);
  quiet = dy !== 0 ? 0 : quiet + 1;
  const busy = subs.some((s) => s.busy?.());
  if (!document.hidden && (quiet < 24 || state.vel !== 0 || busy)) raf = requestAnimationFrame(frame);
}

window.addEventListener('scroll', wake, { passive: true });
window.addEventListener('resize', wake);
document.addEventListener('themechange', wake);
document.addEventListener('visibilitychange', wake);

/** True when scroll-linked motion is allowed (reduced motion gets the still, complete page). */
export const linked = (): boolean => !reduced();
