// search.synonyms.test.ts: equivalent ES/EN queries (quipu/khipu/kipu, cuerda/cord, nudo/knot, colgante/pendant...) return the same set.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseIndex, search } from '../src/search';

const index = parseIndex(JSON.parse(readFileSync(new URL('./search-index.fixture.json', import.meta.url), 'utf8')));
const ids = (q: string): string[] => {
  const r = search(index, q);
  return r.kind === 'ok' ? r.results.map((e) => e.id) : ['<' + r.kind + '>'];
};

describe('synonyms', () => {
  it.each([
    ['cuerda colgante', 'pendant cord'],
    ['cuerdas colgantes', 'pendant cords'],
    ['kipu', 'khipu'],
    ['quipu', 'khipu'],
    ['quipus', 'kipu'],
    ['nudo', 'knot'],
    ['nudos', 'knots'],
    ['colores', 'color'],
    ['compatible', 'compatibility'],
    ['no evaluable', 'not evaluable'],
    ['no evaluables', 'unevaluable'],
    ['no compatible', 'incompatible'],
    ['valor p', 'p value'],
    ['fe de erratas', 'errata'],
    ['nulo', 'null'],
  ])('%s equals %s', (a, b) => {
    const ra = ids(a);
    expect(ra).not.toContain('<out_of_scope>');
    expect(ra).toEqual(ids(b));
  });

  it('a concept alone lists the matching entries of the index', () => {
    expect(ids('khipu')).toHaveLength(4);
    expect(ids('cuerda colgante')).toHaveLength(6);
  });

  it('the status words narrow the set', () => {
    expect(ids('khipu compatible')).toEqual(['QU1001']);
    expect(ids('khipu no compatible')).toEqual(['QU0504-KH0519']);
    expect(ids('khipu evaluable').sort()).toEqual(['QU0504-KH0519', 'QU1001']);
  });
});
