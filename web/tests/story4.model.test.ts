// story4.model.test.ts: unit tests of the pure logic of story scene 4 ("Compare"): the S2 histogram, the top five by p, the count at
// or above the model, the place by p, the 5 %-95 % band, the drop order of the published shuffles, beads, the decimal mark, the parts
// of a score (null stays null) and the strings' ES/EN parity with no hand-written figures. Expected values are computed from the JSON.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BENCH_PAGE, DROP_MS, NBINS, PER_BEAD, applying, benchCounts, benchFilter, benchPage, benchRows, vsModel, atOrAbove, band, beads, corpus, dec, dropOrder, droppedBins, evaluable, findKey, oneIn, partsOf, rankByP,
  scene4Active, scoreBins, shownAt, topByP, travelScroll,
} from '../src/story4Model';
import type { IndexEntry, KhipuDoc } from '../src/compareLogic';
import { keyOf } from '../src/compareLogic';
import * as S4 from '../src/strings/story4';

const read = (f: string): unknown => JSON.parse(readFileSync(new URL(`../public/data/compare/${f}`, import.meta.url), 'utf8'));
const entries = (read('index.json') as { entries: IndexEntry[] }).entries;
const model = read('QU1001.json') as KhipuDoc;
const chosen = read('QU0504-KH0519.json') as KhipuDoc;
const ev = evaluable(entries);
const nl = model.S2.null!;

describe('the corpus histogram (S2)', () => {
  it('keeps the evaluable khipus with an observed score and bins them by 0.05', () => {
    expect(ev.every((e) => e.S2.status !== 'not_evaluable' && typeof e.S2.observed === 'number')).toBe(true);
    const b = scoreBins(ev);
    expect(b).toHaveLength(NBINS);
    expect(b.reduce((a, x) => a + x, 0)).toBe(ev.length);
    for (const e of ev) expect(b[Math.min(19, Math.floor((e.S2.observed as number) * 20))]).toBeGreaterThan(0);
  });
  it('the top five are the lowest p, in order', () => {
    const top = topByP(ev);
    expect(top).toHaveLength(5);
    const ps = ev.map((e) => e.S2.p as number).sort((a, b) => a - b);
    expect(top.map((e) => e.S2.p)).toEqual(ps.slice(0, 5));
  });
  it('the benchmark corpus leaves the model out: QU1001 is the reference line, not a bead', () => {
    const c = corpus(ev, 'QU1001');
    expect(ev.some((e) => keyOf(e) === 'QU1001')).toBe(true);
    expect(c.some((e) => keyOf(e) === 'QU1001')).toBe(false);
    expect(c).toHaveLength(ev.length - 1);
    expect(scoreBins(c).reduce((a, x) => a + x, 0)).toBe(ev.filter((e) => e.id !== 'QU1001').length);
  });
  it('counts the corpus khipus at or above the model (the model not included) and the compatible ones among them', () => {
    const r = atOrAbove(ev, nl.observed, 'QU1001');
    const ge = ev.filter((e) => e.id !== 'QU1001' && (e.S2.observed as number) >= nl.observed);
    expect(r.n).toBe(ge.length);
    expect(r.compatible).toBe(ge.filter((e) => e.S2.status === 'compatible').length);
    expect(atOrAbove(corpus(ev, 'QU1001'), nl.observed, 'QU1001')).toEqual(r);
  });
  it('places the lowest p first among the others', () => {
    const top = topByP(ev.filter((e) => keyOf(e) !== 'QU1001'));
    expect(rankByP(ev, keyOf(top[0]), 'QU1001')).toBe(1);
    expect(rankByP(ev, 'QU9999', 'QU1001')).toBeNull();
  });
  it('finds a khipu by a typed code', () => {
    expect(findKey(ev, 'qu 0504')).toBe(keyOf(chosen));
    expect(findKey(ev, '')).toBeNull();
    expect(findKey(ev, 'QU9999')).toBeNull();
  });
});

describe('chance: the published null of QU1001', () => {
  it('the drop order holds every shuffle of every bin', () => {
    const o = dropOrder(nl.bins);
    expect(o).toHaveLength(nl.n);
    expect(droppedBins(o, o.length)).toEqual(nl.bins);
    expect(droppedBins(o, 0).every((x) => x === 0)).toBe(true);
  });
  it('all the shuffles are shown at the end of the drop, none before it starts', () => {
    expect(shownAt(DROP_MS, nl.n)).toBe(nl.n);
    expect(shownAt(0, nl.n)).toBe(0);
    expect(shownAt(DROP_MS / 2, nl.n)).toBeLessThan(nl.n);
  });
  it('one bead stands for up to 20 shuffles', () => {
    expect(beads(Math.max(...nl.bins), PER_BEAD.chance)).toBe(Math.ceil(Math.max(...nl.bins) / 20));
    expect(oneIn(nl.p)).toBe(Math.round(1 / nl.p));
  });
});

