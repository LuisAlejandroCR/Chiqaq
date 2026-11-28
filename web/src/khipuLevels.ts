// khipuLevels.ts: the three reading levels of the chapter 0 khipu (one group, the two blocks, every cord); pure, so it is testable without a DOM.
// A level is the set of cord orders kept at full alpha; null means every cord.
import type { KhipuView } from './types';

export type Level = 1 | 2 | 3;
export const MAX_GROUP = 8;
/** The two blocks of the 1549 model, as cord-order ranges (the same ranges the signature chapter names). */
export const STATE_BLOCK: [number, number][] = [[1, 6], [25, 25]];
export const LOCAL_BLOCK: [number, number][] = [[7, 21], [26, 26]];

export interface GroupInfo {
  orders: number[];
  from: number;
  to: number;
  sum: number | null;
}

/** The largest S1 group of at most MAX_GROUP cords (first one on a tie), with the sum the pipeline recorded for it. */
export function levelOneGroup(view: KhipuView): GroupInfo | null {
  const byGroup = new Map<number, number[]>();
  for (const c of view.cords) {
    if (c.group_s1 === null) continue;
    byGroup.set(c.group_s1, [...(byGroup.get(c.group_s1) ?? []), c.order]);
  }
  let best: number[] | null = null;
  for (const orders of byGroup.values()) {
    if (orders.length <= MAX_GROUP && (best === null || orders.length > best.length)) best = orders;
  }
  if (!best) return null;
  const from = Math.min(...best);
  const to = Math.max(...best);
  const g = view.groups.find((x) => x.seg === 'S1' && x.from === from && x.to === to);
  return { orders: best, from, to, sum: g?.sum ?? null };
}

/** Orders of the cords inside the two blocks that exist in this view. */
export function blockOrders(view: KhipuView): number[] {
  const inside = (o: number): boolean => [...STATE_BLOCK, ...LOCAL_BLOCK].some(([a, b]) => o >= a && o <= b);
  return view.cords.map((c) => c.order).filter(inside);
}

/** The set of orders at full alpha for a level; null shows every cord. */
export function levelOrders(view: KhipuView, level: Level): Set<number> | null {
  if (level === 3) return null;
  if (level === 1) {
    const g = levelOneGroup(view);
    return g ? new Set(g.orders) : null;
  }
  const b = blockOrders(view);
  return b.length > 0 && b.length < view.cords.length ? new Set(b) : null;
}
