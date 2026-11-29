// legibility.strings.test.ts: the shortened strings keep ES/EN parity, and the closing keeps every figure and referent of the method role.
// The closing lines (c.o1-c.o4) are read from the merged dictionary, so a shortening that drops a figure fails here.
import { describe, expect, it } from 'vitest';
import { EN, ES } from '../src/strings/legibility';
import { DICT } from '../src/i18n';

const holes = (s: string): string[] => (s.match(/\{[a-z0-9]+\}/g) ?? []).sort();

describe('legibility strings', () => {
  it('has the same keys in ES and EN', () => {
    expect(Object.keys(ES).sort()).toEqual(Object.keys(EN).sort());
  });
  it('keeps the same placeholders in both languages', () => {
    for (const k of Object.keys(EN) as (keyof typeof EN)[]) expect(holes(ES[k])).toEqual(holes(EN[k]));
  });
  it('does not shorten the closing lines, which carry figures and referents', () => {
    for (const k of ['c.o1', 'c.o2', 'c.o3', 'c.o4']) expect(Object.keys(EN)).not.toContain(k);
  });
  it('keeps in the closing the negative-control holes, S1/S2, the 5 % power case, the OKR and QU1001 as positive control', () => {
    for (const lang of ['es', 'en'] as const) {
      const d = DICT[lang] as Record<string, string>;
      expect(holes(d['c.o1'])).toEqual(['{lim}', '{s1}', '{s2}']);
      expect(d['c.o1']).toMatch(/S1/);
      expect(d['c.o1']).toMatch(/S2/);
      expect(d['c.o2']).toMatch(/5 %/);
      expect(d['c.o3']).toMatch(/OKR/);
      expect(d['c.o4']).toMatch(/QU1001/);
    }
  });
});