describe('the band, the parts, the decimal mark', () => {
  it('the band is the 5 %-95 % of the chosen khipu own shuffles', () => {
    const b = band(chosen.S2.null!.bins)!;
    const bins = chosen.S2.null!.bins;
    const tot = bins.reduce((a, x) => a + x, 0);
    const below = bins.slice(0, Math.round(b[0] * 20)).reduce((a, x) => a + x, 0);
    const upto = bins.slice(0, Math.round(b[1] * 20)).reduce((a, x) => a + x, 0);
    expect(below).toBeLessThan(0.05 * tot);
    expect(upto).toBeGreaterThanOrEqual(0.95 * tot);
    expect(band(new Array(20).fill(0))).toBeNull();
  });
  it('a null part stays null and does not count', () => {
    const p = partsOf(chosen.S2.score);
    expect(p).toHaveLength(4);
    expect(applying(chosen.S2.score)).toBe(p.filter((x) => x !== null).length);
    expect(partsOf(null)).toEqual([null, null, null, null]);
  });
  it('ES writes a decimal comma, EN a point', () => {
    expect(dec(0.3257, 'es')).toBe('0,33');
    expect(dec(0.3257, 'en')).toBe('0.33');
    expect(dec(1, 'es', 1)).toBe('1,0');
  });
  it('the travel and the active scene follow the scroll', () => {
    expect(travelScroll(1000, 800)).toBe(0);
    expect(travelScroll(0, 800)).toBe(1);
    expect(scene4Active(100, 800)).toBe(true);
    expect(scene4Active(700, 800)).toBe(false);
  });
});

describe('strings', () => {
  it('ES and EN have the same keys and the same placeholders', () => {
    expect(Object.keys(S4.ES).sort()).toEqual(Object.keys(S4.EN).sort());
    for (const key of Object.keys(S4.EN) as (keyof typeof S4.EN)[]) {
      const ph = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
      expect(ph(S4.ES[key])).toEqual(ph(S4.EN[key]));
    }
  });
  it('no figure is written by hand (only S2, the model code, the scene number, the 0-1 axis and the 0 of "does not count as 0")', () => {
    for (const s of [...Object.values(S4.EN), ...Object.values(S4.ES)]) {
      const rest = s.replace(/S2|S1|QU1001|[Ee]scena 4|Scene 4|de 0 a 1|from 0 to 1|como 0|as 0/g, '');
      expect(rest).not.toMatch(/\d/);
    }
  });
});

describe('the benchmark table (level 4)', () => {
  const rows = benchRows(entries, 'QU1001');
  it('lists every corpus khipu but the model, highest S2 score first, the not evaluable ones last', () => {
    expect(rows).toHaveLength(entries.length - 1);
    expect(rows.some((e) => keyOf(e) === 'QU1001')).toBe(false);
    const sc = rows.map((e) => (typeof e.S2.observed === 'number' ? e.S2.observed : -1));
    for (let i = 1; i < sc.length; i++) expect(sc[i]).toBeLessThanOrEqual(sc[i - 1]);
  });
  it('counts each status as the index does (0 / 455 / 150 today, read from the data)', () => {
    const c = benchCounts(rows);
    expect(c.all).toBe(rows.length);
    expect(c.compatible + c.not_compatible + c.not_evaluable).toBe(rows.length);
    expect(c.not_compatible).toBe(corpus(ev, 'QU1001').filter((e) => e.S2.status === 'not_compatible').length);
  });
  it('filters by status and finds codes as typed', () => {
    expect(benchFilter(rows, 'not_evaluable', '').every((e) => e.S2.status === 'not_evaluable')).toBe(true);
    expect(benchFilter(rows, 'all', 'qu 0504').map(keyOf)).toContain('QU0504-KH0519');
    expect(benchFilter(rows, 'all', '0504-kh').map(keyOf)).toContain('QU0504-KH0519');
    expect(benchFilter(rows, 'all', 'zzz')).toHaveLength(0);
  });
  it('pages ten at a time and clamps the page', () => {
    const p = benchPage(rows, 99);
    expect(p.page).toBe(p.pages - 1);
    expect(benchPage(rows, 0).rows).toHaveLength(BENCH_PAGE);
    expect(benchPage([], 0)).toMatchObject({ from: 0, to: 0, pages: 1 });
  });
  it('signs the difference to the model from the rounded figure, with the decimal mark of the language', () => {
    expect(vsModel(0.83, 0.75, 'es')).toBe('+0,08');
    expect(vsModel(0.5, 0.75, 'en')).toBe('−0.25');
    expect(vsModel(0.751, 0.75, 'es')).toBe('0,00');
    expect(vsModel(null, 0.75, 'es')).toBeNull();
  });
});
