// guide.ts: the challenge guide card: a drawn guide (own inline SVG), an opening line, one question, and up to three
// hints revealed on request. The last hint reads the not-evaluable reasons of the real corpus (data/corpus.json).
import type { Corpus } from './types';
import { hintTexts } from './reto';
import { t } from './i18n';
import type { Key } from './i18n';
import { el } from './util';

/** Guide drawing (web/public/guia.svg, original vector art of the project), decorative: its words are in the bubble. */
export function guideImg(cls: string): HTMLImageElement {
  const img = el('img', cls);
  img.src = `${import.meta.env.BASE_URL}guia.svg`;
  img.alt = '';
  img.decoding = 'async';
  return img;
}

export function buildGuide(corpus: Corpus | null): HTMLElement {
  const card = el('section', 'guide soft-card');
  card.setAttribute('aria-label', t('guide.label'));
  const bubble = el('div', 'guide-bubble');
  bubble.append(el('p', 'guide-intro', t('guide.intro')));
  const q = el('p', 'guide-q', t('guide.q'));
  q.id = 'guide-q';
  bubble.append(q);
  const hints = hintTexts(corpus);
  const list = el('ol', 'guide-hints');
  list.setAttribute('aria-live', 'polite');
  const btn = el('button', 'guide-btn');
  btn.type = 'button';
  let shown = 0;
  const label = (): void => {
    const k: Key = shown < hints.length ? 'guide.ask' : 'guide.none';
    btn.textContent = t(k, { i: shown, n: hints.length });
    btn.disabled = shown >= hints.length;
  };
  btn.addEventListener('click', () => {
    if (shown >= hints.length) return;
    const li = el('li', undefined, hints[shown]);
    li.tabIndex = -1;
    list.append(li);
    shown++;
    label();
    if (btn.disabled) li.focus(); // the button just became disabled: keep keyboard focus on the hint it revealed
  });
  label();
  const body = el('div', 'guide-body');
  body.append(bubble, list, btn);
  const face = el('span', 'guide-face');
  face.setAttribute('aria-hidden', 'true');
  face.append(guideImg('guide-face-img'));
  card.append(face, body);
  return card;
}
