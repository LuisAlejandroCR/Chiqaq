// legibility.strings.test.ts: the shortened strings keep ES/EN parity and every placeholder and figure of the long versions.
import { describe, expect, it } from 'vitest';
import { EN, ES } from '../src/strings/legibility';

const holes = (s: string): string[] => (s.match(/\{[a-z0-9]+\}/g) ?? []).sort();

describe('legibility strings', () => {
  it('has the same keys in ES and EN', () => {
    expect(Object.keys(ES).sort()).toEqual(Object.keys(EN).sort());
  });
  it('keeps the same placeholders in both languages', () => {
    for (const k of Object.keys(EN) as (keyof typeof EN)[]) expect(holes(ES[k])).toEqual(holes(EN[k]));
  });
  it('keeps the closing figures: the negative-control rates, the limit, the collection count and p of the control', () => {
    expect(holes(ES['c.o1'])).toEqual(['{lim}', '{s1}', '{s2}']);
    expect(holes(ES['c.o3'])).toEqual(['{n}']);
    expect(ES['c.o4']).toContain('0,30');
    expect(EN['c.o4']).toContain('0.30');
  });
});
