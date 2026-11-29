// story3Model.ts: pure logic of story scene 3 ("Solve", the sealed rule and the result): the three basket counts and the four reasons
// of the not-evaluable khipus read from corpus.json (S1), the place of every little cord in its basket, the fill timing, the fall of
// the QU1001 cords from scene 2 into the baskets (tied to the scroll, same lateral sweep for every cord) and the seal date line.
// No DOM, so vitest runs it in node.
import type { CorpusSeg } from './types';
import { sweep } from './story2Model';

export type BasketKey = 'compatible' | 'not' | 'ne';
export const BASKETS: BasketKey[] = ['compatible', 'not', 'ne'];
export type Level3 = 1 | 2;

/** The three counts of S1, in basket order. */
export function basketCounts(s: CorpusSeg): [number, number, number] {
  return [s.compatible, s.not_compatible, s.not_evaluable];
}

/** The reasons of the not-evaluable khipus, largest first (ties by key, so the order is stable). */
export function reasons(s: CorpusSeg): { key: string; n: number }[] {
  return Object.entries(s.not_evaluable_reasons ?? {})
    .map(([key, n]) => ({ key, n }))
    .sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
}

/** Reason of the i-th not-evaluable cord: the reasons fill the basket one after another, largest first. */
export function reasonOf(i: number, rs: { key: string; n: number }[]): number {
  let acc = 0;
  for (let r = 0; r < rs.length; r++) {
    acc += rs[r].n;
    if (i < acc) return r;
  }
  return Math.max(0, rs.length - 1);
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Inner box of each basket in a canvas of width w and height h (CSS px): three equal columns, the top band left for the count. */
export function basketBoxes(w: number, h: number, top = 30, pad = 8): Box[] {
  const col = w / 3;
  return [0, 1, 2].map((i) => ({ x: i * col + pad + 4, y: top + 4, w: col - 2 * pad - 8, h: h - top - 12 }));
}

/** One grid step for every basket (the same density, so the piles compare honestly): the largest count fits its box. */
export function gridStep(boxW: number, boxH: number, maxCount: number): number {
  if (maxCount <= 0) return 6;
  let g = Math.sqrt((boxW * boxH) / (maxCount * 1.6));
  // shrink until the pile of the largest basket fits (rows are 1.6 steps apart)
  for (let i = 0; i < 40; i++) {
    const cols = Math.max(1, Math.floor(boxW / g));
    if (Math.ceil(maxCount / cols) * g * 1.6 <= boxH) break;
    g *= 0.95;
  }
  return Math.min(g, 8);
}

/** The rest place (x of the cord, y of its top) of the i-th cord in a basket box, filled from the bottom row up. */
export function slot(i: number, b: Box, g: number): { x: number; y: number } {
  const cols = Math.max(1, Math.floor(b.w / g));
  const row = Math.floor(i / cols);
  const col = i % cols;
  const used = cols * g;
  return { x: b.x + (b.w - used) / 2 + (col + 0.5) * g, y: b.y + b.h - (row + 1) * g * 1.6 };
}

/** Fill timing (ms): every basket starts together and finishes together; cord i of n lands at landAt(i, n). */
export const SPREAD = 900;
export const FALL = 350;
export const FILL_MS = SPREAD + FALL;
export const landAt = (i: number, n: number): number => (n > 1 ? (i / (n - 1)) * SPREAD : 0) + FALL;
/** Progress of the fall of cord i of n at time ms since the fill started (0 = above the canvas, 1 = in its place). */
export const fallProgress = (ms: number, i: number, n: number): number => Math.max(0, Math.min(1, (ms - (landAt(i, n) - FALL)) / FALL));

/** Basket of the k-th of the m QU1001 cords that fall from scene 2: shared out in the proportion of the three counts. */
export function cordBasket(k: number, m: number, counts: [number, number, number]): number {
  const total = counts[0] + counts[1] + counts[2];
  if (total <= 0) return 1;
  const share = (k + 0.5) / Math.max(1, m);
  let acc = 0;
  for (let b = 0; b < 3; b++) {
    acc += counts[b] / total;
    if (share < acc) return b;
  }
  return 2;
}

/** Scroll progress of the fall from scene 2: 0 when the stage is half on screen (its top at vh - stageH / 2), 1 when it sits in the
 *  middle of the viewport (its top at (vh - stageH) / 2, never lower than a whole stage plus 8 px above the bottom), so the fall takes a
 *  real stretch of scroll and lands with the whole stage on screen. With no height: from the viewport bottom to 35%. */
export function fallScroll(stageTop: number, vh: number, stageH = 0): number {
  const start = vh - stageH / 2;
  const end = stageH > 0 ? Math.min((vh - stageH) / 2, vh - stageH - 8) : vh * 0.35;
  if (start <= end) return stageTop <= end ? 1 : 0;
  return Math.max(0, Math.min(1, (start - stageTop) / (start - end)));
}

const easeIO = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A falling QU1001 cord at scroll progress p: its tie point, its length (it shortens as it falls) and the sweep at point u. */
export function fallingCord(p: number, lane: number, target: { x: number; y: number }, len0: number, top0: number): { x: number; y: number; len: number; sw: (u: number) => number } {
  const e = easeIO(p);
  return {
    x: lane + (target.x - lane) * e,
    y: top0 + (target.y - top0) * e,
    len: len0 * (1 - 0.85 * e),
    sw: (u) => sweep(p, u),
  };
}

const MONTHS = {
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** The date line of the seal from an ISO time with offset, as in the approved mockup: ES "27-nov-2026 · 23:44 Lima",
 *  EN "27 Nov 2026 · 23:44 Lima" (Lima = UTC-05:00), else the offset. */
export function sealWhen(iso: string, lang: 'es' | 'en' = 'es'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/.exec(iso);
  if (!m) return iso;
  const off = m[5] ?? '';
  const zone = off === '-05:00' ? 'Lima' : off === 'Z' || off === '' ? 'UTC' : `UTC${off}`;
  const mon = MONTHS[lang][Number(m[2]) - 1] ?? m[2];
  const day = String(Number(m[3]));
  const date = lang === 'es' ? `${day}-${mon}-${m[1]}` : `${day} ${mon} ${m[1]}`;
  return `${date} · ${m[4]} ${zone}`;
}
/** Scene 3 is the active one once its top passes the upper 40% of the viewport (the same threshold as scene 2). */
export const scene3Active = (top3: number, vh: number): boolean => top3 <= vh * 0.4;
