// method.test.ts: the figures quoted by the method, digitize and closing sections match their sources (PREREGISTRO.md and the JSON files
// of docs/amendment-3), the served copies have not drifted, and the notebook links follow the single switch of colab.ts.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BOUNDS, CONTROL, OKR_MISSING, TRACE, absentRatio, closestParts, colabHtml, isCollection, priorityLevels } from '../src/methodCore';
import type { Priority } from '../src/methodCore';
import { ES, EN } from '../src/strings/method';
import { COLAB_URL, IPYNB_URL } from '../src/colab';

const REPO = resolve(__dirname, '..', '..');
const read = (p: string): string => readFileSync(resolve(REPO, p), 'utf-8').replace(/\r\n/g, '\n');
const json = <T>(p: string): T => JSON.parse(read(p)) as T;
const PREREG = read('PREREGISTRO.md');
const FLAT = PREREG.replace(/\s+/g, ' ');

describe('figures quoted from PREREGISTRO.md', () => {
  it('negative control, Amendment 1 and Erratum 1', () => {
    const a = CONTROL.amend1;
    expect(FLAT).toContain(`${a.s1} % (S1) and ${a.s2} % (S2) came out`);
    const e = CONTROL.erratum;
    expect(FLAT).toContain(`${e.s1.rate} % (61/1,000, 95 % interval ${e.s1.lo}-${e.s1.hi} %)`);
    expect(FLAT).toContain(`${e.s2.rate} % (102/1,000, 95 % interval 8.4-12.2 %`);
    expect(`${e.s2.lo}-${e.s2.hi}`).toBe('8.4-12.2');
    expect(FLAT).toContain(`at most **${CONTROL.limit} %**`);
  });
  it('bounds of 0/605 (Amendment 3 A) agree with the JSON of the script', () => {
    expect(FLAT).toContain(`${BOUNDS.jeffreys.toFixed(3)} % (Jeffreys)`);
    expect(FLAT).toContain(`${BOUNDS.clopper.toFixed(3)} % (Clopper-Pearson)`);
    const j = json<{ tasa: { jeffreys_unilateral95_pct: number; clopper_pearson_unilateral95_pct: number } }>('docs/amendment-3/cotas_y_curva_k_out.json');
    expect(j.tasa.jeffreys_unilateral95_pct.toFixed(3)).toBe(BOUNDS.jeffreys.toFixed(3));
    expect(j.tasa.clopper_pearson_unilateral95_pct.toFixed(3)).toBe(BOUNDS.clopper.toFixed(3));
  });
  it('collections of the OKR without record in the corpus (Amendment 3 B)', () => {
    expect(FLAT).toContain(`${OKR_MISSING} OKR collections have no record in the corpus`);
  });
  it('the score has four components and equal weights (section 6)', () => {
    expect(FLAT).toContain('four components');
    expect(FLAT).toContain('equal weights, no hidden weights');
  });
  it('the files of the trace exist', () => {
    for (const s of TRACE) expect(existsSync(resolve(REPO, s.file)), s.file).toBe(true);
  });
});

describe('priority table (Amendment 3 D)', () => {
  const prio = json<Priority>('docs/amendment-3/prioridad_digitalizacion_out.json');
  it('levels are the real collections grouped by equal eig_bits, highest first, computed from the JSON', () => {
    const levels = priorityLevels(prio);
    const real = prio.estratos.filter(isCollection);
    expect(levels.reduce((n, l) => n + l.names.length, 0)).toBe(real.length);
    expect(levels.map((l) => l.eig_bits)).toEqual([...new Set(real.map((e) => e.eig_bits))].sort((a, b) => b - a));
    for (const l of levels) expect(real.filter((e) => e.eig_bits === l.eig_bits).map((e) => e.estrato).sort()).toEqual([...l.names].sort());
  });
  it('the top level is the 20 collections absent from the corpus; the census placeholder is left out', () => {
    const [top, second] = priorityLevels(prio);
    expect(top.n_corpus).toBe(0);
    expect(top.names.length).toBe(OKR_MISSING);
    expect(top.names.some((n) => n.startsWith('Colección del censo'))).toBe(false);
    expect(Math.round(top.ratio)).toBe(55);
    expect(second.n_corpus).toBeGreaterThan(0);
    expect(second.eig_bits).toBeLessThan(top.eig_bits);
  });
  it('names of a level are alphabetical', () => {
    for (const l of priorityLevels(prio)) expect(l.names).toEqual([...l.names].sort((a, b) => a.localeCompare(b, 'en')));
  });
  it('an absent collection is worth about 55 times the global stratum', () => {
    expect(absentRatio(prio)).toBe(55);
    expect(FLAT).toContain('about 55 times');
  });
  it('ties are grouped, not ordered', () => {
    const p: Priority = {
      estratos: [
        { estrato: 'b', n_corpus: 1, eig_bits: 2, eig_relativo_al_global: 3 },
        { estrato: 'Colección del censo sin ningún KH', n_corpus: 0, eig_bits: 5, eig_relativo_al_global: 9 },
        { estrato: 'a', n_corpus: 1, eig_bits: 2, eig_relativo_al_global: 3 },
        { estrato: 'c', n_corpus: 4, eig_bits: 1, eig_relativo_al_global: 1 },
      ],
    };
    expect(priorityLevels(p).map((l) => l.names)).toEqual([['a', 'b'], ['c']]);
  });
});

