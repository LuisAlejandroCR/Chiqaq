// mini.ts: small SVG khipu renderer (single-stroke cords, Locke knots, dotted empty cords) used by the five and the state cards.
import type { Cord, KhipuView, Rgb } from './types';
import { svg } from './util';

export interface MiniOpts {
  w: number;
  h: number;
  padX?: number;
  top?: number;
  knots?: boolean;
  cordW?: number;
  /** draw every cord as a dotted grey thread, hanging still (not evaluable, not found) */
  muted?: boolean;
}

export const lum = (c: Rgb): number => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
export const rgbStr = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`;

export function rgbList(c: Cord): Rgb[] {
  if (!c.rgb) return [];
  return Array.isArray(c.rgb[0]) ? (c.rgb as Rgb[]) : [c.rgb as Rgb];
}

export function cordX(i: number, n: number, o: MiniOpts): number {
  const px = o.padX ?? 10;
  return n <= 1 ? o.w / 2 : px + (i * (o.w - 2 * px)) / (n - 1);
}

/** Locke knots along one cord: singles for 10/100/1000, a long knot for 2-9, a ring (figure-eight) for 1. */
function knotsFor(value: number, x: number, y0: number, len: number, color: string, r: number): SVGGElement {
  const g = svg('g', { class: 'kn' });
  const digits = String(Math.max(0, Math.round(value))).padStart(4, '0').split('').map(Number);
  const at = [0.22, 0.42, 0.6, 0.8];
  digits.forEach((d, k) => {
    if (d === 0) return;
    const y = y0 + len * at[k];
    if (k < 3) {
      for (let j = 0; j < d; j++) g.append(svg('circle', { cx: x, cy: y + j * r * 2.1, r, fill: color }));
    } else if (d === 1) {
      g.append(svg('circle', { class: 'ring', cx: x, cy: y, r: r * 1.05, fill: 'none', stroke: color, 'stroke-width': r * 0.7 }));
    } else {
      g.append(svg('rect', { x: x - r, y: y - r * (0.6 + d * 0.28), width: r * 2, height: r * (1.2 + d * 0.56), rx: r, fill: color }));
    }
  });
  return g;
}

/** Returns the svg and, per cord, its <g> (so callers can move cords for the shuffle or sway them). */
export function drawMini(view: KhipuView, o: MiniOpts): { el: SVGSVGElement; cords: SVGGElement[] } {
  const s = svg('svg', { viewBox: `0 0 ${o.w} ${o.h}`, class: 'mini', 'aria-hidden': 'true', focusable: 'false' });
  const top = o.top ?? 8;
  const n = view.cords.length;
  const len = o.h - top - 10;
  const cw = o.cordW ?? 1.8;
  const cords: SVGGElement[] = [];
  s.append(
    svg('line', { class: o.muted ? 'prim muted' : 'prim', x1: 0, y1: top, x2: o.w, y2: top }),
  );
  view.cords.forEach((c, i) => {
    const x = cordX(i, n, o);
    const g = svg('g', { class: 'cd' });
    g.style.setProperty('--k', String(i));
    const cols = rgbList(c);
    const first = cols[0];
    const empty = c.value === null;
    const stroke = o.muted || !first ? 'var(--ink-muted)' : rgbStr(first);
    const cls = !o.muted && first ? (lum(first) > 0.8 ? 'lt' : lum(first) < 0.12 ? 'dk' : '') : '';
    if (cls) g.classList.add(cls);
    if (o.muted || empty) {
      g.append(svg('line', { class: 'dot', x1: x, y1: top, x2: x, y2: top + len, stroke, 'stroke-width': cw + 0.4 }));
    } else {
      g.append(svg('line', { class: 'u', x1: x, y1: top, x2: x, y2: top + len, 'stroke-width': cw + 1.6 }));
      g.append(svg('line', { x1: x, y1: top, x2: x, y2: top + len, stroke, 'stroke-width': cw }));
      if (cols.length > 1) {
        g.append(svg('line', { x1: x, y1: top, x2: x, y2: top + len, stroke: rgbStr(cols[1]), 'stroke-width': cw, 'stroke-dasharray': `${cw * 1.6} ${cw * 1.6}` }));
      }
      if (o.knots !== false && c.value !== null) g.append(knotsFor(c.value, x, top, len, stroke, Math.max(1.5, cw * 0.9)));
    }
    s.append(g);
    cords.push(g);
  });
  return { el: s, cords };
}

/** Static bead histogram: one bead per `unit` shuffles in each bin (never fewer than one for a non-empty bin). */
export function beadStack(bins: number[], w: number, h: number, r: number): { el: SVGSVGElement; unit: number } {
  const s = svg('svg', { viewBox: `0 0 ${w} ${h}`, class: 'beads', 'aria-hidden': 'true', focusable: 'false' });
  const rows = Math.max(1, Math.floor((h - 2) / (r * 2.2)));
  const unit = Math.max(1, Math.ceil(Math.max(1, ...bins) / rows));
  const bw = w / bins.length;
  bins.forEach((c, i) => {
    const k = c > 0 ? Math.ceil(c / unit) : 0;
    for (let j = 0; j < k; j++) s.append(svg('circle', { class: 'bd', cx: (i + 0.5) * bw, cy: h - 2 - r - j * r * 2.2, r }));
  });
  return { el: s, unit };
}
