// guide.test.ts: the guide's hints read the real not-evaluable reasons of the corpus, and drop the data hint without it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hintTexts, lossCounts } from '../src/reto';
import { DICT, setLang } from '../src/i18n';
import type { Corpus } from '../src/types';

const corpus = JSON.parse(readFileSync(new URL('../public/data/corpus.json', import.meta.url), 'utf8')) as Corpus;

describe('guide: a knot or a color?', () => {
  it('counts records lost to a missing color and to a missing value from corpus.json', () => {
    const r = corpus.segmentations.S1.not_evaluable_reasons;
    const loss = lossCounts(corpus, 'S1');
    expect(loss?.color).toBe(r.color_missing);
    expect(loss?.value).toBe((r.null_value_in_block ?? 0) + (r.null_value_in_candidate_stretch ?? 0));
    expect(loss?.records).toBe(corpus.records);
  });
  it('gives three hints with the corpus and two without it, in both languages', () => {
    for (const l of ['es', 'en'] as const) {
      setLang(l);
      const h = hintTexts(corpus);
      expect(h).toHaveLength(3);
      expect(h[2]).toContain(String(lossCounts(corpus, 'S1')?.color));
      expect(h.every((x) => !/\{\w+\}/.test(x))).toBe(true);
      expect(hintTexts(null)).toHaveLength(2);
    }
  });
  it('keeps the hint counter in the button text in both languages', () => {
    expect(DICT.es['guide.ask']).toBe('Pídele una pista ({i}/{n})');
    expect(DICT.en['guide.ask']).toContain('({i}/{n})');
  });
});
