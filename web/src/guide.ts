// guide.ts: the challenge guide card: a drawn guide (own inline SVG), an opening line, one question, and up to three
// hints revealed on request. The last hint reads the not-evaluable reasons of the real corpus (data/corpus.json).
import type { Corpus } from './types';
import { hintTexts } from './reto';
import { t } from './i18n';
import type { Key } from './i18n';
import { el, svg } from './util';

/** The guide: a figure with a wide-brimmed hat, drawn in theme colors; decoration only. */
function avatar(): SVGSVGElement {
  const s = svg('svg', { viewBox: '0 0 80 80', width: 80, height: 80, class: 'guide-avatar', 'aria-hidden': 'true', focusable: 'false' });
  const clip = svg('clipPath', { id: 'guide-clip' });
  clip.append(svg('circle', { cx: 40, cy: 40, r: 37 }));
  s.append(clip);
  const g = svg('g', { 'clip-path': 'url(#guide-clip)' });
  g.append(
    svg('circle', { cx: 40, cy: 40, r: 37, class: 'ga-bg' }),
    svg('ellipse', { cx: 40, cy: 84, rx: 24, ry: 18, class: 'ga-body' }),
    svg('circle', { cx: 40, cy: 45, r: 12, class: 'ga-head' }),
    svg('path', { d: 'M24 33a16 13 0 0 1 32 0z', class: 'ga-hat' }),
    svg('rect', { x: 14, y: 31, width: 52, height: 5, rx: 1.5, class: 'ga-brim' }),
  );
  s.append(g, svg('circle', { cx: 40, cy: 40, r: 37, class: 'ga-ring' }));
  return s;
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
  card.append(avatar(), body);
  return card;
}
