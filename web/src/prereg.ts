// prereg.ts: chapter 2, "Sealed before looking": a paper card with the commit hash and timestamp of PREREGISTRO.md, a knot that ties
// as the strands of the khipu arrive (scroll-linked), and an honest line about the amendment made after the negative control failed.
import { anchors } from './anchors';
import { el, svg } from './util';
import { t } from './i18n';

export function buildPrereg(host: HTMLElement): void {
  host.append(el('p', 'eyebrow', t('eyebrow', { n: 2 })));
  const h2 = el('h2', undefined, t('prereg.title'));
  h2.id = 'h2';
  host.append(h2);
  host.append(el('p', 'lede', t('prereg.lede')));
  const card = el('div', 'paper');
  const knot = svg('svg', { class: 'tied', width: 28, height: 28, viewBox: '0 0 28 28', 'aria-hidden': 'true' });
  knot.append(svg('circle', { cx: 14, cy: 14, r: 8, fill: 'currentColor' }));
  knot.append(svg('path', { d: 'M9 12 q5 -6 10 0 M9 16 q5 5 10 0', stroke: 'var(--surface)', 'stroke-width': 1.6, fill: 'none' }));
  card.append(knot);
  anchors.seal = knot;
  anchors.sealCard = card;
  card.append(el('div', 'mono', 'PREREGISTRO.md'));
  const dl = el('dl');
  const add = (k: string, v: string): void => {
    dl.append(el('dt', undefined, k), el('dd', undefined, v));
  };
  const s = __PREREG__;
  add(t('prereg.commit'), s.hash || t('prereg.unavailable'));
  add(t('prereg.time'), s.time || t('prereg.unavailable'));
  add(t('prereg.rule'), t('prereg.fixed'));
  card.append(dl);
  const a = __AMEND__;
  // an amendment found only on a branch that has not reached this one yet is announced as pending, not as part of this build
  const line = !a.date
    ? t('prereg.amendNone')
    : a.inHead
      ? t('prereg.amendDone', { date: a.date, hash: a.hash.slice(0, 7) })
      : t('prereg.amendPending', { hash: a.hash.slice(0, 7), date: a.date });
  card.append(el('p', 'amend', line));
  host.append(card);
}
