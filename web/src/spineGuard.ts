// spineGuard.ts: pure geometry for the scroll spine and the thread field of chapter 3 (text guard boxes, basket strips, thread x positions).
// Kept free of the DOM so it can be tested: the spine erases its ink inside the guard boxes, and each thread stays inside its basket strip.

export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** Smallest rect holding both. */
export function unionBox(a: Box, b: Box): Box {
  return { l: Math.min(a.l, b.l), t: Math.min(a.t, b.t), r: Math.max(a.r, b.r), b: Math.max(a.b, b.b) };
}

/**
 * Merges text line rects into blocks (a paragraph, a column of paragraphs): two rects join when the vertical gap is at most
 * `gapY` and the horizontal gap at most `gapX`. A strand then goes around a whole block, not around every line.
 */
export function mergeBlocks(rects: Box[], gapY: number, gapX: number): Box[] {
  let out = rects.map((q) => ({ ...q }));
  for (let pass = 0; pass < 8; pass++) {
    let merged = false;
    const next: Box[] = [];
    for (const q of out) {
      const hit = next.findIndex((n) => q.t <= n.b + gapY && q.b >= n.t - gapY && q.l <= n.r + gapX && q.r >= n.l - gapX);
      if (hit >= 0) {
        next[hit] = unionBox(next[hit], q);
        merged = true;
      } else next.push(q);
    }
    out = next;
    if (!merged) break;
  }
  return out;
}

export const grow = (q: Box, d: number): Box => ({ l: q.l - d, t: q.t - d, r: q.r + d, b: q.b + d });

/** True when the point lies inside the box. */
export function inBox(x: number, y: number, q: Box): boolean {
  return x >= q.l && x <= q.r && y >= q.t && y <= q.b;
}

/** True when the segment (x1,y1)-(x2,y2) touches the box (Liang-Barsky clipping). */
export function segmentHits(x1: number, y1: number, x2: number, y2: number, q: Box): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, x1 - q.l],
    [dx, q.r - x1],
    [-dy, y1 - q.t],
    [dy, q.b - y1],
  ];
  for (const [p, v] of edges) {
    if (p === 0) {
      if (v < 0) return false;
    } else {
      const r = v / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return true;
}

/** Linear resampling of a polyline to points at most `step` px apart (never fewer than n, never more than max). Returns the count written. */
export function densify(px: ArrayLike<number>, py: ArrayLike<number>, n: number, step: number, max: number, ox: Float64Array, oy: Float64Array): number {
  let len = 0;
  for (let i = 1; i < n; i++) len += Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1]);
  const m = Math.max(n, Math.min(max, Math.ceil(len / step) + 1));
  let seg = 1;
  let acc = 0;
  let segLen = Math.hypot(px[1] - px[0], py[1] - py[0]);
  for (let k = 0; k < m; k++) {
    const target = (len * k) / (m - 1);
    while (seg < n - 1 && acc + segLen < target) {
      acc += segLen;
      seg++;
      segLen = Math.hypot(px[seg] - px[seg - 1], py[seg] - py[seg - 1]);
    }
    const t = segLen > 0 ? Math.min(1, Math.max(0, (target - acc) / segLen)) : 0;
    ox[k] = px[seg - 1] + (px[seg] - px[seg - 1]) * t;
    oy[k] = py[seg - 1] + (py[seg] - py[seg - 1]) * t;
  }
  return m;
}

export interface RouteOpts {
  /** blocks are kept clear by this much when a point is moved out of one */
  pad: number;
  /** extra distance to the right of a block (per strand, so the strands do not pile onto one line) */
  spread: number;
  /** rightmost x a strand may take; a point that would need more is dropped */
  maxX: number;
  /** a segment is dropped when it touches a block grown by this much */
  cut: number;
}

/**
 * Routes a dense polyline around text blocks: a point inside a block (grown by `pad`) moves to the free column on its right;
 * a point with no free column, and any segment that would still touch a block, is dropped. The result is written in place and
 * returned as runs of consecutive points [start, end) that are safe to draw. The ink leaves the path itself; nothing is erased.
 */
export function routeAround(x: Float64Array, y: Float64Array, n: number, blocks: Box[], o: RouteOpts): [number, number][] {
  const padded = blocks.map((q) => grow(q, o.pad));
  const cutBoxes = blocks.map((q) => grow(q, o.cut));
  const ok = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    let px = x[k];
    for (let it = 0; it < 6; it++) {
      let moved = false;
      for (const q of padded) {
        if (inBox(px, y[k], q)) {
          px = q.r + o.spread;
          moved = true;
        }
      }
      if (!moved) break;
    }
    x[k] = px;
    ok[k] = px <= o.maxX && !cutBoxes.some((q) => inBox(px, y[k], q)) ? 1 : 0;
  }
  const runs: [number, number][] = [];
  let start = -1;
  for (let k = 0; k < n; k++) {
    const link = k > 0 && ok[k] && ok[k - 1] && !cutBoxes.some((q) => segmentHits(x[k - 1], y[k - 1], x[k], y[k], q));
    if (ok[k] && (start < 0 || !link)) {
      if (start >= 0) runs.push([start, k]);
      start = k;
    } else if (!ok[k] && start >= 0) {
      runs.push([start, k]);
      start = -1;
    }
  }
  if (start >= 0) runs.push([start, n]);
  return runs;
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
