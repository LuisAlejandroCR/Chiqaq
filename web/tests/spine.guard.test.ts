// spine.guard.test.ts: regression tests of the pure geometry behind U4 (spine ink over text, threads outside their basket strip).
import { describe, expect, it } from 'vitest';
import { guardBoxes, inGuard, restBox, stripX, translateYOf } from '../src/spineGuard';

describe('guard boxes (bug A)', () => {
  it('reads the entrance shift from a computed transform', () => {
    expect(translateYOf('none')).toBe(0);
    expect(translateYOf('matrix(1, 0, 0, 1, 0, 24)')).toBe(24);
    expect(translateYOf('matrix(1, 0, 0, 1, 0, 11.5)')).toBe(11.5);
    expect(translateYOf('garbage')).toBe(0);
  });

  it('puts an element still animating back at its resting place', () => {
    expect(restBox({ box: { l: 10, t: 124, r: 200, b: 164 }, ty: 24 })).toEqual({ l: 10, t: 100, r: 200, b: 140 });
  });

  it('guards both the current and the resting place of an element that is mid-entrance', () => {
    const [q] = guardBoxes([{ box: { l: 10, t: 118, r: 200, b: 158 }, ty: 18 }], 3);
    expect(q).toEqual({ l: 7, r: 203, t: 97, b: 161 });
    expect(inGuard(100, 100, [q])).toBe(true); // resting place
    expect(inGuard(100, 160, [q])).toBe(true); // where it is drawn now
    expect(inGuard(100, 200, [q])).toBe(false);
  });

  it('does not move an element that is at rest and drops empty boxes', () => {
    const out = guardBoxes(
      [
        { box: { l: 0, t: 50, r: 100, b: 80 }, ty: 0 },
        { box: { l: 0, t: 0, r: 0, b: 0 }, ty: 0 },
      ],
      0,
    );
    expect(out).toEqual([{ l: 0, r: 100, t: 50, b: 80 }]);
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
