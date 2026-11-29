// levels.ts: marks each stretch of the page with the challenge level it answers (III validation, II ranking, I visual finder):
// three level separators inserted by DOM, and the level of each stop of the header progress cord (data-level plus its aria-label).
import { el } from './util';
import { t } from './i18n';
import type { Key } from './i18n';
import { BANDS, colabItems, stopLevel } from './levelsModel';
import type { Band, ColabLinks, LevelId } from './levelsModel';
import { COLAB_ENABLED, COLAB_URL, IPYNB_URL } from './colab';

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
  if (b.level === 'III') box.append(el('p', 'lb-nb', t('levels.l3.nb')));
  return box;
}

export function buildColabBlock(c: ColabLinks): HTMLElement {
  const box = el('p', 'colab-block');
  box.dataset.colab = c.enabled ? 'link' : 'text';
  colabItems(c).forEach((it, i) => {
    const cls = it.key === 'levels.colab.soon' ? 'colab-note' : i === 0 ? 'colab-main' : 'colab-sub';
    if (it.kind === 'link') {
      const a = el('a', cls, t(it.key));
      a.href = it.href ?? '';
      a.rel = it.rel ?? 'noopener';
      a.target = '_blank';
      box.append(a);
    } else box.append(el('span', cls, t(it.key)));
  });
  return box;
}

/** Adds the level labels and separators once every chapter is built. */
export function initLevels(): void {
  const ch4 = document.getElementById('ch4');
  if (ch4 && !document.querySelector('[data-colab]')) ch4.after(buildColabBlock({ enabled: COLAB_ENABLED, colabUrl: COLAB_URL, ipynbUrl: IPYNB_URL }));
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
