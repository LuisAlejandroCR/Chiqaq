// khipu3d.test.ts: unit tests of the pure 3D khipu geometry (projection, layout, Locke knots, colors).
import { describe, expect, it } from 'vitest';
import { anchorXs, colorStops, knotsFor, layoutPanels, mainCord, pendant, project, rotate, LEVELS, SPAN } from '../src/khipu3dMath';

const panel = { x: 0, y: 0, w: 400, h: 300 };

describe('rotate and project', () => {
  it('a zero view leaves the point alone', () => {
    const p = rotate({ x: 1, y: 2, z: 3 }, { yaw: 0, pitch: 0 });
    expect(p.x).toBeCloseTo(1);
    expect(p.y).toBeCloseTo(2);
    expect(p.z).toBeCloseTo(3);
  });
  it('a quarter turn moves the right end toward the camera axis', () => {
    const p = rotate({ x: 1, y: 0, z: 0 }, { yaw: Math.PI / 2, pitch: 0 });
    expect(p.x).toBeCloseTo(0);
    expect(Math.abs(p.z)).toBeCloseTo(1);
  });
  it('rotation keeps the length of a vector', () => {
    const p = rotate({ x: 0.7, y: -0.4, z: 0.2 }, { yaw: 1.1, pitch: 0.3 });
    expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(Math.hypot(0.7, 0.4, 0.2));
  });
  it('perspective: nearer points are larger and farther points are smaller', () => {
    const near = project({ x: 0, y: 0, z: 0.5 }, { yaw: 0, pitch: 0 }, panel);
    const far = project({ x: 0, y: 0, z: -0.5 }, { yaw: 0, pitch: 0 }, panel);
    expect(near.s).toBeGreaterThan(far.s);
    expect(near.depth).toBeLessThan(far.depth);
  });
  it('the origin of the primary cord projects near the horizontal center of the panel', () => {
    const c = project({ x: 0, y: 0, z: 0 }, { yaw: 0, pitch: 0 }, panel);
    expect(c.x).toBeCloseTo(200);
  });
});

describe('geometry', () => {
  it('anchors are evenly spaced and centered', () => {
    const xs = anchorXs(26);
    expect(xs).toHaveLength(26);
    expect(xs[0]).toBeCloseTo(-SPAN / 2);
    expect(xs[25]).toBeCloseTo(SPAN / 2);
    expect(anchorXs(1)).toEqual([0]);
    expect(anchorXs(0)).toEqual([]);
  });
  it('the primary cord is bowed: the middle is nearer than the ends', () => {
    const m = mainCord();
    expect(m[Math.floor(m.length / 2)].z).toBeGreaterThan(m[0].z);
  });
  it('a pendant starts on the primary cord and falls', () => {
    const p = pendant(0.3, 3);
    expect(p[0].x).toBeCloseTo(0.3);
    expect(p[p.length - 1].y).toBeLessThan(p[0].y - 1);
  });
});

describe('Locke knots', () => {
  it('no knots for an empty cord or zero', () => {
    expect(knotsFor(null)).toEqual([]);
    expect(knotsFor(0)).toEqual([]);
  });
  it('400 is four simple knots in the hundreds place', () => {
    const k = knotsFor(400);
    expect(k).toHaveLength(4);
    expect(k.every((n) => n.kind === 'single')).toBe(true);
    expect(Math.abs(k[1].frac - LEVELS.h)).toBeLessThan(0.05);
  });
  it('68 is six tens and a long knot of 8 turns in the units', () => {
    const k = knotsFor(68);
    expect(k.filter((n) => n.kind === 'single')).toHaveLength(6);
    const long = k.filter((n) => n.kind === 'long');
    expect(long).toHaveLength(1);
    expect(long[0].turns).toBe(8);
    expect(long[0].frac).toBeCloseTo(LEVELS.u);
  });
  it('unit 1 is a figure-eight and not a long knot', () => {
    const k = knotsFor(11);
    expect(k.map((n) => n.kind)).toEqual(['single', 'eight']);
  });
  it('the number of knots follows the digits', () => {
    expect(knotsFor(1234).length).toBe(1 + 2 + 3 + 1);
  });
});

describe('colors and layout', () => {
  const grey: [number, number, number] = [90, 90, 90];
  it('a single rgb, a mottled list and a null cord', () => {
    expect(colorStops([1, 2, 3], grey)).toEqual([[1, 2, 3]]);
    expect(colorStops([[1, 2, 3], [4, 5, 6]], grey)).toHaveLength(2);
    expect(colorStops(null, grey)).toEqual([grey]);
  });
  it('one khipu fills the canvas; two sit side by side when wide and stack when narrow', () => {
    expect(layoutPanels(1000, 1).panels).toHaveLength(1);
    const wide = layoutPanels(1000, 2);
    expect(wide.panels[1].x).toBeCloseTo(500);
    expect(wide.panels[1].y).toBe(0);
    const narrow = layoutPanels(375, 2);
    expect(narrow.panels[1].x).toBe(0);
    expect(narrow.panels[1].y).toBeGreaterThan(0);
    expect(narrow.height).toBe(narrow.panels[1].y * 2);
  });
});
