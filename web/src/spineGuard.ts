// spineGuard.ts: pure geometry for the scroll spine and the thread field of chapter 3 (text guard boxes, basket strips, thread x positions).
// Kept free of the DOM so it can be tested: the spine erases its ink inside the guard boxes, and each thread stays inside its basket strip.

export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface Measured {
  /** the box as the browser reports it now (may still be shifted by an entrance translateY) */
  box: Box;
  /** the vertical offset that entrance transform adds right now (0 once the element is at rest) */
  ty: number;
}

/** The place an element will occupy once its entrance animation is over. */
export function restBox(m: Measured): Box {
  return { l: m.box.l, r: m.box.r, t: m.box.t - m.ty, b: m.box.b - m.ty };
}

/**
 * Boxes the spine must not paint over. An element that is still animating its entrance is guarded at its current place
 * and at its resting place, so the geometry never depends on how far the animation has got. Empty boxes are dropped.
 */
export function guardBoxes(items: Measured[], pad: number): Box[] {
  const out: Box[] = [];
  for (const m of items) {
    if (m.box.r - m.box.l < 1 || m.box.b - m.box.t < 1) continue;
    const rest = restBox(m);
    out.push({ l: m.box.l - pad, r: m.box.r + pad, t: Math.min(m.box.t, rest.t) - pad, b: Math.max(m.box.b, rest.b) + pad });
  }
  return out;
}

/** True when the point lies in any guard box. */
export function inGuard(x: number, y: number, boxes: Box[]): boolean {
  return boxes.some((q) => x >= q.l && x <= q.r && y >= q.t && y <= q.b);
}

/** Vertical shift (px) read from a computed `transform` value ("none" or "matrix(a, b, c, d, tx, ty)"). */
export function translateYOf(transform: string): number {
  const m = /^matrix\(([^)]+)\)$/.exec(transform.trim());
  if (!m) return 0;
  const ty = parseFloat(m[1].split(',')[5]);
  return Number.isFinite(ty) ? ty : 0;
}

/** Horizontal strip of one basket, in px relative to the thread band. */
export interface Strip {
  l: number;
  r: number;
}

/**
 * x position (in the viewBox of the thread band) of the `frac` point (0..1) of a basket strip, kept `inset` of the strip
 * away from both edges. `bandPx` is the rendered width of the band, `viewW` its viewBox width.
 */
export function stripX(strip: Strip, frac: number, inset: number, bandPx: number, viewW: number): number {
  const w = strip.r - strip.l;
  const f = Math.min(1, Math.max(0, frac));
  const px = strip.l + w * (inset + (1 - 2 * inset) * f);
  return (px / bandPx) * viewW;
}
