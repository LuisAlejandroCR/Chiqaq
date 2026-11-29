// story.model.test.ts: unit tests of the pure logic of story scene 1: level cords, lanes, game totals, Enter order, pendulum limits.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { useModel, GOALS, KNOT_LEFT, KNOT_RIGHT, MOVER, lanes, laneSpacing, lean, levelOrders, nextOrder, nextStep, pendulum, shownValue, sideAmp, totals } from '../src/storyModel';

const gv = { mover: 240, left: 500, right: 400 };
const data = JSON.parse(readFileSync(new URL('../public/data/QU1001.S1.json', import.meta.url), 'utf8')) as { cords: { order: number; value: number | null }[] };
useModel(data.cords);

describe('levels', () => {
  it('show 3, 7 and 26 cords', () => {
    expect(levelOrders(1, 26)).toHaveLength(3);
    expect(levelOrders(2, 26)).toEqual([1, 2, 3, 4, 5, 6, 25]);
    expect(levelOrders(3, 26)).toHaveLength(26);
  });
  it('lanes are distinct and centered', () => {
    for (const lv of [2, 3] as const) {
      const xs = [...lanes(lv, 0, 26).values()].sort((a, b) => a - b);
      expect(new Set(xs).size).toBe(xs.length);
      expect(xs[0] + xs[xs.length - 1]).toBeCloseTo(0);
    }
  });
  it('only cord 13 changes lane, and only in level 1 when the game moves it', () => {
    const a = lanes(1, 0, 26);
    const b = lanes(1, 1, 26);
    expect(a.get(MOVER)).not.toBe(b.get(MOVER));
    expect(a.get(KNOT_LEFT)).toBe(b.get(KNOT_LEFT));
    expect(a.get(KNOT_RIGHT)).toBe(b.get(KNOT_RIGHT));
    expect(lanes(3, 0, 26)).toEqual(lanes(3, 3, 26));
  });
});

describe('game', () => {
  it('totals walk 1740/1240, 1500/1480, 2000/1880', () => {
    expect(totals(0, gv)).toEqual({ left: 1740, right: 1240 });
    expect(totals(1, gv)).toEqual({ left: 1500, right: 1480 });
    expect(totals(2, gv)).toEqual({ left: GOALS.left, right: GOALS.right });
    expect(GOALS).toEqual({ left: 2000, right: 1880 });
    expect(totals(3, gv)).toEqual(totals(2, gv));
  });
  it('steps stop at 3', () => {
    expect(nextStep(0)).toBe(1);
    expect(nextStep(3)).toBe(3);
  });
  it('cords 11 and 25 have no knots until step 2', () => {
    expect(shownValue(1, 1, KNOT_LEFT, 500)).toBe(0);
    expect(shownValue(1, 2, KNOT_LEFT, 500)).toBe(500);
    expect(shownValue(3, 0, KNOT_LEFT, 500)).toBe(500);
  });
});

describe('Enter and pendulum', () => {
  it('Enter walks the cords left to right and wraps', () => {
    const v = [
      { order: 5, lane: 10 },
      { order: 7, lane: -10 },
    ];
    expect(nextOrder(v, null)).toBe(7);
    expect(nextOrder(v, 7)).toBe(5);
    expect(nextOrder(v, 5)).toBe(7);
    expect(nextOrder([], null)).toBeNull();
  });
  it('the pendulum plus the lean stay under a quarter of the lane spacing at every level', () => {
    for (const lv of [1, 2, 3] as const) {
      const sp = laneSpacing(lv);
      for (let t = 0; t < 20000; t += 37) {
        const p = pendulum(t, 13, sp, true);
        expect(Math.abs(p.dx) + Math.abs(lean(13, sp))).toBeLessThanOrEqual(0.25 * sp);
      }
      expect(sideAmp(sp)).toBeLessThan(0.25 * sp);
    }
  });
  it('reduced motion is still', () => {
    expect(pendulum(1234, 3, 12.5, false)).toEqual({ dx: 0, dz: 0 });
  });
});
