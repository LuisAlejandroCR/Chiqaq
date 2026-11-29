// story3.model.test.ts: unit tests of the pure logic of story scene 3 (the sealed rule and the result): counts and reasons read from
// the published corpus.json, the basket slots inside their boxes, the fill timing, the fall from scene 2, the seal date line, the
// verbatim approved reading and the strings' ES/EN parity with no hand-written figures.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  FALL, FILL_MS, basketBoxes, basketCounts, cordBasket, fallProgress, fallScroll, fallingCord, gridStep, landAt, reasonOf, reasons,
  scene3Active, sealWhen, slot,
} from '../src/story3Model';
import * as S3 from '../src/strings/story3';
import type { CorpusSeg } from '../src/types';

const corpus = JSON.parse(readFileSync(new URL('../public/data/corpus.json', import.meta.url), 'utf8')) as { segmentations: { S1: CorpusSeg } };
const S1 = corpus.segmentations.S1;

describe('counts and reasons from corpus.json (S1)', () => {
  it('the three baskets are compatible, not compatible and not evaluable', () => {
    expect(basketCounts(S1)).toEqual([S1.compatible, S1.not_compatible, S1.not_evaluable]);
  });
  it('the reasons are sorted largest first and add up to the not-evaluable count', () => {
    const rs = reasons(S1);
    expect(rs.map((r) => r.n)).toEqual([...rs.map((r) => r.n)].sort((a, b) => b - a));
    expect(rs.reduce((s, r) => s + r.n, 0)).toBe(S1.not_evaluable);
    expect(new Set(rs.map((r) => r.key))).toEqual(new Set(Object.keys(S1.not_evaluable_reasons)));
  });
  it('every not-evaluable cord gets the reason of its share', () => {
    const rs = reasons(S1);
    const per = rs.map(() => 0);
    for (let i = 0; i < S1.not_evaluable; i++) per[reasonOf(i, rs)]++;
    expect(per).toEqual(rs.map((r) => r.n));
  });
});

describe('basket layout', () => {
  for (const [w, h] of [[300, 190], [900, 190]]) {
    it(`every slot sits inside its box at ${w} px`, () => {
      const boxes = basketBoxes(w, h);
      const counts = basketCounts(S1);
      const g = gridStep(boxes[0].w, boxes[0].h, Math.max(...counts));
      counts.forEach((n, k) => {
        const b = boxes[k];
        for (let i = 0; i < n; i++) {
          const s = slot(i, b, g);
          expect(s.x).toBeGreaterThanOrEqual(b.x);
          expect(s.x).toBeLessThanOrEqual(b.x + b.w);
          expect(s.y).toBeGreaterThanOrEqual(b.y - 0.01);
        }
      });
    });
  }
  it('the boxes do not overlap', () => {
    const [a, b, c] = basketBoxes(375, 190);
    expect(a.x + a.w).toBeLessThan(b.x);
    expect(b.x + b.w).toBeLessThan(c.x);
  });
});

describe('fill timing', () => {
  it('every cord has landed by FILL_MS and none before its start', () => {
    for (const n of [1, 150, 455]) {
      for (const i of [0, Math.floor(n / 2), n - 1]) {
        expect(fallProgress(FILL_MS, i, n)).toBe(1);
        expect(fallProgress(landAt(i, n) - FALL - 1, i, n)).toBe(0);
      }
    }
  });
});

describe('the fall from scene 2', () => {
  it('is 0 while the stage is below the viewport and 1 once it reaches 35% of it', () => {
    expect(fallScroll(900, 900)).toBe(0);
    expect(fallScroll(315, 900)).toBe(1);
    expect(fallScroll(600, 900)).toBeGreaterThan(0);
    // a 300 px stage: nothing falls until it is half on screen
    expect(fallScroll(760, 900, 300)).toBe(0);
    expect(fallScroll(600, 900, 300)).toBeGreaterThan(0);
    expect(fallScroll(315, 900, 300)).toBeLessThan(1);
    // it lands with the stage in the middle of the viewport: a stretch of scroll as long as half the viewport, all of it on screen
    expect(fallScroll(300, 900, 300)).toBe(1);
    expect(fallScroll(710, 812, 260)).toBe(0);
    expect(fallScroll(276, 812, 260)).toBe(1);
    expect(fallScroll(500, 812, 260)).toBeGreaterThan(0.4);
    expect(fallScroll(500, 812, 260)).toBeLessThan(0.6);
  });
  it('the cords shorten, reach their basket and share the same sweep (so none cross)', () => {
    const start = fallingCord(0, 10, { x: 200, y: 150 }, 100, 4);
    const end = fallingCord(1, 10, { x: 200, y: 150 }, 100, 4);
    expect(start).toMatchObject({ x: 10, y: 4, len: 100 });
    expect(end.x).toBeCloseTo(200);
    expect(end.len).toBeLessThan(start.len);
    const a = fallingCord(0.5, 10, { x: 200, y: 150 }, 100, 4);
    const b = fallingCord(0.5, 30, { x: 200, y: 150 }, 100, 4);
    expect(a.sw(0.7)).toBe(b.sw(0.7));
  });
  it('shares the cords out in the proportion of the counts', () => {
    const counts = basketCounts(S1);
    const per = [0, 0, 0];
    for (let c = 0; c < 26; c++) per[cordBasket(c, 26, counts)]++;
    expect(per.reduce((s, x) => s + x, 0)).toBe(26);
    if (counts[0] === 0) expect(per[0]).toBe(0);
  });
});

describe('seal and rail', () => {
  it('writes the date line of the stamp', () => {
    expect(sealWhen('2026-11-27T23:44:10-05:00')).toBe('27-nov-2026 · 23:44 Lima');
    expect(sealWhen('2026-11-27T23:44:10-05:00', 'en')).toBe('27 Nov 2026 · 23:44 Lima');
    expect(sealWhen('2026-11-28T04:44:10Z')).toBe('28-nov-2026 · 04:44 UTC');
    expect(sealWhen('2026-11-28T06:44:10+02:00')).toBe('28-nov-2026 · 06:44 UTC+02:00');
  });
  it('scene 3 is active once its top passes 40% of the viewport', () => {
    expect(scene3Active(300, 900)).toBe(true);
    expect(scene3Active(500, 900)).toBe(false);
  });
});

describe('strings', () => {
  it('ES and EN have the same keys and the same placeholders', () => {
    expect(Object.keys(S3.ES).sort()).toEqual(Object.keys(S3.EN).sort());
    const ph = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(S3.EN) as (keyof typeof S3.EN)[]) expect(ph(S3.ES[key])).toEqual(ph(S3.EN[key]));
  });
  it('no figure is written by hand', () => {
    for (const s of [...Object.values(S3.EN), ...Object.values(S3.ES)]) expect(s.replace(/\b(S1|Scene 3|Escena 3|level 2|nivel 2)\b/g, '')).not.toMatch(/\d/); // names, not figures
  });
  it('the approved reading is the first clause of the cover answer, verbatim', () => {
    const src = readFileSync(new URL('../src/i18n.ts', import.meta.url), 'utf8');
    const es = /'cover\.answer': '([^']+)'/g;
    const all = [...src.matchAll(es)].map((m) => m[1]);
    const readingOf = (a: string): string => `${a.split(';')[0].trim().replace(/\.$/, '')}.`;
    expect(all.map(readingOf)).toEqual([
      'With this rule, as preregistered, there is no evidence of the signature in the corpus.',
      'Con esta regla, tal como se preregistró, no hay evidencia de la firma en el corpus.',
    ]);
  });
});
