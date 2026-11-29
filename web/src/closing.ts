// closing.ts: closing: the closest record under the rule (read from corpus.json lowest_p), what is left to solve and a call to action.
import { el } from './util';
import { fmtInt, t } from './i18n';
import { loadCorpus } from './data';
import { CONTROL, OKR_MISSING, closestParts, pct } from './methodCore';
import { heading, whyLine } from './methodDom';

function openList(): HTMLUListElement {
  const ul = el('ul', 'open-list');
  const e = CONTROL.erratum;
  const items = [
    t('c.o1', { s1: pct(e.s1.rate), s2: pct(e.s2.rate), lim: pct(CONTROL.limit, 0) }),
    t('c.o2'),
    t('c.o3', { n: fmtInt(OKR_MISSING) }),
    t('c.o4'),
  ];
  for (const s of items) ul.append(el('li', undefined, s));
  return ul;
}

function cta(): HTMLElement {
  const box = el('div', 'cta');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', t('c.cta'));
  const link = (label: string, href: string): void => {
    const a = el('a', 'ask', label);
    a.href = href;
    box.append(a);
  };
  link(t('c.cta.explore'), '#top-search');
  link(t('c.cta.reproduce'), '#method');
  link(t('c.cta.digitize'), '#digitize');
  return box;
}

export function buildClosing(host: HTMLElement | null): void {
  if (!host) return;
  host.append(heading('h2', 'hc', t('c.title')));
  const closest = el('p', 'lede closest');
  closest.hidden = true;
  host.append(closest, whyLine(t('c.why')), heading('h3', 'hc-open', t('c.open')), openList(), cta());
  void loadCorpus().then((corpus) => {
    if (!corpus) return;
    closest.textContent = t('c.closest', closestParts(corpus.lowest_p));
    closest.hidden = false;
  });
}
