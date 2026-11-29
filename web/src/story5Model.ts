// story5Model.ts: pure logic of story scene 5 ("Go on", what it means and how it was computed): the five pipeline steps with the
// record each one leaves (read from corpus.json and the seal of PREREGISTRO.md), the four equal weights of the score, the four
// findings, the A-Z glossary list, where each call to action leads and when the scene is the active one. No DOM, so vitest runs it.
import type { Corpus } from './types';

export type Mode5 = 'meaning' | 'math';
export const MODES: Mode5[] = ['meaning', 'math'];

/** The four parts of the score, equal weights (PREREGISTRO.md, section 6, Score). */
export const WEIGHTS = ['sum', 'structure', 'color', 'rounding'] as const;
export type WeightKey = (typeof WEIGHTS)[number];
export const weightPct = (): number => 100 / WEIGHTS.length;

export interface PipeStep {
  key: 'download' | 'rule' | 'null' | 'bh' | 'global';
  /** the record the step leaves, as it is written on the page (identifiers and numbers, decimals already in the language) */
  record: Record<string, string>;
}

/** The five steps of the data path with their records. `dec` writes a number with a fixed number of decimals in the active language;
 *  `int` writes a whole count with the site's grouping (fmtInt). */
export function pipeline(
  c: Corpus,
  sealHash: string,
  dec: (n: number, d: number) => string,
  int: (n: number) => string = String,
): PipeStep[] {
  return [
    { key: 'download', record: { src: c.source } },
    { key: 'rule', record: { h: sealHash ? sealHash.slice(0, 7) : '' } },
    { key: 'null', record: { n: int(c.shuffles), seed: String(c.seed) } },
    { key: 'bh', record: { q: dec(c.q, 2) } },
    { key: 'global', record: { p: dec(c.segmentations.S1.p_global, 1) } },
  ];
}

/** The commit hash of the source (the part after "@" of corpus.json "source"). */
export const sourceHash = (source: string): string => source.split('@').pop() ?? '';

/** Glossary entries sorted A-Z by their name in the language (locale collation, so accents sort with their letter). */
export function glossaryAZ<T extends { name: Record<'es' | 'en', string> }>(terms: T[], lang: 'es' | 'en'): T[] {
  return [...terms].sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang, { sensitivity: 'base' }));
}

/** Where "Explore a khipu" leads: scene 4 (Compare) once it exists on the page, else the search section. */
export const exploreHref = (hasScene4: boolean): string => (hasScene4 ? '#scene-4' : '#search');

/** Scene 5 is the active one once its top passes the upper 40 % of the viewport (the threshold of scenes 2 and 3). */
export const scene5Active = (top5: number, vh: number): boolean => top5 <= vh * 0.4;

/** Lettered tokens of a text: the word rule of the scene checks (figures and signs do not count; zero-width marks are breaks). */
export const letterWords = (s: string): number =>
  s
    .replace(/[​‌‍⁠﻿]/g, ' ')
    .split(/\s+/)
    .filter((x) => /\p{L}/u.test(x)).length;
