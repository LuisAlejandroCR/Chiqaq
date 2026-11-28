// util.ts: small shared helpers (motion preference, number formatting, seeded RNG, easing, DOM creation).
export const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = (): boolean => reducedMotionQuery.matches;

export const fmt = (n: number): string => new Intl.NumberFormat('en-US').format(n);

/** A statistic as the pipeline reports it: four decimals. */
export const fmt4 = (n: number): string => n.toFixed(4);
/** A p-value: four significant digits below 0.01 (0.002997), four decimals otherwise (0.3047), 1.0 stays 1.0. */
export const fmtP = (p: number): string => (p >= 1 ? p.toFixed(1) : p < 0.01 ? p.toPrecision(4) : p.toFixed(4));

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(arr: T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** cubic-bezier(.65,0,.35,1), the --ease-io token. */
export function easeIO(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
/** Close to cubic-bezier(.2,.8,.2,1), the --ease-out token. */
export function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Animated number that always lands on the real value. Hidden tab, reduced motion
 * or a screenshot taken mid-tween all show the final value.
 */
export function countTo(target: HTMLElement | SVGElement, value: number, ms = 900, format: (n: number) => string = fmt): void {
  const final = format(value);
  target.dataset.final = final;
  const finish = (): void => {
    target.textContent = final;
    if (target instanceof HTMLElement && !reduced()) {
      // the count is tied: a knot closes after the number lands on its real value
      target.classList.remove('knotted');
      requestAnimationFrame(() => target.classList.add('knotted'));
    }
  };
  if (reduced() || document.visibilityState === 'hidden') {
    finish();
    return;
  }
  const t0 = performance.now();
  const step = (now: number): void => {
    if (document.visibilityState === 'hidden') return finish();
    const k = Math.min(1, (now - t0) / ms);
    if (k >= 1) return finish();
    target.textContent = format(Math.round(value * easeOut(k)));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  window.setTimeout(finish, ms + 120);
}
