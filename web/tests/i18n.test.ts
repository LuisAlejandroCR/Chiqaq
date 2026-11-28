// i18n.test.ts: ES/EN key parity, placeholders, initial language from navigator.language, remembered choice and <html lang> sync.
import { describe, expect, it } from 'vitest';
import { DICT, STORAGE_KEY, detectLang, langFromTag, setLang, t } from '../src/i18n';
import type { Key } from '../src/i18n';

const keys = (l: 'es' | 'en'): string[] => Object.keys(DICT[l]).sort();
const holes = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

describe('dictionary', () => {
  it('has the same keys in ES and EN', () => {
    expect(keys('es')).toEqual(keys('en'));
  });
  it('has no empty text and the same placeholders in both languages', () => {
    for (const k of keys('en') as Key[]) {
      expect(DICT.es[k].trim(), `ES ${k}`).not.toBe('');
      expect(DICT.en[k].trim(), `EN ${k}`).not.toBe('');
      expect(holes(DICT.es[k]), k).toEqual(holes(DICT.en[k]));
    }
  });
  it('keeps the identifiers untouched in the Spanish text', () => {
    for (const k of keys('en') as Key[]) {
      for (const id of ['QU1001', 'S1', 'S2', 'p_bh', 'PREREGISTRO.md']) {
        if (DICT.en[k].includes(id)) expect(DICT.es[k], k).toContain(id);
      }
    }
  });
  it('interpolates and falls back to the key', () => {
    setLang('en');
    expect(t('chapters.stop', { i: 2, title: 'X' })).toBe('Chapter 2: X');
    setLang('es');
    expect(t('chapters.stop', { i: 2, title: 'X' })).toBe('Capítulo 2: X');
    expect(t('nope' as Key)).toBe('nope');
  });
});

describe('initial language', () => {
  it.each([
    ['es', 'es'],
    ['es-PE', 'es'],
    ['es-419', 'es'],
    ['ES', 'es'],
    ['en-US', 'en'],
    ['fr-FR', 'en'],
    ['quz-PE', 'en'],
    ['', 'en'],
  ])('navigator.language %s gives %s', (tag, want) => {
    expect(langFromTag(tag)).toBe(want);
    expect(detectLang({ language: tag }, null)).toBe(want);
  });

  it('falls back to navigator.languages', () => {
    expect(detectLang({ languages: ['es-PE', 'en'] }, null)).toBe('es');
  });

  it('a saved choice beats the browser language', () => {
    const store = { getItem: (k: string) => (k === STORAGE_KEY ? 'en' : null), setItem: () => {} };
    expect(detectLang({ language: 'es-PE' }, store)).toBe('en');
  });

  it('ignores a corrupt saved value and a storage that throws', () => {
    const bad = { getItem: () => 'klingon', setItem: () => {} };
    const boom = {
      getItem: (): string | null => {
        throw new Error('blocked');
      },
      setItem: (): void => {
        throw new Error('blocked');
      },
    };
    expect(detectLang({ language: 'es' }, bad)).toBe('es');
    expect(detectLang({ language: 'es' }, boom)).toBe('es');
    expect(() => setLang('en', null, boom)).not.toThrow();
  });
});

describe('html lang and persistence', () => {
  it('syncs documentElement.lang and remembers the choice', () => {
    const doc = { documentElement: { lang: 'en' } };
    const saved: Record<string, string> = {};
    const store = {
      getItem: (k: string) => saved[k] ?? null,
      setItem: (k: string, v: string): void => {
        saved[k] = v;
      },
    };
    setLang('es', doc, store);
    expect(doc.documentElement.lang).toBe('es');
    expect(saved[STORAGE_KEY]).toBe('es');
    setLang('en', doc, store);
    expect(doc.documentElement.lang).toBe('en');
    expect(detectLang({ language: 'es' }, store)).toBe('en');
  });
});
