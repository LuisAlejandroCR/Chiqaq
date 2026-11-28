// levels.ts: marks each stretch of the page with the challenge level it answers (III validation, II ranking, I visual finder):
// three level separators inserted by DOM, and the level of each stop of the header progress cord (data-level plus its aria-label).
import { el } from './util';
import { t } from './i18n';
import type { Key } from './i18n';

export type LevelId = 'III' | 'II' | 'I';

interface Band {
  level: LevelId;
  id: string;
  before: string; // id of the section the separator is placed in front of
  key: 'l3' | 'l2' | 'l1';
}

/** Order on the page while scrolling down: III (challenge and chapters 0-4), II (chapter 5), I (finder). */
export const BANDS: Band[] = [
  { level: 'III', id: 'nivel-iii', before: 'reto', key: 'l3' },
  { level: 'II', id: 'nivel-ii', before: 'ch5', key: 'l2' },
  { level: 'I', id: 'nivel-i', before: 'search', key: 'l1' },
];

/** Level of each progress stop, by chapter index 0-5: chapters 0-4 belong to level III, chapter 5 to level II. */
export function stopLevel(i: number): LevelId {
  return i >= 5 ? 'II' : 'III';
}

const nameOf = (key: Band['key']): string => t(`cover.${key}` as Key);

export function buildBand(b: Band): HTMLElement {
  const box = el('div', 'level-band');
  box.id = b.id;
  box.dataset.levelBand = b.level;
  box.setAttribute('role', 'note');
  box.append(
    el('p', 'lb-name', nameOf(b.key)),
    el('p', 'lb-q', t(`levels.${b.key}.q` as Key)),
    el('p', 'lb-reach', t(`levels.${b.key}.reach` as Key)),
  );
  return box;
}

/** Adds the level labels and separators once every chapter is built. */
export function initLevels(): void {
  for (const b of BANDS) {
    const host = document.getElementById(b.before);
    if (host && !document.getElementById(b.id)) host.before(buildBand(b));
  }
  const names: Record<LevelId, string> = { III: nameOf('l3'), II: nameOf('l2'), I: nameOf('l1') };
  document.querySelectorAll<HTMLElement>('.progress .stop').forEach((stop, i) => {
    const level = stopLevel(i);
    stop.dataset.level = level;
    const label = stop.getAttribute('aria-label') ?? '';
    stop.setAttribute('aria-label', t('levels.stop', { label, level: names[level] }));
  });
}
