// spine.guard.test.ts: regression tests of the pure geometry behind U4 (strands crossing text, threads outside their basket strip).
import { describe, expect, it } from 'vitest';
import { densify, inBox, mergeBlocks, routeAround, segmentHits, stripX, translateYOf } from '../src/spineGuard';
import type { Box } from '../src/spineGuard';

describe('routing around text (bug A)', () => {
  const block: Box = { l: 320, t: 300, r: 900, b: 420 };
  const opts = { pad: 12, spread: 8, maxX: 1400, cut: 2 };
  const line = (x: number, y0: number, y1: number, n: number): [Float64Array, Float64Array] => {
    const x_ = new Float64Array(n);
    const y_ = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      x_[k] = x;
      y_[k] = y0 + ((y1 - y0) * k) / (n - 1);
    }
    return [x_, y_];
  };
  const touches = (x: Float64Array, y: Float64Array, runs: [number, number][], q: Box): boolean =>
    runs.some(([a, b]) => {
      for (let k = a; k < b; k++) if (inBox(x[k], y[k], q)) return true;
      for (let k = a + 1; k < b; k++) if (segmentHits(x[k - 1], y[k - 1], x[k], y[k], q)) return true;
      return false;
    });

  it('reads the entrance shift from a computed transform', () => {
    expect(translateYOf('none')).toBe(0);
    expect(translateYOf('matrix(1, 0, 0, 1, 0, 24)')).toBe(24);
    expect(translateYOf('garbage')).toBe(0);
  });

  it('merges the lines of a paragraph into one block and keeps far text apart', () => {
    const lines: Box[] = [
      { l: 320, t: 300, r: 880, b: 324 },
      { l: 320, t: 328, r: 860, b: 352 },
      { l: 320, t: 356, r: 700, b: 380 },
      { l: 320, t: 700, r: 600, b: 724 },
    ];
    const out = mergeBlocks(lines, 30, 24);
    expect(out).toHaveLength(2);
    expect(out[0]).toEqual({ l: 320, t: 300, r: 880, b: 380 });
  });

  it('detects segments through a box, also when both ends are outside it', () => {
    expect(segmentHits(0, 360, 1000, 360, block)).toBe(true);
    expect(segmentHits(0, 100, 1000, 120, block)).toBe(false);
    expect(segmentHits(200, 200, 500, 500, block)).toBe(true);
  });

  it('moves a strand that hangs through the text to the free column on its right, with no ink inside the block', () => {
    const [x, y] = line(580, 100, 700, 120);
    const runs = routeAround(x, y, 120, [block], opts);
    expect(runs.length).toBeGreaterThan(0);
    expect(touches(x, y, runs, block)).toBe(false);
    const inBand = Array.from(y).findIndex((v) => v > 340);
    expect(x[inBand]).toBeGreaterThan(block.r);
  });

  it('keeps a strand that never meets the text exactly where it was', () => {
    const [x, y] = line(1200, 100, 700, 60);
    const runs = routeAround(x, y, 60, [block], opts);
    expect(runs).toEqual([[0, 60]]);
    expect(x[10]).toBe(1200);
  });

  it('drops the part of a strand inside the text when there is no free column (a narrow screen)', () => {
    const wide: Box = { l: 16, t: 300, r: 359, b: 420 };
    const [x, y] = line(180, 100, 700, 120);
    const runs = routeAround(x, y, 120, [wide], { ...opts, maxX: 369 });
    expect(touches(x, y, runs, wide)).toBe(false);
    expect(runs.length).toBe(2); // the part above and the part below
  });

  it('resamples a polyline to points at most `step` apart', () => {
    const ox = new Float64Array(200);
    const oy = new Float64Array(200);
    const m = densify([0, 0, 0], [0, 100, 200], 3, 8, 200, ox, oy);
    expect(m).toBeGreaterThanOrEqual(26);
    for (let k = 1; k < m; k++) expect(Math.hypot(ox[k] - ox[k - 1], oy[k] - oy[k - 1])).toBeLessThanOrEqual(8.01);
    expect(oy[m - 1]).toBeCloseTo(200, 5);
  });
});

describe('thread strips (bug B)', () => {
  const strips = [
    { l: 0, r: 357.3 },
    { l: 373.3, r: 730.6 },
    { l: 746.6, r: 1104 },
  ];
  const bandPx = 1104;
  const toPx = (x: number): number => (x / 600) * bandPx;

  it('keeps every thread inside the strip of its basket for any count, early and settled', () => {
    for (const n of [1, 2, 150, 455]) {
      for (const inset of [0.03, 0.14]) {
        strips.forEach((s) => {
          for (let k = 0; k < n; k++) {
            const px = toPx(stripX(s, (k + 0.5) / n, inset, bandPx, 600));
            expect(px).toBeGreaterThanOrEqual(s.l);
            expect(px).toBeLessThanOrEqual(s.r);
          }
        });
      }
    }
  });

  it('never lands in the gap between baskets and leaves an empty basket without threads', () => {
    const gap = toPx(stripX(strips[0], 1, 0.03, bandPx, 600));
    expect(gap).toBeLessThan(strips[1].l);
  });

  it('clamps an out-of-range fraction to the strip', () => {
    expect(toPx(stripX(strips[1], 5, 0, bandPx, 600))).toBeCloseTo(strips[1].r, 5);
    expect(toPx(stripX(strips[1], -3, 0, bandPx, 600))).toBeCloseTo(strips[1].l, 5);
  });
});
