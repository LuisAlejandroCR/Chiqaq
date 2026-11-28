// search.scope.test.ts: the closed scope of the search: khipus and Chiqaq findings answer, anything else is out of scope (ES and EN).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadIndex, parseIndex, resolveUrl, search } from '../src/search';

const fixture = (): unknown => JSON.parse(readFileSync(new URL('./search-index.fixture.json', import.meta.url), 'utf8'));
const index = parseIndex(fixture());
const ids = (q: string): string[] => {
  const r = search(index, q);
  return r.kind === 'ok' ? r.results.map((e) => e.id) : [];
};

describe('scope', () => {
  it('parses the example index', () => {
    expect(index?.results.length).toBe(6);
    expect(Object.keys(index?.sources ?? {})).toEqual(['SRC-OKR']);
  });

  it.each([
    ['QU1001', ['QU1001']],
    ['qu 1001', ['QU1001']],
    ['KH0519', ['QU0504-KH0519']],
    ['khipus no evaluables', ['QU0777-KH0777', 'QU0888']],
    ['no evaluable', ['QU0777-KH0777', 'QU0888', 'FINDING-S1', 'FINDING-S2']],
    ['not evaluable', ['QU0777-KH0777', 'QU0888', 'FINDING-S1', 'FINDING-S2']],
    // "huanuco" is a topic word (the signature), so it limits nothing: the whole index answers
    ['Huánuco', ['QU1001', 'QU0504-KH0519', 'QU0777-KH0777', 'QU0888', 'FINDING-S1', 'FINDING-S2']],
    ['huanuco', ['QU1001', 'QU0504-KH0519', 'QU0777-KH0777', 'QU0888', 'FINDING-S1', 'FINDING-S2']],
    ['khipus no compatibles', ['QU0504-KH0519']],
    ['hallazgo', ['FINDING-S1', 'FINDING-S2']],
    ['finding S2', ['FINDING-S2']],
    ['p global', ['QU1001', 'QU0504-KH0519', 'QU0777-KH0777', 'QU0888', 'FINDING-S1', 'FINDING-S2']],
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
    expect(ids('sin color').sort()).toEqual(['FINDING-S1', 'FINDING-S2', 'QU0777-KH0777']);
    expect(ids('missing color').sort()).toEqual(ids('sin color').sort());
    expect(ids('khipu S1').sort()).toEqual(['QU0777-KH0777', 'QU0888', 'QU1001']);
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
    expect(got?.results).toHaveLength(6);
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

describe('resolveUrl', () => {
  it('keeps https links, resolves data/ paths and repository files, refuses the rest', () => {
    expect(resolveUrl('https://example.org/a', '/', '')).toBe('https://example.org/a');
    expect(resolveUrl('data/corpus.json', '/app/', '')).toBe('/app/data/corpus.json');
    expect(resolveUrl('PREREGISTRO.md#errata', '/', 'https://github.com/o/r')).toBe('https://github.com/o/r/blob/main/PREREGISTRO.md#errata');
    expect(resolveUrl('PREREGISTRO.md#errata', '/', '')).toBeNull();
    expect(resolveUrl('javascript:alert(1)', '/', '')).toBeNull();
  });
});

describe('the real index', () => {
  const real = parseIndex(JSON.parse(readFileSync(new URL('../public/data/search-index.json', import.meta.url), 'utf8')));

  it('parses and every khipu and finding can be found by its code or id', () => {
    expect(real?.results.length).toBeGreaterThan(0);
    for (const e of real?.results ?? []) {
      const q = e.type === 'khipu' ? e.qu : e.id;
      const r = search(real, q);
      expect(r.kind === 'ok' && r.results.some((x) => x.id === e.id), q).toBe(true);
    }
  });
  it('every external contrast item points at a known source', () => {
    for (const e of real?.results ?? []) for (const c of e.contrast) if (c.source_id) expect(real?.sources[c.source_id], c.source_id).toBeDefined();
  });
});
