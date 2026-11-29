// story2.model.test.ts: unit tests of the pure logic of story scene 2 (the Huánuco model): blocks of the cords, block sums and the
// difference from the published QU1001 fixture, decimal marks, cord ranges, level opacities, the staged travel from scene 1 and the
// strings' ES/EN parity.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  GAME, PICK_Z, SPACING2, TRAVEL_START, activeScene, blockOf, blockSums, flight, flyAlpha, flyY, lane2, levelAlpha, pctText, rangeText,
  sweep, travelGroup, travelProgress, travelWindow,
} from '../src/story2Model';
import { BLOCK_LEFT, BLOCK_RIGHT, sideAmp, lean } from '../src/storyModel';
import * as S2 from '../src/strings/story2';

const fixture = JSON.parse(readFileSync(new URL('../public/fixtures/QU1001.json', import.meta.url), 'utf8')) as { cords: { order: number; value: number | null }[] };
const sumOf = (orders: number[]): number => fixture.cords.filter((c) => orders.includes(c.order)).reduce((s, c) => s + (c.value ?? 0), 0);
const orders = fixture.cords.map((c) => c.order);

describe('blocks of the model (PREREGISTRO.md §2)', () => {
  it('state 1-6 and 25, local 7-21 and 26, residual 22-24', () => {
    expect(orders.filter((o) => blockOf(o) === 'st')).toEqual([1, 2, 3, 4, 5, 6, 25]);
    expect(orders.filter((o) => blockOf(o) === 'lo')).toEqual([...Array.from({ length: 15 }, (_, i) => i + 7), 26]);
    expect(orders.filter((o) => blockOf(o) === 're')).toEqual([22, 23, 24]);
  });
  it('block sums come from the cords, and the difference is a share of the larger block', () => {
    const s = blockSums(fixture.cords);
    expect(s.st).toBe(sumOf(BLOCK_LEFT));
    expect(s.lo).toBe(sumOf(BLOCK_RIGHT));
    expect(s.re).toBe(sumOf([22, 23, 24]));
    expect(s.diff).toBe(s.st - s.lo);
    expect(s.pct).toBeCloseTo((Math.abs(s.diff) / Math.max(s.st, s.lo)) * 100, 10);
  });
  it('an empty khipu gives zero, not NaN', () => {
    expect(blockSums([])).toEqual({ st: 0, lo: 0, re: 0, diff: 0, pct: 0 });
  });
});

describe('text helpers', () => {
  it('one decimal with the decimal mark of the language', () => {
    expect(pctText(6, 'es')).toBe('6,0');
    expect(pctText(6, 'en')).toBe('6.0');
    expect(pctText(12.345, 'es')).toBe('12,3');
  });
  it('cord ranges as runs', () => {
    expect(rangeText(BLOCK_LEFT, 'y')).toBe('1–6 y 25');
    expect(rangeText(BLOCK_RIGHT, 'and')).toBe('7–21 and 26');
    expect(rangeText([22, 23, 24], 'y')).toBe('22–24');
    expect(rangeText([3, 1], 'y')).toBe('1 y 3');
    expect(rangeText([], 'y')).toBe('');
  });
});

describe('lanes and levels', () => {
  it('26 lanes in cord order, evenly spaced and centered', () => {
    const l = orders.map((o) => lane2(o, orders.length));
    l.slice(1).forEach((x, i) => expect(x - l[i]).toBeCloseTo(SPACING2));
    expect(l[0] + l[l.length - 1]).toBeCloseTo(0);
  });
  it('the swing of the tip stays well inside a quarter of the lane spacing', () => {
    for (const o of orders) expect(sideAmp(SPACING2) + Math.abs(lean(o, SPACING2))).toBeLessThan(0.25 * SPACING2);
  });
  it('every cord stays visible at every level; level 1 dims the residual, level 3 everything else', () => {
    for (const lv of [1, 2, 3] as const) for (const b of ['st', 'lo', 're'] as const) expect(levelAlpha(lv, b, null)).toBeGreaterThan(0.05);
    expect(levelAlpha(1, 're', null)).toBeLessThan(levelAlpha(1, 'st', null));
    expect(levelAlpha(3, 're', null)).toBeGreaterThan(levelAlpha(3, 'lo', null));
    expect(levelAlpha(1, 'lo', 'st')).toBeLessThan(levelAlpha(1, 'st', 'st'));
    expect(PICK_Z).toBeLessThan(0);
  });
});

