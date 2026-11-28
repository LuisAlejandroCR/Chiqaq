// search.scope.test.ts: the closed scope of the search: khipus and Chiqaq findings answer, anything else is out of scope (ES and EN).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadIndex, parseIndex, search } from '../src/search';

const fixture = (): unknown => JSON.parse(readFileSync(new URL('./search-index.fixture.json', import.meta.url), 'utf8'));
const index = parseIndex(fixture());
const ids = (q: string): string[] => {
  const r = search(index, q);
  return r.kind === 'ok' ? r.results.map((e) => e.id) : [];
};

describe('scope', () => {
  it('parses the example index', () => {
    expect(index?.entries.length).toBeGreaterThan(0);
  });

  it.each([
    ['QU1001', ['QU1001']],
    ['qu 1001', ['QU1001']],
    ['KH0519', ['QU0504']],
    ['no evaluable', ['QU0777', 'QU0888']],
    ['not evaluable', ['QU0777', 'QU0888']],
    ['Huánuco', ['QU1001', 'QU0777']],
    ['huanuco', ['QU1001', 'QU0777']],
    ['khipus no compatibles', ['QU0504']],
  ])('answers an in-scope query: %s', (q, expected) => {
    const r = search(index, q);
    expect(r.kind).toBe('ok');
    expect(ids(q).sort()).toEqual([...expected].sort());
  });

  it.each(['receta de ceviche', 'recipe for ceviche', 'cómo está el clima hoy', 'what is the weather today', 'capital de Francia'])(
    'answers out of scope with no result: %s',
    (q) => {
      expect(search(index, q)).toEqual({ kind: 'out_of_scope' });
    },
  );

  it('keeps a khipu code in scope even when the index has no such khipu', () => {
    expect(search(index, 'QU9999')).toEqual({ kind: 'ok', results: [] });
  });

  it('treats a blank query as empty', () => {
    expect(search(index, '   ')).toEqual({ kind: 'empty' });
    expect(search(index, '¿?')).toEqual({ kind: 'empty' });
  });

  it('filters by reason and segmentation', () => {
    expect(ids('sin color')).toEqual(['QU0777']);
    expect(ids('missing color')).toEqual(['QU0777']);
    expect(ids('S1')).toEqual(['QU0888']);
  });

  it('still answers about a topic when no index loaded', () => {
    expect(search(null, 'khipu')).toEqual({ kind: 'ok', results: [] });
    expect(search(null, 'receta')).toEqual({ kind: 'out_of_scope' });
  });
});

describe('loadIndex', () => {
  const ok = (body: unknown): typeof fetch => (async () => ({ ok: true, json: async () => body }) as Response) as unknown as typeof fetch;

  it('loads a valid index from the same origin', async () => {
    const got = await loadIndex('data/search-index.json', ok(fixture()));
    expect(got?.entries).toHaveLength(4);
  });
  it('returns null for a missing, malformed or failing index', async () => {
    const notFound = (async () => ({ ok: false }) as Response) as unknown as typeof fetch;
    const boom = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await loadIndex('x', notFound)).toBeNull();
    expect(await loadIndex('x', ok({ nothing: true }))).toBeNull();
    expect(await loadIndex('x', boom)).toBeNull();
  });
});
