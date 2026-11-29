// storyModel.ts: pure logic of story scene 1 ("Learn"): which cords each level shows, their lanes, the three-step game and its totals.
// No DOM, so vitest runs it in node; the canvas stage (storyStage.ts) and the scene (story1.ts) only read from here.

export type Level = 1 | 2 | 3;
export type Step = 0 | 1 | 2 | 3;

/** Cord of the model khipu (QU1001) as the stage needs it. */
export interface ModelCord {
  order: number;
  value: number | null;
}

/** Game cords: 13 moves to the right block, 11 and 25 get their knots. */
export const MOVER = 13;
export const KNOT_LEFT = 25;
export const KNOT_RIGHT = 11;
/** What the rest of each block already adds up to, apart from the three cords of the game, and the block totals (the goals).
 *  Not written by hand: useModel() fills both from the QU1001 cords loaded at run time (0 until then). */
export const FIXED: { left: number; right: number } = { left: 0, right: 0 };
export const GOALS: { left: number; right: number } = { left: 0, right: 0 };

/** Spacing of the lanes (model units) of levels 2 and 3, and the three fixed lanes of level 1. */
export const SPACING: Record<2 | 3, number> = { 2: 44, 3: 12.5 };
export const LANES_L1 = { left: -120, middle: -50, right: 60, far: 120 } as const;
/** Depth the selected cord comes forward (negative z is toward the viewer), and the small depth sway of every cord. */
export const SELECT_Z = -28;
export const SWAY = 5;
export const SWAY_RATE = 900;

/** Orders shown by each level: three cords, a block of seven (1 to 6 and 25) or all of them. */
export function levelOrders(level: Level, total: number): number[] {
  if (level === 1) return [KNOT_LEFT, MOVER, KNOT_RIGHT];
  if (level === 2) return [1, 2, 3, 4, 5, 6, KNOT_LEFT];
  return Array.from({ length: total }, (_, i) => i + 1);
}

/** The lane (rest x) of every cord of a level; a cord only changes lane in level 1, when the game moves cord 13. */
export function lanes(level: Level, step: Step, total: number): Map<number, number> {
  const out = new Map<number, number>();
  const orders = levelOrders(level, total);
  if (level === 1) {
    out.set(KNOT_LEFT, LANES_L1.left);
    out.set(KNOT_RIGHT, LANES_L1.right);
    out.set(MOVER, step >= 1 ? LANES_L1.far : LANES_L1.middle);
    return out;
  }
  const sp = SPACING[level];
  orders.forEach((o, i) => out.set(o, (i - (orders.length - 1) / 2) * sp));
  return out;
}

/** Rest lane of a cord that the current level does not show (it keeps its level-3 lane, so it never "jumps"). */
export function restLane(order: number, total: number): number {
  return lanes(3, 0, total).get(order) ?? 0;
}

/** Value written on a cord: in level 1 cords 11 and 25 start without knots and receive them in step 2. */
export function shownValue(level: Level, step: Step, order: number, value: number | null): number | null {
  if (level === 1 && step < 2 && (order === KNOT_LEFT || order === KNOT_RIGHT)) return 0;
  return value;
}

export interface GameValues {
  mover: number;
  left: number;
  right: number;
}

/** Totals of the left and right blocks at a game step (values of cords 13, 25 and 11 come from the model data). */
export function totals(step: Step, v: GameValues): { left: number; right: number } {
  const moved = step >= 1;
  const knotted = step >= 2;
  return {
    left: FIXED.left + (moved ? 0 : v.mover) + (knotted ? v.left : 0),
    right: FIXED.right + (moved ? v.mover : 0) + (knotted ? v.right : 0),
  };
}

export const nextStep = (s: Step): Step => (s >= 3 ? 3 : ((s + 1) as Step));

/** Enter selects the next cord from left to right (the first one when none is selected, back to the first after the last). */
export function nextOrder(visible: { order: number; lane: number }[], selected: number | null): number | null {
  if (!visible.length) return null;
  const sorted = visible.slice().sort((a, b) => a.lane - b.lane || a.order - b.order);
  const i = sorted.findIndex((c) => c.order === selected);
  return sorted[(i + 1) % sorted.length].order;
}

/** Pendulum of a cord around its tie: tip offset in depth (dz) and sideways (dx) at time t (ms). Reduced motion: still (0, 0). */
export function pendulum(t: number, order: number, spacing: number, moving: boolean): { dx: number; dz: number } {
  if (!moving) return { dx: 0, dz: 0 };
  const ph = t / SWAY_RATE + order * 1.7;
  return { dx: Math.sin(ph + 1.1) * sideAmp(spacing), dz: Math.sin(ph) * SWAY };
}

/** Side swing of the tip: a small share of the lane spacing, so a cord can never reach its neighbor (the lane check allows 25%). */
export function sideAmp(spacing: number): number {
  return Math.min(0.12 * spacing, 4);
}

/** Static natural lean of the tip (alternating by order), a smaller share still, added to the pendulum. */
export function lean(order: number, spacing: number): number {
  return (order % 2 === 0 ? 1 : -1) * Math.min(0.04 * spacing, 1.2);
}

/** Lane spacing of the current level (the smallest gap between lanes). */
export function laneSpacing(level: Level): number {
  return level === 1 ? 70 : SPACING[level];
}

// ---- v2: the game played by hand (drag cord 13, knot 25 and 11 with steppers, verify the sums) and the map-like zoom ----

