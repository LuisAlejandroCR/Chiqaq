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
/** What the rest of each block already adds up to, apart from the three cords of the game. */
export const FIXED = { left: 1500, right: 1240 } as const;
export const GOALS = { left: 2000, right: 1880 } as const;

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
