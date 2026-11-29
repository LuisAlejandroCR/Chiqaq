// story2Model.ts: pure logic of story scene 2 ("Explore", the Huánuco model): the block of every cord, the block sums and their
// difference from the real QU1001 cords, the lanes of the 26 cords, what each level shows, and the scroll-bound travel from scene 1
// (3 game cords, then the state block, the local block and the residual cords). No DOM, so vitest runs it in node.
import { BLOCK_LEFT, BLOCK_RIGHT, KNOT_LEFT, KNOT_RIGHT, MOVER, sumLine } from './storyModel';
import type { ModelCord } from './storyModel';

export type Block = 'st' | 'lo' | 're';
export type Level2 = 1 | 2 | 3;

/** The model of PREREGISTRO.md §2: state block 1-6 and 25, local block 7-21 and 26, residual 22-24. */
export const BLOCK_ST = BLOCK_LEFT;
export const BLOCK_LO = BLOCK_RIGHT;
export const RESIDUAL = [22, 23, 24];

export function blockOf(order: number): Block {
  if (BLOCK_ST.includes(order)) return 'st';
  if (BLOCK_LO.includes(order)) return 'lo';
  return 're';
}

export interface BlockSums {
  st: number;
  lo: number;
  re: number;
  /** st minus lo */
  diff: number;
  /** the difference as a share of the larger block, in percent (G3 of §2 compares against the larger one) */
  pct: number;
}

/** Block sums of the real cords (a cord without value adds nothing). */
export function blockSums(cords: ModelCord[]): BlockSums {
  const st = sumLine(BLOCK_ST, cords).total;
  const lo = sumLine(BLOCK_LO, cords).total;
  const re = sumLine(RESIDUAL, cords).total;
  const big = Math.max(st, lo);
  return { st, lo, re, diff: st - lo, pct: big ? (Math.abs(st - lo) / big) * 100 : 0 };
}

/** One decimal, with the decimal mark of the language (ES comma, EN point). */
export const pctText = (pct: number, lang: 'es' | 'en'): string => {
  const s = pct.toFixed(1);
  return lang === 'es' ? s.replace('.', ',') : s;
};

/** Lane spacing (model units) and the lane of each cord: the 26 cords side by side in cord order, centered. */
export const SPACING2 = 12.5;
export const lane2 = (order: number, total: number): number => (order - 1 - (total - 1) / 2) * SPACING2;

/** Depth the picked block comes forward (negative z is toward the viewer). */
export const PICK_Z = -28;

/** Opacity of a cord at a level: level 1 dims the residual cords, level 3 dims everything but them; a picked block dims the rest. */
export function levelAlpha(level: Level2, block: Block, picked: Block | null): number {
  let a = 1;
  if (level === 1 && block === 're') a = 0.3;
  if (level === 3 && block !== 're') a = 0.28;
  if (picked && block !== picked) a = Math.min(a, 0.4);
  return a;
}

// ---- the travel from scene 1: four groups come down by stages, tied to the scroll ----

/** The groups in order of arrival: the 3 cords of the game, the rest of the state block, the rest of the local block, the residual. */
export const GAME = [KNOT_LEFT, MOVER, KNOT_RIGHT];
export function travelGroup(order: number): 0 | 1 | 2 | 3 {
  if (GAME.includes(order)) return 0;
  const b = blockOf(order);
  return b === 'st' ? 1 : b === 'lo' ? 2 : 3;
}
/** Scroll progress (0 = scene 1 at the top, 1 = scene 2 at the top) at which each group starts, and how long its flight lasts. */
export const TRAVEL_START = [0, 0.15, 0.35, 0.55] as const;
export const TRAVEL_DUR = 0.25;
/** Height (model units) a cord starts above its rest place, and the lateral sweep: the same sense and amplitude for every cord. */
export const FLY_H = 120;
export const SWEEP_AMP = 26;

/** Progress of a group's flight at scroll progress p: null before it starts, 0..1 while it comes down, 1 once it rests. */
export function flight(group: number, p: number): number | null {
  const s = TRAVEL_START[group] ?? 0;
  if (p < s && group > 0) return null;
  return Math.max(0, Math.min(1, (p - s) / TRAVEL_DUR));
}

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** Vertical offset (negative = up) of a cord in flight. */
export const flyY = (f: number): number => -(1 - easeOut(f)) * FLY_H;
/** Lateral sweep at a point u (0 = tie, 1 = tip) of a cord in flight: sin(pi f) * amp * u^1.4, identical for all cords, so none cross. */
export const sweep = (f: number, u: number): number => Math.sin(Math.PI * f) * SWEEP_AMP * u ** 1.4;
/** Opacity of a cord in flight: it fades in as it comes down (always above the "visible" threshold once its group started). */
export const flyAlpha = (f: number | null): number => (f === null ? 0 : 0.35 + 0.65 * f);

/** Scroll progress between the top of scene 1 and the top of scene 2 (document offsets), clamped to 0..1. */
export function travelProgress(scrollY: number, top1: number, top2: number): number {
  if (top2 <= top1) return 1;
  return Math.max(0, Math.min(1, (scrollY - top1) / (top2 - top1)));
}

/** The scroll window of the travel, in document offsets: it starts once the scene 2 stage is half on screen (never before the
 *  top of scene 1) and ends when scene 2 reaches the top, so every stage of the travel is drawn on a stage at least half visible. */
export function travelWindow(top1: number, top2: number, stageTop: number, stageH: number, vh: number): [number, number] {
  const start = Math.max(top1, stageTop + stageH / 2 - vh);
  return [Math.min(start, top2), top2];
}

/** The scene whose top has passed the upper 40% of the viewport (1 or 2), from the top of scene 2 relative to the viewport. */
export const activeScene = (scene2Top: number, vh: number): 1 | 2 => (scene2Top <= vh * 0.4 ? 2 : 1);

/** Cord orders as runs: [1..6, 25] -> "1–6 and 25" (the word for "and" comes from the language). */
export function rangeText(orders: number[], and: string): string {
  const s = [...orders].sort((a, b) => a - b);
  const runs: string[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    runs.push(j > i ? `${s[i]}–${s[j]}` : String(s[i]));
    i = j + 1;
  }
  return runs.length > 1 ? `${runs.slice(0, -1).join(', ')} ${and} ${runs[runs.length - 1]}` : (runs[0] ?? '');
}
