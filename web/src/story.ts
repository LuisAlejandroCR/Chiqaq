// story.ts: reusable building blocks of the storytelling scenes: the orientation pill ("Step n of 5" with its "i" fold), the rail
// "Challenge 1" (index of the five scenes, with the guide and its hints),
// the guide with its speech bubble, the two panels and the five-step path. Scene 1 (story1.ts) uses them; later scenes will too.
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

/** A panel of the scene; `kind` is the CSS hook (play, challenge) and `label` its accessible name; it appears on scroll ([data-reveal]). */
export function panel(kind: string, label: string): HTMLElement {
  const p = el('section', `story-panel story-panel--${kind}`);
  p.setAttribute('aria-label', label);
  p.dataset.reveal = ''; // appears when it enters the screen (storyReveal.ts)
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

// ---- v2: the "Challenge 1" rail of the original design (retoView.ts) as the index of the five scenes ----

export interface RailStep {
  name: string;
  sub: string;
  href: string;
}

export interface RailOpts {
  kicker: string;
  badge: string;
  name: string;
  title: string;
  place: string;
  steps: RailStep[];
  current: number;
  iLabel: string;
  label: string;
  guide: HTMLElement;
}

/** The rail: "Challenge 1 · Step n of 5", title, place and the five scenes (links), then the guide. On a desktop it is a sticky left
 *  column, open; under 1024 px it folds behind the "i" (aria-expanded) and only the step line and the small guide stay. */
export function rail(o: RailOpts, wide: MediaQueryList): HTMLElement {
  const aside = el('aside', 'story-rail soft-card');
  aside.id = 'story-rail';
  aside.dataset.storyOrient = '';
  aside.setAttribute('aria-label', o.label);
  const head = el('div', 'story-rail-head');
  const btn = el('button', 'story-i');
  btn.type = 'button';
  btn.setAttribute('aria-label', o.iLabel);
  btn.setAttribute('aria-controls', 'story-rail-fold');
  const glyph = el('span', undefined, 'i');
  glyph.setAttribute('aria-hidden', 'true');
  btn.append(glyph);
  const badge = el('span', 'rail-step mono', o.badge);
  const name = el('span', 'story-rail-name');
  const sep = el('span', undefined, ' · ');
  sep.setAttribute('aria-hidden', 'true');
  name.append(sep, o.name);
  const line = el('p', 'story-rail-line');
  line.append(el('span', 'rail-kicker', o.kicker), badge, name);
  head.append(btn, line);
  const fold = el('div', 'story-rail-fold');
  fold.id = 'story-rail-fold';
  const nav = el('nav', 'journey');
  nav.setAttribute('aria-label', o.label);
  const ol = el('ol', 'story-path');
  o.steps.forEach((s, i) => {
    const li = el('li');
    const a = el('a');
    a.href = s.href;
    const n = el('span', 'jn mono', String(i + 1));
    n.setAttribute('aria-hidden', 'true');
    const tx = el('span', 'jt');
    tx.append(el('b', undefined, s.name), el('small', undefined, s.sub));
    a.append(n, tx);
    if (i === o.current) {
      li.setAttribute('aria-current', 'step');
      a.setAttribute('aria-current', 'step');
    } else if (i < o.current) a.classList.add('done');
    li.append(a);
    ol.append(li);
  });
  nav.append(ol);
  fold.append(el('h2', 'rail-title', o.title), el('p', 'rail-place', o.place), nav);
  const set = (open: boolean): void => {
    btn.setAttribute('aria-expanded', String(open));
    fold.hidden = !open;
  };
  set(wide.matches);
  wide.addEventListener('change', () => set(wide.matches));
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  aside.append(head, fold, o.guide);
  return aside;
}

/** The guide of a scene: the drawn girl (full body in the rail, a small face on a phone), a bubble with the question and one line,
 *  and "Ask for a hint (n/3)": each press adds one hint to a polite live list. */
export function hintGuide(question: string, line: string, hints: string[], ask: (i: number, n: number) => string, none: (i: number, n: number) => string, fig: HTMLElement): HTMLElement {
  const g = el('div', 'story-guide');
  const face = el('span', 'story-face');
  face.append(fig);
  const bubble = el('div', 'story-bubble');
  const list = el('ol', 'story-hints');
  list.setAttribute('aria-live', 'polite');
  const btn = el('button', 'story-hint');
  btn.type = 'button';
  let shown = 0;
  const label = (): void => {
    btn.textContent = shown < hints.length ? ask(shown, hints.length) : none(shown, hints.length);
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
  bubble.append(el('p', 'story-bubble-q', question), el('p', 'story-bubble-line', line), list, btn);
  g.append(face, bubble);
  return g;
}
