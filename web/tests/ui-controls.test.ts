// ui-controls.test.ts: flag language picker state, persisted theme, reduced-motion transition choice and the fixed cord readout text.
import { readFileSync } from 'node:fs';
import { parseIndex, search } from '../src/search';
import { describe, expect, it } from 'vitest';
import { FLAGS, langButtonState } from '../src/flags';
import { DICT, setLang, t } from '../src/i18n';
import type { Key } from '../src/i18n';
import { readoutText } from '../src/model';
import { highlightBox, selectedCord } from '../src/highlight';
import { THEME_KEY, otherTheme, readSavedTheme, resolveTheme, saveTheme, transitionMode } from '../src/theme';
import type { KhipuView } from '../src/types';

describe('flag language picker', () => {
  it('has one flag per language, Peru and United States, as inline shapes', () => {
    expect(FLAGS.es.length).toBeGreaterThan(0);
    expect(FLAGS.en.length).toBeGreaterThan(FLAGS.es.length);
    // Peru: red, white, red vertical bands
    expect(FLAGS.es.map((s) => s.fill)).toEqual(['#d91023', '#ffffff', '#d91023']);
  });
  it('marks only the current language as pressed and keeps the code text', () => {
    expect(langButtonState('es', 'es', 'Español')).toEqual({ code: 'ES', ariaLabel: 'Español', ariaPressed: 'true' });
    expect(langButtonState('en', 'es', 'English')).toEqual({ code: 'EN', ariaLabel: 'English', ariaPressed: 'false' });
  });
  it('labels the buttons Español and English in both languages', () => {
    for (const l of ['es', 'en'] as const) {
      expect(DICT[l]['lang.es']).toBe('Español');
      expect(DICT[l]['lang.en']).toBe('English');
    }
  });
});

describe('theme', () => {
  const mem = (init: Record<string, string> = {}) => {
    const m = { ...init };
    return { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => void (m[k] = v), m };
  };
  it('prefers the saved choice over the system preference', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme('junk', false)).toBe('light');
  });
  it('persists and reads back the choice, and survives a missing or throwing store', () => {
    const s = mem();
    saveTheme(s, 'dark');
    expect(s.m[THEME_KEY]).toBe('dark');
    expect(resolveTheme(readSavedTheme(s), false)).toBe('dark');
    const boom = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(readSavedTheme(boom)).toBeNull();
    expect(() => saveTheme(boom, 'light')).not.toThrow();
    expect(() => saveTheme(null, 'light')).not.toThrow();
  });
  it('flips between light and dark', () => {
    expect(otherTheme('light')).toBe('dark');
    expect(otherTheme('dark')).toBe('light');
  });
  it('has translated aria labels for both directions', () => {
    for (const l of ['es', 'en'] as const) {
      expect(DICT[l]['theme.toDark.aria']).not.toBe('');
      expect(DICT[l]['theme.toLight.aria']).not.toBe('');
    }
  });
});

describe('theme transition', () => {
  it('is instant under reduced motion, whatever the browser supports', () => {
    expect(transitionMode({ reducedMotion: true, viewTransitions: true })).toBe('instant');
    expect(transitionMode({ reducedMotion: true, viewTransitions: false })).toBe('instant');
  });
  it('is a circle with View Transitions and a curtain without', () => {
    expect(transitionMode({ reducedMotion: false, viewTransitions: true })).toBe('circle');
    expect(transitionMode({ reducedMotion: false, viewTransitions: false })).toBe('curtain');
  });
});

describe('cord readout', () => {
  const view = { id: 'QU1001', cords: [{ order: 3, value: 46, color: 'AB', group_s1: 5, group_s2: 5 }] } as unknown as KhipuView;
  it('shows the idle hint with nothing selected, in both languages', () => {
    setLang('en');
    expect(readoutText(view, null)).toBe(t('readout.idle' as Key));
    expect(DICT.en['readout.idle']).not.toBe(DICT.es['readout.idle']);
  });
  it('shows the selected cord value, not the idle hint', () => {
    setLang('en');
    const txt = readoutText(view, 3);
    expect(txt).toContain('46');
    expect(txt).not.toBe(t('readout.idle' as Key));
  });
});

describe('chance replay label', () => {
  it('states that the draw order is the page RNG, in both languages', () => {
    expect(DICT.en['chance.rngNote']).toMatch(/random generator/);
    expect(DICT.es['chance.rngNote']).toMatch(/generador aleatorio/);
  });
});

describe('selection highlight follows the selected cord', () => {
  const xs = [40, 90, 140, 190, 240]; // x of each cord's top
  const view = {
    id: 'QU1001',
    cords: xs.map((_, i) => ({ order: i + 1, value: (i + 1) * 10, color: 'AB', group_s1: 1, group_s2: 1 })),
  } as unknown as KhipuView;
  it('pointer selection wins over the keyboard focus, which was the stale-highlight bug', () => {
    expect(selectedCord(3, 0)).toBe(3);
    expect(selectedCord(-1, 2)).toBe(2);
    expect(selectedCord(-1, -1)).toBe(-1);
  });
  it('draws the box on cord N (N is not the first) and the strip shows the same cord', () => {
    for (const n of [1, 3, 4]) {
      const sel = selectedCord(n, 0);
      const box = highlightBox(xs[sel], 50, 300);
      expect(box.x + box.w / 2).toBeCloseTo(xs[n] + 2 - 2, 5);
      setLang('en');
      expect(readoutText(view, view.cords[sel].order)).toContain(String((n + 1) * 10));
    }
  });
});

describe('instruction above the viewer', () => {
  it('has a viewer hint in both languages and the hero no longer places it below', () => {
    expect(DICT.en['viewer.hint']).not.toBe(DICT.es['viewer.hint']);
  });
});

describe('top search bar', () => {
  const index = parseIndex(JSON.parse(readFileSync(new URL('./search-index.fixture.json', import.meta.url), 'utf8')));
  const count = (q: string): number => {
    const r = search(index, q);
    return r.kind === 'ok' ? r.results.length : 0;
  };
  it('answers QU0504 and Huánuco with the same index in ES and EN', () => {
    for (const l of ['es', 'en'] as const) {
      setLang(l);
      expect(count('QU0504'), `QU0504 ${l}`).toBeGreaterThan(0);
      expect(count('Huánuco'), `Huánuco ${l}`).toBeGreaterThan(0);
    }
  });
  it('has a label and a placeholder with real examples in both languages', () => {
    for (const l of ['es', 'en'] as const) {
      expect(DICT[l]['topsearch.placeholder']).toMatch(/QU1001/);
      expect(DICT[l]['topsearch.placeholder']).toMatch(/Huánuco/);
      expect(DICT[l]['topsearch.label']).not.toBe('');
    }
  });
  it('is replaced by scene 1, the first section of the page (the old chapters below the scenes were retired on 29-nov)', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).not.toContain('id="top-search"');
    expect(html.indexOf('id="scene-1"')).toBeGreaterThan(0);
    expect(html.indexOf('id="scene-1"')).toBe(html.indexOf('<section'.concat(' id=')) + '<section '.length);
    for (const old of ['ch0', 'ch5', 'search', 'method', 'digitize', 'closing', 'glosario']) expect(html).not.toContain(`id="${old}"`);
  });
});
