// timeline.test.ts: every dated milestone of the History tab is bilingual and cites a DOI record or a publisher page,
// and the unverified 1549 inspection is not listed as a dated milestone.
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
  it('cites every milestone with an https DOI or Library of Congress record and a full citation', () => {
    for (const r of [...TIMELINE.map((m) => m.ref), DECIMAL_REF]) {
      expect(r.href).toMatch(/^https:\/\/(doi\.org\/10\.\d{4,}\/\S+|lccn\.loc\.gov\/\d+)$/);
      expect(r.cite).toMatch(/\(\d{4}\)/);
    }
  });
  it('does not date the 1549 inspection, which could not be checked against a primary record', () => {
    expect(TIMELINE.some((m) => m.year.es.includes('1549'))).toBe(false);
  });
});
