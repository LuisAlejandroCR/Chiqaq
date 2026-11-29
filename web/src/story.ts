// story.ts: reusable building blocks of the storytelling scenes: the orientation pill ("Step n of 5" with its "i" fold), the
// guide with its speech bubble, the two panels and the five-step path. Scene 1 (story1.ts) uses them; later scenes will too.
import { el } from './util';
import { t } from './i18n';
import type { Key } from './i18n';

export interface OrientOpts {
  id: string;
  step: number;
  of: number;
  name: string;
  more: string;
  open: boolean;
  /** ids of the other fold-away lines of the scene that the "i" also shows (each carries the hidden attribute) */
  also?: string[];
}

/** Top-left orientation: an "i" button (44 px, aria-expanded) and "Step n of m . Name"; a second line folds behind the "i". */
export function orientation(o: OrientOpts): HTMLElement {
  const box = el('div', 'story-orient');
  box.dataset.storyOrient = '';
  const btn = el('button', 'story-i');
  btn.type = 'button';
  btn.setAttribute('aria-label', t('story.i.aria' as Key));
  btn.setAttribute('aria-controls', [`${o.id}-more`, ...(o.also ?? [])].join(' '));
  btn.setAttribute('aria-expanded', String(o.open));
  const glyph = el('span', undefined, 'i');
  glyph.setAttribute('aria-hidden', 'true');
  btn.append(glyph);
  const text = el('div', 'story-orient-text');
  const head = el('b');
  const sep = el('span', undefined, ' · ');
  sep.setAttribute('aria-hidden', 'true');
  head.append(t('story.step.a' as Key, { n: o.step, m: o.of }), sep, o.name);
  text.append(head);
  const more = el('p', 'story-orient-more', o.more);
  more.id = `${o.id}-more`;
  more.hidden = !o.open;
  text.append(more);
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    more.hidden = !open;
    for (const id of o.also ?? []) {
      const e = document.getElementById(id);
      if (e) e.hidden = !open;
    }
  });
  box.append(btn, text);
  return box;
}

/** The guide: a round portrait and a speech bubble (a question and one line). It is never inside a toggle. */
export function guide(question: string, line: string, lineId?: string, lineOpen = true): HTMLElement {
  const g = el('div', 'story-guide');
  const img = el('img');
  img.src = `${import.meta.env.BASE_URL}guia-base.png`;
  img.alt = '';
  img.width = 56;
  img.height = 56;
  img.decoding = 'async';
  const bubble = el('div', 'story-bubble');
  const ln = el('p', 'story-bubble-line', line);
  if (lineId) ln.id = lineId;
  ln.hidden = !lineOpen;
  bubble.append(el('p', 'story-bubble-q', question), ln);
  g.append(img, bubble);
  return g;
}

/** A panel of the scene; `kind` is the CSS hook (play, challenge) and `label` its accessible name. */
export function panel(kind: string, label: string): HTMLElement {
  const p = el('section', `story-panel story-panel--${kind}`);
  p.setAttribute('aria-label', label);
  return p;
}

/** The path of the story: numbered items, the current one aria-current="step"; each line folds behind the "i" of the orientation. */
export function pathList(items: { name: string; sub: string; subId?: string }[], current: number, open = false): HTMLOListElement {
  const ol = el('ol', 'story-path');
  items.forEach((it, i) => {
    const li = el('li');
    if (i === current) li.setAttribute('aria-current', 'step');
    const body = el('div');
    const sub = el('small', undefined, it.sub);
    if (it.subId) sub.id = it.subId;
    sub.hidden = !open;
    body.append(el('b', undefined, it.name), sub);
    li.append(body);
    ol.append(li);
  });
  return ol;
}
