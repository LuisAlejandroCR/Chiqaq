// format.test.ts: numbers follow the language of the page: ES uses a decimal comma (0,30; 6,1) and no grouping dot, EN a decimal dot.
import { describe, expect, it } from 'vitest';
import { dec, fixed, fmt4, fmtInt, fmtP, setLang } from '../src/i18n';

describe('number formatting (C5)', () => {
  it('ES: decimal comma, four digits ungrouped, longer numbers grouped with a no-break space', () => {
    setLang('es');
    expect(fmtP(0.3047)).toBe('0,3047');
    expect(fmtP(1)).toBe('1,0');
    expect(fmtP(0.002997)).toBe('0,002997');
    expect(fmt4(0.7465)).toBe('0,7465');
    expect(fixed(6.0, 1)).toBe('6,0');
    expect(dec('0.05')).toBe('0,05');
    expect(fmtInt(1740)).toBe('1740');
    expect(fmtInt(20000)).toBe('20 000');
    expect(fmtInt(-1234567)).toBe('-1 234 567');
  });
  it('EN: decimal dot and commas for thousands', () => {
    setLang('en');
    expect(fmtP(0.3047)).toBe('0.3047');
    expect(fmtP(1)).toBe('1.0');
    expect(fmt4(0.7465)).toBe('0.7465');
    expect(fixed(6.0, 1)).toBe('6.0');
    expect(fmtInt(1740)).toBe('1,740');
    expect(fmtInt(20000)).toBe('20,000');
  });
});
