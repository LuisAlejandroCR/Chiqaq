// guide.ts: the challenge guide: the illustrated guide of the project mockup (two layers, body and waving hand), and the
// guide card with an opening line, one question and up to three hints; the last hint reads data/corpus.json.
import type { Corpus } from './types';
import { hintTexts } from './reto';
import { t } from './i18n';
import type { Key } from './i18n';
import { el } from './util';

const layer = (file: string, cls: string): HTMLImageElement => {
  const img = el('img', cls);
  img.src = `${import.meta.env.BASE_URL}${file}`;
  img.alt = '';
  img.decoding = 'async';
  return img;
};

/** The guide's body (web/public/guia-base.png), decorative: her words are in the bubble or the card. */
export function guideImg(cls: string): HTMLImageElement {
  return layer('guia-base.png', cls);
}

/** The full guide: body plus the hand layer (guia-hand.png) that waves around the wrist; still with reduced motion. */
export function guideFigure(cls: string): HTMLElement {
  const fig = el('span', `guide-fig ${cls}`);
  fig.setAttribute('aria-hidden', 'true');
  fig.append(layer('guia-base.png', 'gf-base'), layer('guia-hand.png', 'gf-hand'));
  return fig;
}

/** Restarts the wave, e.g. when the journey moves to another step. */
export function wave(fig: HTMLElement): void {
  fig.classList.remove('waving');
  void fig.offsetWidth;
  fig.classList.add('waving');
  fig.querySelector('.gf-hand')?.addEventListener('animationend', () => fig.classList.remove('waving'), { once: true });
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
