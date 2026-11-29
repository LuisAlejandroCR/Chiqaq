// khipu-levels.test.ts: the three reading levels (one group of at most 8 cords, the two blocks, every cord) and the selection emphasis, on the real QU1001 view.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cordEmphasis, selectedCord } from '../src/highlight';
import { blockOrders, levelOneGroup, levelOrders, MAX_GROUP } from '../src/khipuLevels';
import type { KhipuView } from '../src/types';

const view = JSON.parse(readFileSync(new URL('../public/data/QU1001.S2.json', import.meta.url), 'utf-8')) as KhipuView;

describe('reading levels of QU1001', () => {
  it('level 1 is one S1 group of at most 8 cords, with its recorded sum', () => {
    const g = levelOneGroup(view)!;
    expect(g.orders.length).toBeGreaterThan(0);
    expect(g.orders.length).toBeLessThanOrEqual(MAX_GROUP);
    expect(g.sum).toBe(800);
    const o = levelOrders(view, 1)!;
    expect([...o].sort((a, b) => a - b)).toEqual([7, 8, 9, 10, 11, 12]);
  });
  it('level 2 keeps the two blocks and drops the cords outside them', () => {
    const o = levelOrders(view, 2)!;
    expect(o.size).toBe(blockOrders(view).length);
    expect(o.size).toBeGreaterThan(MAX_GROUP);
    expect(o.size).toBeLessThan(view.cords.length);
    expect(o.has(1) && o.has(25) && o.has(7) && o.has(26)).toBe(true);
    expect(o.has(22)).toBe(false);
  });
  it('level 3 is every cord (null)', () => {
    expect(levelOrders(view, 3)).toBeNull();
  });
});

describe('selection emphasis', () => {
  it('thickens the selected cord and fades the others; with no selection nothing changes', () => {
    expect(cordEmphasis(3, 3, 0.3)).toEqual({ alpha: 1, extra: 3 });
    expect(cordEmphasis(2, 3, 1).alpha).toBeLessThan(1);
    expect(cordEmphasis(2, 3, 1).extra).toBe(0);
    expect(cordEmphasis(2, -1, 0.3)).toEqual({ alpha: 0.3, extra: 0 });
  });
  it('the pointer wins over the keyboard focus', () => {
    expect(selectedCord(4, 1)).toBe(4);
    expect(selectedCord(-1, 1)).toBe(1);
  });
});
