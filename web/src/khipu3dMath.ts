// khipu3dMath.ts: pure geometry for the 3D khipu (cord layout, perspective projection, Locke knot positions, panel layout); no DOM, so it is unit-tested.
// The shape follows a hanging khipu: a gently bowed primary cord and pendant cords that fall with a slight sway.
import type { Rgb } from './types';

export interface V3 {
  x: number;
  y: number;
  z: number;
}
export interface View {
  yaw: number;
  pitch: number;
}
export interface Projected {
  x: number;
  y: number;
  /** pixels per model unit at this depth (perspective scale) */
  s: number;
  /** camera-space depth, larger = farther */
  depth: number;
}
export interface Panel {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type KnotKind = 'single' | 'long' | 'eight';
export interface Knot {
  kind: KnotKind;
  /** position along the cord, 0 (top) to 1 (tip) */
  frac: number;
  /** long knots: number of turns (2 to 9); otherwise 0 */
  turns: number;
}

export const CAMERA_DIST = 4.2;
/** Width of the primary cord and length of the pendants, in model units. */
export const SPAN = 2;
export const DROP = 1.4;
export const STEPS = 18;
/** Fractions of the cord where each decimal place sits; the same convention as khipuCanvas.ts (th, h, t, u). */
export const LEVELS = { th: 0.2, h: 0.4, t: 0.58, u: 0.78 } as const;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Rotation about the vertical axis (yaw) then a tilt about the horizontal axis (pitch). */
export function rotate(p: V3, view: View): V3 {
  const cy = Math.cos(view.yaw);
  const sy = Math.sin(view.yaw);
  const x1 = p.x * cy + p.z * sy;
  const z1 = -p.x * sy + p.z * cy;
  const cp = Math.cos(view.pitch);
  const sp = Math.sin(view.pitch);
  return { x: x1, y: p.y * cp - z1 * sp, z: p.y * sp + z1 * cp };
}

/** Perspective projection into a panel; the model is centered on its own middle height. */
export function project(p: V3, view: View, panel: Panel): Projected {
  const r = rotate({ x: p.x, y: p.y + DROP / 2, z: p.z }, view);
  const focal = CAMERA_DIST * Math.min(0.34 * panel.w, 0.44 * panel.h);
  const depth = CAMERA_DIST - r.z;
  const s = focal / depth;
  return { x: panel.x + panel.w / 2 + r.x * s, y: panel.y + panel.h / 2 - r.y * s, s, depth };
}

/** Anchor x positions of n pendants along the primary cord (evenly spaced, centered). */
export function anchorXs(n: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [0];
  return Array.from({ length: n }, (_, i) => -SPAN / 2 + (SPAN * i) / (n - 1));
}

/** The primary cord is bowed toward the viewer in the middle and sags a little. */
export function mainPoint(x: number): V3 {
  const u = clamp(x / (SPAN / 2), -1, 1);
  const bow = 1 - u * u;
  return { x, y: -0.08 * bow, z: 0.34 * bow };
}

export function mainCord(points = 28): V3[] {
  return Array.from({ length: points }, (_, i) => mainPoint(-SPAN / 2 + (SPAN * i) / (points - 1)));
}

/** A pendant: falls from the primary cord with a slight curve; the sway alternates by index so the cords do not move as a block. */
export function pendant(x: number, index: number, steps = STEPS): V3[] {
  const a = mainPoint(x);
  const dir = index % 2 === 0 ? 1 : -1;
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps;
    const sway = Math.sin(Math.PI * t);
    return { x: a.x + dir * 0.022 * sway, y: a.y - DROP * t, z: a.z + dir * 0.05 * sway * (0.6 + 0.4 * ((index * 7) % 5) / 4) };
  });
}

/** Locke decimal knots: singles for hundreds/tens (and thousands), a long knot with n turns for units 2-9, a figure-eight for unit 1. */
export function knotsFor(value: number | null): Knot[] {
  if (value === null || !Number.isFinite(value) || value <= 0) return [];
  const out: Knot[] = [];
  const places: [number, number][] = [
    [Math.floor(value / 1000) % 10, LEVELS.th],
    [Math.floor(value / 100) % 10, LEVELS.h],
    [Math.floor(value / 10) % 10, LEVELS.t],
  ];
  for (const [d, f] of places) {
    for (let k = 0; k < d; k++) out.push({ kind: 'single', frac: f + (k - (d - 1) / 2) * 0.03, turns: 0 });
  }
  const u = value % 10;
  if (u === 1) out.push({ kind: 'eight', frac: LEVELS.u, turns: 0 });
  else if (u > 1) out.push({ kind: 'long', frac: LEVELS.u, turns: u });
  return out;
}

/** The colors of a cord: one color, or the stripes of a mottled cord; a cord without color falls back to the given neutral. */
export function colorStops(rgb: Rgb | Rgb[] | null, fallback: Rgb): Rgb[] {
  if (!rgb || !Array.isArray(rgb) || rgb.length === 0) return [fallback];
  if (typeof rgb[0] === 'number') return [rgb as Rgb];
  const list = (rgb as Rgb[]).filter((c) => Array.isArray(c) && c.length === 3);
  return list.length ? list : [fallback];
}

/** One panel per khipu: stacked on narrow canvases, side by side on wide ones. */
export function layoutPanels(width: number, count: number): { panels: Panel[]; height: number } {
  const stacked = count > 1 && width < 560;
  const pw = count > 1 && !stacked ? width / count : width;
  const ph = Math.round(clamp(count > 1 && !stacked ? pw * 0.9 : width * 0.64, 300, 520));
  const panels: Panel[] = Array.from({ length: count }, (_, i) => ({
    x: stacked ? 0 : i * pw,
    y: stacked ? i * ph : 0,
    w: pw,
    h: ph,
  }));
  return { panels, height: stacked ? ph * count : ph };
}
