// compare.logic.test.ts: pure logic of the comparison (codes, pairing of shared cords, histogram geometry, readings, loaders) against the real exported data.
import { beforeEach, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import type { Cord } from '../src/types';
import { codesOf, findKhipus, histogram, keyOf, loadCompareIndex, loadDoc, parseDoc, parseIndex, readingOf, resetCompareCache, sharedCords, shufflesAtOrAbove, swatch } from '../src/compareLogic';

const DIR = new URL('../public/data/compare/', import.meta.url);
const read = (f: string): unknown => JSON.parse(readFileSync(new URL(f, DIR), 'utf8'));
const have = existsSync(new URL('index.json', DIR));
const cord = (order: number, value: number | null, color: string | null): Cord => ({ order, value, color, rgb: null, group_s1: null, group_s2: null });

describe('codes and search', () => {
  it('reads QU and KH codes with or without space, short codes as prefixes', () => {
    expect(codesOf('QU0504')).toEqual(['QU0504']);
    expect(codesOf('qu 0504 kh05')).toEqual(['QU0504', 'KH05']);
    expect(codesOf('no evaluable')).toEqual([]);
  });
  it.skipIf(!have)('finds the khipu of the lowest p by QU, by KH and by prefix', () => {
    const index = parseIndex(read('index.json'));
    expect(index?.source).toBe('dev/analisis@80319cc, n=1000, seed 1549');
    expect(findKhipus(index!, 'QU0504').map(keyOf)).toEqual(['QU0504-KH0519']);
    expect(findKhipus(index!, 'KH0519').map(keyOf)).toEqual(['QU0504-KH0519']);
    expect(findKhipus(index!, 'QU05').length).toBeGreaterThan(1);
    expect(findKhipus(index!, 'azar')).toEqual([]);
  });
  it.skipIf(!have)('the index holds every khipu with the copied figures', () => {
    const index = parseIndex(read('index.json'))!;
    expect(index.count).toBe(606);
    const e = index.entries.find((x) => x.id === 'QU0504')!;
    expect(e.S1.p).toBe(0.002997002997002997);
    expect(e.S1.p_bh).toBe(1);
    expect(e.S1.score).toEqual({ sum: null, structure: null, color: 0.8333333333333334, round: null });
  });
  it('drops malformed entries and malformed documents', () => {
    expect(parseIndex({ source: 's', entries: [{ id: 'X' }] })?.entries).toEqual([]);
    expect(parseIndex(null)).toBeNull();
    expect(parseDoc({ id: 'X', cords: [], groups: [] })).toBeNull();
  });
});

describe('shared cords', () => {
  it('pairs one to one, value and color first, in any position', () => {
    const a = [cord(1, 400, 'W'), cord(2, 150, 'KB'), cord(3, 150, 'KB'), cord(4, 7, 'AB')];
    const b = [cord(1, 150, 'AB'), cord(2, 400, 'W'), cord(3, 150, 'KB')];
    const s = sharedCords(a, b);
    expect(s.a).toEqual(['both', 'both', 'value', 'none']);
    expect(s.b).toEqual(['value', 'both', 'both']);
    expect([s.both, s.value]).toEqual([2, 1]);
  });
  it('never pairs a cord without value, and a missing color gives at most "value"', () => {
    const s = sharedCords([cord(1, null, 'W'), cord(2, 5, null)], [cord(1, null, 'W'), cord(2, 5, null)]);
    expect(s.a).toEqual(['none', 'value']);
  });
  it.skipIf(!have)('A and QU1001 count the same pairs from both sides', () => {
    const a = parseDoc(read('QU0504-KH0519.json'))!;
    const m = parseDoc(read('QU1001.json'))!;
    const ab = sharedCords(a.cords, m.cords);
    const ba = sharedCords(m.cords, a.cords);
    expect(ab.both + ab.value).toBeLessThanOrEqual(Math.min(a.cords.length, m.cords.length));
    expect(ab.a.filter((x) => x !== 'none').length).toBe(ab.b.filter((x) => x !== 'none').length);
    expect(ba.both).toBe(ab.both);
  });
});

describe('histogram and reading', () => {
  it.skipIf(!have)('draws one bar per bin and puts the marker at the observed value', () => {
    const nl = parseDoc(read('QU0504-KH0519.json'))!.S1.null!;
    const h = histogram(nl.bins, nl.observed, { x: 10, y: 0, w: 400, h: 100 });
    expect(h.bars).toHaveLength(nl.bins.length);
    expect(h.markerX).toBeCloseTo(10 + nl.observed * 400, 9);
    expect(Math.max(...h.bars.map((b) => b.h))).toBeCloseTo(100, 9);
  });
  it('keeps the marker inside the plot', () => {
    expect(histogram([1, 2], 3, { x: 0, y: 0, w: 100, h: 10 }).markerX).toBe(100);
  });
  it('recovers k from p = (1 + k) / (n + 1)', () => {
    expect(shufflesAtOrAbove(0.002997002997002997, 1000)).toBe(2);
    expect(shufflesAtOrAbove(1 / 1001, 1000)).toBe(0);
  });
  it('reads the lowest-p khipu as the tail that the correction removes', () => {
    expect(readingOf(0.003, 1, 0.05)).toBe('tail');
    expect(readingOf(0.3, 0.3, 0.05)).toBe('inside');
    expect(readingOf(0.001, 0.01, 0.05)).toBe('survives');
  });
  it('builds a swatch for one color, for a split and for none', () => {
    expect(swatch([1, 2, 3])).toBe('rgb(1,2,3)');
    expect(swatch([[1, 2, 3], [4, 5, 6]])).toContain('linear-gradient');
    expect(swatch(null)).toBe('transparent');
  });
});

describe('loaders', () => {
  beforeEach(resetCompareCache);
  const ok = (body: unknown): typeof fetch => (async () => ({ ok: true, json: async () => body })) as unknown as typeof fetch;
  const bad: typeof fetch = (async () => ({ ok: false })) as unknown as typeof fetch;
  it('loads the index once and caches it', async () => {
    let calls = 0;
    const f = (async () => {
      calls++;
      return { ok: true, json: async () => ({ source: 's', entries: [] }) };
    }) as unknown as typeof fetch;
    await loadCompareIndex('/', f);
    await loadCompareIndex('/', f);
    expect(calls).toBe(1);
  });
  it('does not remember a failure', async () => {
    expect(await loadCompareIndex('/', bad)).toBeNull();
    await Promise.resolve();
    expect((await loadCompareIndex('/', ok({ source: 's', entries: [] })))?.count).toBe(0);
  });
  it('asks for one khipu file by name', async () => {
    const urls: string[] = [];
    const f = (async (u: string) => {
      urls.push(u);
      return { ok: false };
    }) as unknown as typeof fetch;
    expect(await loadDoc('/x/', 'QU0504-KH0519', f)).toBeNull();
    expect(urls).toEqual(['/x/data/compare/QU0504-KH0519.json']);
  });
});
