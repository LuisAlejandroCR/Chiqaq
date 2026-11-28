// timeline.test.ts: every dated milestone of the History tab is bilingual and cites a DOI record or a publisher page,
// and the 1549 and 1583 milestones carry the sources supplied by the project.
import { describe, expect, it } from 'vitest';
import { DECIMAL_REF, TIMELINE } from '../src/timeline';

describe('timeline: everything is cited', () => {
  it('has milestones, each with ES and EN text and a year', () => {
    expect(TIMELINE.length).toBeGreaterThanOrEqual(5);
    for (const m of TIMELINE) {
      expect(m.year.es.trim()).not.toBe('');
      expect(m.year.en.trim()).not.toBe('');
      expect(m.text.es.trim()).not.toBe('');
      expect(m.text.en.trim()).not.toBe('');
    }
  });
  it('cites every milestone with a full citation, and every link is https (a DOI or a publisher page)', () => {
    for (const m of TIMELINE) expect(m.refs.length).toBeGreaterThan(0);
    for (const r of [...TIMELINE.flatMap((m) => m.refs), DECIMAL_REF]) {
      expect(r.cite).toMatch(/\d{4}/);
      if (r.href) expect(r.href).toMatch(/^https:\/\/(doi\.org\/10\.\d{4,}\/\S+|www\.cambridge\.org\/|hackatonquipu\.com\/)/);
    }
  });
  it('shows the DOI in the citation text when the link is a DOI', () => {
    for (const r of TIMELINE.flatMap((m) => m.refs)) {
      if (r.href?.includes('doi.org') && /(1988|2019|2013)/.test(r.cite)) expect(r.cite).toContain(r.href);
    }
  });
  it('dates 1549 with its edition (no DOI, taken from Ordóñez 2019) and two DOI-backed sources', () => {
    const m = TIMELINE.find((x) => x.year.es === '1549');
    expect(m).toBeDefined();
    expect(m!.refs.some((r) => !r.href && r.cite.includes('Mori') && r.cite.includes('Ordóñez'))).toBe(true);
    expect(m!.refs.filter((r) => r.href?.includes('doi.org')).map((r) => r.href)).toEqual([
      'https://doi.org/10.22199/issn.0718-1043-2019-0001',
      'https://doi.org/10.2307/481802',
    ]);
    expect(m!.model?.es).toContain('{l}');
  });
  it('dates the 1583 council with the Brokaw (2013) DOI', () => {
    const m = TIMELINE.find((x) => x.year.es === '1583');
    expect(m?.text.es).toContain('Tercer Concilio Limense (1583)');
    expect(m?.refs[0].href).toBe('https://doi.org/10.18800/9786124146275.004');
  });
});
