// story5.model.test.ts: unit tests of the pure logic of story scene 5 ("Go on"): the data path and its records read from the published
// corpus.json, the four equal weights, the A-Z glossary, where "Explore" leads, the active threshold, the word rule, and the
// strings' ES/EN parity with every figure arriving as a placeholder and a word budget under the cap of each mode; since round 2 also the
// glossary topics and search, and the bibliography (its new sources, and nothing from the do-not-cite list).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GL_TOPICS, GL_TOPIC_KEYS, MODES, WEIGHTS, exploreHref, glMatch, glossaryAZ, letterWords, pipeline, scene5Active, sourceHash, topicOf, weightPct } from '../src/story5Model';
import { BIBLIO, citeOf } from '../src/bibliography';
import * as S5 from '../src/strings/story5';
import { GLOSSARY } from '../src/glossary';
import type { Corpus } from '../src/types';

const corpus = JSON.parse(readFileSync(new URL('../public/data/corpus.json', import.meta.url), 'utf8')) as Corpus;
const decEs = (n: number, d: number): string => n.toFixed(d).replace('.', ',');

describe('the data path', () => {
  const steps = pipeline(corpus, '3149a4d0123456789', decEs);
  it('has five steps in order, each with a record', () => {
    expect(steps.map((s) => s.key)).toEqual(['download', 'rule', 'null', 'bh', 'global']);
    for (const s of steps) expect(Object.values(s.record).every((v) => v.length > 0)).toBe(true);
  });
  it('reads the source, seed, shuffles, q and global p from corpus.json and shortens the seal', () => {
    expect(steps[0].record.src).toBe(corpus.source);
    expect(sourceHash(corpus.source)).toBe(corpus.source.split('@')[1]);
    expect(steps[1].record.h).toBe('3149a4d');
    expect(steps[2].record).toEqual({ n: String(corpus.shuffles), seed: String(corpus.seed) });
    expect(steps[3].record.q).toBe(decEs(corpus.q, 2));
    expect(steps[4].record.p).toBe(decEs(corpus.segmentations.S1.p_global, 1));
  });
  it('writes the shuffle count with the integer formatter it is given', () => {
    const intEn = (n: number): string => new Intl.NumberFormat('en-US').format(n);
    expect(pipeline(corpus, 'x', decEs, intEn)[2].record.n).toBe(intEn(corpus.shuffles));
  });
  it('leaves the seal empty when the build has no stamp', () => {
    expect(pipeline(corpus, '', decEs)[1].record.h).toBe('');
  });
});

describe('weights, glossary, links and the active scene', () => {
  it('four parts of 25 % each, adding up to 100', () => {
    expect(WEIGHTS).toHaveLength(4);
    expect(weightPct()).toBe(25);
    expect(weightPct() * WEIGHTS.length).toBe(100);
  });
  it('the glossary is A-Z in each language, at least 20 terms, none lost', () => {
    for (const lang of ['es', 'en'] as const) {
      const az = glossaryAZ(GLOSSARY, lang);
      expect(az.length).toBe(GLOSSARY.length);
      expect(az.length).toBeGreaterThanOrEqual(20);
      for (let i = 1; i < az.length; i++) expect(az[i - 1].name[lang].localeCompare(az[i].name[lang], lang, { sensitivity: 'base' })).toBeLessThanOrEqual(0);
    }
  });
  it('"Explore" goes to scene 4 once it exists, else to the search', () => {
    expect(exploreHref(true)).toBe('#scene-4');
    expect(exploreHref(false)).toBe('#search');
  });
  it('the scene is active once its top passes 40 % of the viewport', () => {
    expect(scene5Active(0, 800)).toBe(true);
    expect(scene5Active(320, 800)).toBe(true);
    expect(scene5Active(321, 800)).toBe(false);
  });
  it('modes start with "meaning"', () => expect(MODES[0]).toBe('meaning'));
});

describe('word rule', () => {
  it('counts only lettered tokens and treats zero-width marks as breaks', () => {
    expect(letterWords('p 0,003 · 1,0 QU0504-KH0519 no')).toBe(3);
    expect(letterWords('uno​dos')).toBe(2);
  });
});

