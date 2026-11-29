// onboarding.test.ts: pure logic of the onboarding role: card stepping, word budgets of the cards in ES and EN (U1), the nine
// construction steps without an invented tenth, the verified Pärssinen reference, and the "More explanation" stored value (U3).
import { describe, expect, it } from 'vitest';
import { CARD_WORD_LIMIT, stepIndex, wordCount } from '../src/onboardingLogic';
import { parseExtra } from '../src/extra';
import { CORPUS_REF, TIMELINE } from '../src/timeline';
import { DICT } from '../src/i18n';
import type { Key } from '../src/i18n';

const LANGS = ['es', 'en'] as const;
const w = (l: 'es' | 'en', ...keys: Key[]): number => wordCount(keys.map((k) => DICT[l][k]).join(' '));
// counter "n de N" (3 words), Previous, Next, the "Source" fold (1) and the timeline summary (up to 5)
const CHROME = 3 + 2 + 1 + 5;

describe('stepIndex', () => {
  it('moves one card and stays inside the range', () => {
    expect(stepIndex(0, 1, 3)).toBe(1);
    expect(stepIndex(2, 1, 3)).toBe(2);
    expect(stepIndex(0, -1, 3)).toBe(0);
    expect(stepIndex(2, -1, 3)).toBe(1);
  });
});

describe('card word budgets (criterion U1: at most 50 visible words)', () => {
  const cardKeys: Key[][] = [
    ['hist.p1'],
    ['hist.c.model'],
    ['read.p1'],
    ['read.single'],
    ['read.long', 'read.eight', 'read.empty'],
    ['read.blocks'],
    ['read.left', 'read.group', 'read.order', 'onboard.cite'],
    ['read.stepsIntro', 'read.steps', 'onboard.cite'],
  ];
  for (const l of LANGS) {
    it(`${l}: every card plus its controls fits in ${CARD_WORD_LIMIT} words`, () => {
      for (const keys of cardKeys) expect(w(l, ...keys) + CHROME).toBeLessThanOrEqual(CARD_WORD_LIMIT);
    });
  }
});

describe('content of "How is it read?"', () => {
  it('lists the nine construction steps as the organization did, with no tenth and no "10"', () => {
    for (const l of LANGS) {
      const list = DICT[l]['read.steps'].replace(/\.$/, '').split(/,\s*|\s+(?:y|and)\s+/);
      expect(list).toHaveLength(9);
      expect(DICT[l]['read.stepsIntro'] + DICT[l]['read.steps']).not.toMatch(/\b10\b/);
    }
  });
  it('cites the organization, with the date and without names', () => {
    expect(DICT.es['onboard.cite']).toContain('respuestas de la organización del evento, 28-nov-2026');
    expect(DICT.en['onboard.cite']).toContain('28-Nov-2026');
  });
  it('has the expert shortcut in both languages', () => {
    expect(DICT.es['onboard.skip']).toBe('Ya conozco los khipus → ir a los datos');
    expect(DICT.en['onboard.skip']).toBe('I know khipus → go to the data');
  });
});

describe('History reference to the Pärssinen and Kiviharju corpus', () => {
  it('points at the Open Library record, names the edition and the OCLC number, and claims no contents', () => {
    expect(CORPUS_REF.href).toBe('https://openlibrary.org/books/OL16221917M');
    expect(CORPUS_REF.cite).toContain('Textos andinos');
    expect(CORPUS_REF.cite).toContain('2004');
    expect(CORPUS_REF.cite).toContain('OCLC 58371346');
    expect(DICT.es['hist.corpus']).toBe('Corpus de transcripciones de khipus incaicos y coloniales.');
  });
  it('keeps every milestone reference of the timeline', () => {
    expect(TIMELINE.flatMap((m) => m.refs).length).toBeGreaterThanOrEqual(10);
  });
});

describe('"More explanation" stored value', () => {
  it('starts off on a first visit and only "1" turns it on', () => {
    expect(parseExtra(null)).toBe(false);
    expect(parseExtra(undefined)).toBe(false);
    expect(parseExtra('0')).toBe(false);
    expect(parseExtra('1')).toBe(true);
  });
});