describe('travel from scene 1', () => {
  it('groups: the 3 game cords, then the state block, the local block and the residual', () => {
    expect(GAME.map(travelGroup)).toEqual([0, 0, 0]);
    expect(travelGroup(1)).toBe(1);
    expect(travelGroup(7)).toBe(2);
    expect(travelGroup(22)).toBe(3);
  });
  it('the number of cords on the way never drops while scrolling down and ends at 26 (3, 9, 23, 26)', () => {
    let prev = 0;
    const counts = new Set<number>();
    for (let i = 0; i <= 100; i++) {
      const p = i / 100;
      const n = orders.filter((o) => flight(travelGroup(o), p) !== null).length;
      expect(n).toBeGreaterThanOrEqual(prev);
      prev = n;
      counts.add(n);
    }
    expect([...counts]).toEqual([3, 9, 23, 26]);
    expect(TRAVEL_START[0]).toBe(0);
  });
  it('every cord is at rest at the end, with no offset and no sweep', () => {
    for (const o of orders) expect(flight(travelGroup(o), 1)).toBe(1);
    expect(flyY(1)).toBeCloseTo(0);
    expect(sweep(1, 1)).toBeCloseTo(0);
    expect(flyAlpha(null)).toBe(0);
    expect(flyAlpha(0)).toBeGreaterThan(0.05);
  });
  it('the sweep has the same sense and size for every cord at the same moment (so neighbors never cross)', () => {
    for (const f of [0.1, 0.5, 0.9]) {
      const s = sweep(f, 1);
      expect(s).toBeGreaterThan(0);
      expect(sweep(f, 0)).toBe(0);
      expect(sweep(f, 0.5)).toBeLessThan(s);
    }
  });
  it('scroll progress is clamped and the active scene switches when scene 2 reaches the upper 40%', () => {
    expect(travelProgress(-50, 100, 1100)).toBe(0);
    expect(travelProgress(600, 100, 1100)).toBe(0.5);
    expect(travelProgress(5000, 100, 1100)).toBe(1);
    expect(travelProgress(0, 100, 100)).toBe(1);
    expect(activeScene(900, 900)).toBe(1);
    expect(activeScene(300, 900)).toBe(2);
  });
  it('the travel window opens once the scene 2 stage is half on screen and closes when scene 2 reaches the top', () => {
    // stage 280 px tall at document offset 1580, viewport 812: half visible from scrollY = 1580 + 140 - 812 = 908
    expect(travelWindow(287, 1434, 1580, 280, 812)).toEqual([908, 1434]);
    // a short scene 1: the window never opens before the top of scene 1
    expect(travelWindow(100, 400, 450, 300, 900)).toEqual([100, 400]);
    // never past the top of scene 2
    expect(travelWindow(0, 500, 2000, 300, 900)).toEqual([500, 500]);
  });
});

describe('strings of scene 2', () => {
  it('ES and EN have the same keys and the same placeholders, and write no figure by hand', () => {
    expect(Object.keys(S2.ES).sort()).toEqual(Object.keys(S2.EN).sort());
    const slots = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(S2.EN) as (keyof typeof S2.EN)[]) {
      expect(slots(S2.ES[key])).toEqual(slots(S2.EN[key]));
      expect(S2.EN[key].replace(/QU\d+/g, '')).not.toMatch(/\d{2,}/);
      expect(S2.ES[key].replace(/QU\d+/g, '')).not.toMatch(/\d{2,}/);
    }
  });
});