describe('closing', () => {
  it('writes the closest record from corpus.json lowest_p', () => {
    const c = json<{ lowest_p: Parameters<typeof closestParts>[0] }>('web/public/data/corpus.json');
    const parts = closestParts(c.lowest_p);
    expect(parts.id).toBe('QU0504-KH0519');
    expect(parts.p).toBe('0.003');
    expect(parts.pbh).toBe('1.0');
  });
});

describe('notebook links (U15)', () => {
  it('with the switch off there is no href and the note says when it will be available', () => {
    const h = colabHtml(false, COLAB_URL, IPYNB_URL);
    expect(h).not.toContain('href');
    expect(h).not.toContain('<a');
    expect(h).toContain('available once the repository is public');
    expect(h).toContain('Run the validation in Colab');
  });
  it('with the switch on the Colab entry is a link with rel="noopener" and the second goes to the .ipynb', () => {
    const h = colabHtml(true, COLAB_URL, IPYNB_URL);
    expect(h).toContain(`<a class="src colab" href="${COLAB_URL}" rel="noopener"`);
    expect(h).toContain(`href="${IPYNB_URL}"`);
    expect(h).not.toContain('available once');
  });
  it('escapes what it puts in an attribute', () => {
    expect(colabHtml(true, 'https://x/"><b>', IPYNB_URL)).not.toContain('"><b>');
  });
});

describe('served copies do not drift from their sources', () => {
  const html = read('web/public/PREREGISTRO.html');
  const pre = /<pre id="text">([\s\S]*)<\/pre>/.exec(html)?.[1] ?? '';
  const text = pre
    .replace(/<span id="[^"]+" class="anchor"><\/span>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
  it('PREREGISTRO.html carries the whole text of PREREGISTRO.md', () => {
    expect(text).toBe(PREREG);
  });
  it('every anchor the sections link to exists, once', () => {
    const ids = [...pre.matchAll(/<span id="([^"]+)" class="anchor">/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of ['amendment-1-control', 'erratum-1-figures', 'section-7-negative', 'section-6-score', 'section-6', 'amendment-3-a', 'amendment-3-c', 'amendment-3-d', 'amendment-3'])
      expect(ids, a).toContain(a);
  });
  it('LICENSE.txt and the priority JSON are byte-for-byte copies', () => {
    expect(read('web/public/LICENSE.txt')).toBe(read('LICENSE'));
    expect(read('web/public/amendment-3/prioridad_digitalizacion_out.json')).toBe(read('docs/amendment-3/prioridad_digitalizacion_out.json'));
  });
});

describe('strings', () => {
  const holes = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
  it('ES and EN have the same keys, no empty text and the same {holes}', () => {
    for (const k of Object.keys(EN) as (keyof typeof EN)[]) {
      expect(ES[k], k).toBeTruthy();
      expect(holes(ES[k]), k).toEqual(holes(EN[k]));
    }
    expect(Object.keys(ES).sort()).toEqual(Object.keys(EN).sort());
  });
  it('the cost of digitizing is only cited as a personal communication at the event', () => {
    expect(ES['d.lede']).toContain('comunicación personal en el evento, 28-nov-2026');
    expect(EN['d.lede']).toContain('personal communication at the event, 28 Nov 2026');
    expect(/\d+\s*(USD|US\$|\$|soles|EUR|€)/.test(ES['d.lede'] + EN['d.lede'])).toBe(false);
  });
});