describe('strings of scene 5', () => {
  const keys = Object.keys(S5.EN);
  it('ES and EN have the same keys and the same placeholders', () => {
    expect(Object.keys(S5.ES).sort()).toEqual([...keys].sort());
    const ph = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const key of keys) expect(ph(S5.ES[key as keyof typeof S5.EN])).toEqual(ph(S5.EN[key as keyof typeof S5.EN]));
  });
  it('no figure of the data is written by hand', () => {
    for (const dict of [S5.EN, S5.ES]) {
      for (const v of Object.values(dict)) {
        for (const fig of ['605', '6,1', '6.1', '10,2', '10.2', '0,317', '0.317', '0,494', '0.494', '1549', '3149a4d', '3b88bc3', 'KH0519', '0,30', '0.30']) {
          expect(v.includes(fig)).toBe(false);
        }
      }
    }
  });
  it('the guide says the approved line', () => {
    expect(S5.ES['story5.guide.q']).toBe('Probamos una idea con honestidad, y no se sostuvo con esta regla. Eso también es un resultado.');
  });
  it('the device line does not claim the device works', () => {
    expect(S5.ES['story5.open']).toBe('Código, preregistro y scripts abiertos. En camino: el aparato Chiqaq, que narra este recorrido con voz.');
    expect(S5.EN['story5.open']).toMatch(/Coming/);
  });
  it('the 3D cost is said with no figure', () => {
    expect(S5.ES['story5.todo.data.note']).toMatch(/lento y costoso/);
    expect(S5.ES['story5.todo.data.note']).not.toMatch(/\d+\s*(año|mes|USD|\$|soles)/i);
  });
});

describe('glossary by topics (round 2)', () => {
  it('the four topics hold the 27 keys of glossary.ts, each once, in the order of the tour', () => {
    expect([...GL_TOPICS]).toEqual(['khipu', 'rule', 'chance', 'sources']);
    const all = GL_TOPICS.flatMap((tp) => GL_TOPIC_KEYS[tp]);
    expect(all.length).toBe(27);
    expect([...all].sort()).toEqual(GLOSSARY.map((g) => g.key).sort());
    expect(GL_TOPICS.map((tp) => GL_TOPIC_KEYS[tp].length)).toEqual([7, 8, 9, 3]);
    expect(topicOf('bh')).toBe('chance');
    expect(topicOf('nope')).toBeUndefined();
  });
  it('the search folds accents and case and looks in the name and the definition', () => {
    const perm = GLOSSARY.find((g) => g.key === 'permutacion')!;
    expect(glMatch(perm, 'PERMUTACION', 'es')).toBe(true);
    expect(glMatch(perm, ' barajar ', 'es')).toBe(false);
    expect(glMatch(perm, 'shuffle', 'en')).toBe(true);
    expect(glMatch(perm, '', 'es')).toBe(true);
    expect(GLOSSARY.filter((g) => glMatch(g, 'zzqqxx', 'es'))).toHaveLength(0);
  });
});

describe('bibliography (round 2)', () => {
  it('has at least 18 entries, each with an https link, ids unique, and nothing from the do-not-cite list', () => {
    expect(BIBLIO.length).toBeGreaterThanOrEqual(18);
    expect(new Set(BIBLIO.map((b) => b.key)).size).toBe(BIBLIO.length);
    for (const b of BIBLIO) {
      expect(b.href, b.key).toMatch(/^https:\/\//);
      for (const l of ['es', 'en'] as const) expect(citeOf(b, l)).not.toMatch(/Tawa Pukllay|Huaycán|Ortiz de Zúñiga|Santa Valley|00141801-4260638|destru|waranqa/i);
    }
  });
  it('carries the new sources: Rojas 2026 at 01:27, Textos andinos t. II doc. 36 as a parallel case, Medrano 2021a and 2021b, Pärssinen 2003', () => {
    const by = (k: string) => BIBLIO.find((b) => b.key === k)!;
    expect(by('rojas-2026').note.es).toContain('01:27');
    expect(by('textos-ii').note.es).toMatch(/36.*Canta.*no es fuente del modelo/);
    expect(by('textos-ii').note.en).toMatch(/not a source of the model/);
    expect(by('medrano-2021a').href).toBe('https://doi.org/10.1215/00141801-8801912');
    expect(by('medrano-2021b').cite).toContain('Quipus: Mil años');
    expect(by('parssinen-2003').href).toBe('https://doi.org/10.4000/books.ifea.861');
    expect(by('textos-i').cite).not.toContain('pp.');
  });
});