/** Knots on the two game cords, counted in hundreds (one single knot at the hundreds level = 100). */
export interface Knots {
  left: number; // cord 25
  right: number; // cord 11
}
export const KNOT_MAX = 9;
/** Hundreds knots a cord value needs (500 -> 5); a cord without value needs none. */
export const knotGoal = (value: number | null): number => (value && value > 0 ? Math.round(value / 100) : 0);
/** One press of a stepper: adds or removes a knot, between 0 and KNOT_MAX. */
export const stepKnot = (n: number, dir: 1 | -1): number => Math.max(0, Math.min(KNOT_MAX, n + dir));
/** Both cords carry exactly their knots: step 2 (verify) can start. */
export const knotsDone = (k: Knots, goal: Knots): boolean => k.left === goal.left && k.right === goal.right;

/** Totals while playing by hand: cord 13 leaves the left block at step 1, and the knots add 100 each from step 1 on. */
export function handTotals(step: Step, v: GameValues, k: Knots): { left: number; right: number } {
  const moved = step >= 1;
  return {
    left: FIXED.left + (moved ? 0 : v.mover) + (moved ? k.left * 100 : 0),
    right: FIXED.right + (moved ? v.mover : 0) + (moved ? k.right * 100 : 0),
  };
}

/** Value drawn on a game cord of level 1: no knots at step 0, the hand-tied hundreds at step 1, the real value after. */
export function handValue(step: Step, order: number, value: number | null, k: Knots): number | null {
  if (order === KNOT_LEFT || order === KNOT_RIGHT) {
    if (step === 0) return 0;
    if (step === 1) return (order === KNOT_LEFT ? k.left : k.right) * 100;
  }
  return value;
}

/** Orders of the two blocks of the Huánuco model (PREREGISTRO.md §2): state block 1-6 and 25, local block 7-21 and 26. */
export const BLOCK_LEFT = [1, 2, 3, 4, 5, 6, 25];
export const BLOCK_RIGHT = [...Array.from({ length: 15 }, (_, i) => i + 7), 26];

/** Sum line of a block from the real cords: the terms in cord order and their total (a cord without value adds nothing). */
export function sumLine(orders: number[], cords: ModelCord[]): { terms: number[]; total: number } {
  const terms = orders.map((o) => cords.find((c) => c.order === o)?.value ?? null).filter((v): v is number => v !== null);
  return { terms, total: terms.reduce((s, v) => s + v, 0) };
}

/** Block totals (goals) and the fixed part of each block (the block without the three game cords) from the model cords. */
export function gameNumbers(cords: ModelCord[]): { fixed: { left: number; right: number }; goals: { left: number; right: number } } {
  const v = (o: number): number => cords.find((c) => c.order === o)?.value ?? 0;
  const goals = { left: sumLine(BLOCK_LEFT, cords).total, right: sumLine(BLOCK_RIGHT, cords).total };
  // cord 13 starts in the left block and belongs to the right one; 25 (left) and 11 (right) start without knots
  return { goals, fixed: { left: goals.left - v(KNOT_LEFT), right: goals.right - v(MOVER) - v(KNOT_RIGHT) } };
}

/** Loads the numbers of the game from the model cords into FIXED and GOALS (called once the QU1001 data arrives). */
export function useModel(cords: ModelCord[]): void {
  const n = gameNumbers(cords);
  Object.assign(FIXED, n.fixed);
  Object.assign(GOALS, n.goals);
}

/** Cord 13 is dropped past the dashed line (x = 0): it settles in the right block; otherwise it goes back. */
export const pastDash = (x: number): boolean => x > 0;
/** While dragged, cord 13 moves on one axis only, between a little left of its lane and a little right of the far lane. */
export const clampDrag = (x: number): number => Math.max(LANES_L1.middle - 20, Math.min(LANES_L1.far + 20, x));

/** Zoom of the stage: 1 at start, between ZOOM_MIN and ZOOM_MAX; buttons step by ZOOM_STEP, Ctrl+wheel and pinch are continuous. */
export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 1.25;
export const clampZoom = (z: number): number => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
/** Zoom factor of one Ctrl+wheel event (deltaY in px: negative zooms in). */
export const wheelZoom = (z: number, deltaY: number): number => clampZoom(z * Math.exp(-deltaY * 0.0015));
/** Keeps the point under the cursor still while zooming: new pan from the old pan, the cursor offset from the center and the ratio. */
export const panFor = (pan: number, cursor: number, ratio: number): number => cursor - (cursor - pan) * ratio;

/** Labels under the cords: a label that would overlap the previous one on its row drops to the next row (they never collide). */
export function labelRows(labels: { x: number; w: number }[], gap: number): number[] {
  const order = labels.map((_, i) => i).sort((a, b) => labels[a].x - labels[b].x);
  const rowsEnd: number[] = [];
  const out = new Array<number>(labels.length).fill(0);
  for (const i of order) {
    const left = labels[i].x - labels[i].w / 2;
    let r = rowsEnd.findIndex((end) => left >= end + gap);
    if (r < 0) {
      r = rowsEnd.length;
      rowsEnd.push(0);
    }
    rowsEnd[r] = labels[i].x + labels[i].w / 2;
    out[i] = r;
  }
  return out;
}

/** The nearest front-facing yaw (a multiple of a full turn), so grabbing a game cord never spins the khipu more than half a turn. */
export const frontYaw = (yaw: number): number => Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI;
