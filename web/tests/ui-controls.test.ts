// ui-controls.test.ts: flag language picker state, persisted theme, reduced-motion transition choice and the fixed cord readout text.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLAGS, langButtonState } from '../src/flags';
import { DICT, setLang, t } from '../src/i18n';
import type { Key } from '../src/i18n';
import { readoutText } from '../src/model';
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

describe('no value text inside the viewer', () => {
  it('never draws text on the khipu canvas: the selected value lives only in the bottom strip', () => {
    const src = readFileSync(new URL('../src/khipuCanvas.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/fillText|strokeText|valueLabel|measureText/);
  });
});
