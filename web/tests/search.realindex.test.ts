// search.realindex.test.ts: the three example chips (search.ex1..3) answer in ES and EN against the real public/data/search-index.json,
// the control is the only entry of the control flag, and the BH threshold shown by the page equals corpus.json q.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DICT } from '../src/i18n';
import { Q_BH, parseIndex, search } from '../src/search';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf8'));
const index = parseIndex(read('search-index.json'));

describe('real index', () => {
  it('parses with bilingual fuente on every result', () => {
    expect(index?.results.length).toBeGreaterThan(0);
    for (const e of index?.results ?? []) expect(e.fuente.en && e.fuente.es, e.id).toBeTruthy();
  });

  it.each([
    ['en', 'search.ex1'],
    ['en', 'search.ex2'],
    ['en', 'search.ex3'],
    ['es', 'search.ex1'],
    ['es', 'search.ex2'],
    ['es', 'search.ex3'],
  ] as const)('%s example %s returns at least one result', (lang, key) => {
    const q = DICT[lang][key];
    const r = search(index, q);
    expect(r.kind, q).toBe('ok');
    if (r.kind === 'ok') expect(r.results.length, q).toBeGreaterThanOrEqual(1);
  });

  it('the control family returns only the control khipu', () => {
    for (const q of ['control', 'khipu de control']) {
      const r = search(index, q);
      expect(r.kind).toBe('ok');
      if (r.kind === 'ok') expect(r.results.map((e) => e.id)).toEqual(['QU1001']);
    }
  });

  it('uses the same BH threshold as corpus.json', () => {
    expect((read('corpus.json') as { q: number }).q).toBe(Q_BH);
  });
});
