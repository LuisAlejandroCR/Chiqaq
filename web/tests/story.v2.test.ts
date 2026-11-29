// story.v2.test.ts: unit tests of the v2 logic of story scene 1: the hand-played game (drag past the dashed line, knot steppers,
// totals and sum lines from the real QU1001 cords), the map-like zoom, the label rows and the front-facing yaw.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BLOCK_LEFT, BLOCK_RIGHT, FIXED, GOALS, KNOT_LEFT, KNOT_MAX, KNOT_RIGHT, LANES_L1, MOVER, ZOOM_MAX, ZOOM_MIN,
  clampDrag, clampZoom, gameNumbers, useModel, frontYaw, handTotals, handValue, knotGoal, knotsDone, labelRows, panFor, pastDash, stepKnot, sumLine, wheelZoom,
} from '../src/storyModel';

const model = JSON.parse(readFileSync(new URL('../public/data/QU1001.S1.json', import.meta.url), 'utf8')) as { cords: { order: number; value: number | null }[] };
const val = (o: number): number => model.cords.find((c) => c.order === o)?.value ?? 0;
const gv = { mover: val(MOVER), left: val(KNOT_LEFT), right: val(KNOT_RIGHT) };
useModel(model.cords);

describe('sum lines from the real QU1001 cords', () => {
  it('left block 1-6 and 25 is 400 + 400 + 150 + 150 + 200 + 200 + 500 = 2000', () => {
    expect(sumLine(BLOCK_LEFT, model.cords)).toEqual({ terms: [400, 400, 150, 150, 200, 200, 500], total: 2000 });
  });
  it('right block 7-21 and 26 adds up to 1880 with sixteen terms', () => {
    const r = sumLine(BLOCK_RIGHT, model.cords);
    expect(r.total).toBe(GOALS.right);
    expect(r.terms).toHaveLength(16);
  });
  it('the fixed parts of the game agree with the data', () => {
    expect(FIXED.left).toBe(sumLine(BLOCK_LEFT, model.cords).total - gv.left);
    expect(FIXED.right).toBe(sumLine(BLOCK_RIGHT, model.cords).total - gv.mover - gv.right);
  });
  it('goals and fixed parts are computed from the data at run time (2000/1880, 1500/1240)', () => {
    expect(gameNumbers(model.cords)).toEqual({ goals: { left: 2000, right: 1880 }, fixed: { left: 1500, right: 1240 } });
    expect(GOALS).toEqual({ left: 2000, right: 1880 });
    expect(FIXED).toEqual({ left: 1500, right: 1240 });
  });
  it('a cord without value adds nothing', () => {
    expect(sumLine([1, 2], [{ order: 1, value: 5 }, { order: 2, value: null }])).toEqual({ terms: [5], total: 5 });
  });
});

describe('the game by hand', () => {
  const goal = { left: knotGoal(gv.left), right: knotGoal(gv.right) };
  it('the knot goals are 5 on cord 25 and 4 on cord 11', () => {
    expect(goal).toEqual({ left: 5, right: 4 });
    expect(knotGoal(null)).toBe(0);
  });
  it('steppers stay between 0 and the maximum', () => {
    expect(stepKnot(0, -1)).toBe(0);
    expect(stepKnot(3, 1)).toBe(4);
    expect(stepKnot(KNOT_MAX, 1)).toBe(KNOT_MAX);
  });
  it('totals walk 1740/1240, then 1500/1480, then each knot adds 100 up to 2000/1880', () => {
    expect(handTotals(0, gv, { left: 0, right: 0 })).toEqual({ left: 1740, right: 1240 });
    expect(handTotals(1, gv, { left: 0, right: 0 })).toEqual({ left: 1500, right: 1480 });
    expect(handTotals(1, gv, { left: 2, right: 1 })).toEqual({ left: 1700, right: 1580 });
    expect(handTotals(2, gv, goal)).toEqual({ left: GOALS.left, right: GOALS.right });
    expect(knotsDone(goal, goal)).toBe(true);
    expect(knotsDone({ left: 6, right: 4 }, goal)).toBe(false);
  });
  it('the game cords show the knots tied by hand, then the real value', () => {
    expect(handValue(0, KNOT_LEFT, 500, { left: 3, right: 0 })).toBe(0);
    expect(handValue(1, KNOT_LEFT, 500, { left: 3, right: 0 })).toBe(300);
    expect(handValue(1, KNOT_RIGHT, 400, { left: 3, right: 2 })).toBe(200);
    expect(handValue(2, KNOT_LEFT, 500, { left: 5, right: 4 })).toBe(500);
    expect(handValue(0, MOVER, 240, { left: 0, right: 0 })).toBe(240);
  });
  it('cord 13 settles only past the dashed line and slides on one bounded axis', () => {
    expect(pastDash(1)).toBe(true);
    expect(pastDash(0)).toBe(false);
    expect(pastDash(LANES_L1.middle)).toBe(false);
    expect(clampDrag(-1000)).toBeGreaterThanOrEqual(LANES_L1.middle - 20);
    expect(clampDrag(1000)).toBeLessThanOrEqual(LANES_L1.far + 20);
  });
});

describe('zoom like a map', () => {
  it('is clamped and the plain wheel never reaches it (only Ctrl+wheel deltas are fed)', () => {
    expect(clampZoom(10)).toBe(ZOOM_MAX);
    expect(clampZoom(0.1)).toBe(ZOOM_MIN);
    expect(wheelZoom(1, -300)).toBeGreaterThan(1);
    expect(wheelZoom(1, 300)).toBeLessThan(1);
  });
  it('keeps the point under the cursor still', () => {
    const pan = 10;
    const cursor = 100;
    const z0 = 1;
    const z1 = 2;
    const before = (cursor - pan) / z0; // model offset under the cursor
    const pan1 = panFor(pan, cursor, z1 / z0);
    expect(pan1 + before * z1).toBeCloseTo(cursor);
  });
});

describe('labels and the front', () => {
  it('overlapping labels drop to the next row, separate ones share a row', () => {
    expect(labelRows([{ x: 0, w: 100 }, { x: 60, w: 100 }, { x: 300, w: 50 }], 6)).toEqual([0, 1, 0]);
    expect(labelRows([{ x: 0, w: 10 }, { x: 100, w: 10 }], 6)).toEqual([0, 0]);
  });
  it('the front yaw is the nearest full turn', () => {
    expect(frontYaw(0)).toBe(0);
    expect(frontYaw(0.3)).toBe(0);
    expect(frontYaw(2 * Math.PI + 0.4)).toBeCloseTo(2 * Math.PI);
    expect(frontYaw(-7)).toBeCloseTo(-2 * Math.PI);
  });
});

describe('scene 1 strings (word rule of 29-nov)', () => {
  it('carry no zero-width characters, in either language', async () => {
    const { EN, ES } = await import('../src/strings/story');
    for (const s of [...Object.values(EN), ...Object.values(ES)]) expect(/[​‌‍⁠﻿]/.test(s)).toBe(false);
  });
  it('step 3 takes its goals from the data, not from digits written by hand', async () => {
    const { EN, ES } = await import('../src/strings/story');
    for (const s of [EN['story.s3'], ES['story.s3']]) {
      expect(s).toContain('{left}');
      expect(s).toContain('{right}');
      expect(/\d/.test(s)).toBe(false);
    }
  });
});
