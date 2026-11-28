// cover.ts: the first screen. One line that says what Chiqaq is, the three levels of the challenge (III is the main one), and the
// short answer with three question buttons that lead to the chapters. Text lives in i18n.ts; the khipu count is read from corpus.json.
import type { Corpus } from './types';
import { el, fmt } from './util';
import { t } from './i18n';
import type { Key } from './i18n';

interface Level {
  id: 'l3' | 'l1' | 'l2';
  href: string;
  main?: boolean;
}

/** Order on screen: the main level first. Each card leads to the chapter where the level is seen. */
const LEVELS: Level[] = [
  { id: 'l3', href: '#ch4', main: true },
  { id: 'l1', href: '#ch0' },
  { id: 'l2', href: '#ch5' },
];

const ASKS: { key: Key; href: string }[] = [
  { key: 'cover.ask.khipu', href: '#ch0' },
  { key: 'cover.ask.tested', href: '#ch2' },
  { key: 'cover.ask.result', href: '#ch4' },
];

export function buildCover(host: HTMLElement, corpus: Corpus | null): void {
  host.setAttribute('aria-label', t('cover.aria'));
  host.append(el('p', 'cover-id', corpus ? t('cover.id', { n: fmt(corpus.records) }) : t('cover.idNoN')));
  const list = el('ul', 'levels');
  list.setAttribute('aria-label', t('cover.levels'));
  for (const lv of LEVELS) {
    const li = el('li');
    const a = el('a', lv.main ? 'level level-main' : 'level');
    a.href = lv.href;
    a.dataset.level = lv.id;
    if (lv.main) a.dataset.main = 'true';
    if (lv.main) a.append(el('span', 'level-badge', t('cover.main')));
    a.append(el('b', 'level-name', t(`cover.${lv.id}` as Key)), el('small', 'level-sub', t(`cover.${lv.id}.sub` as Key)));
    li.append(a);
    list.append(li);
  }
  host.append(list);
  const box = el('div', 'cover-answer');
  box.append(el('p', 'cover-kicker', t('cover.answerH')), el('p', 'cover-short', t('cover.answer')));
  const asks = el('div', 'asks');
  asks.setAttribute('role', 'group');
  asks.setAttribute('aria-label', t('cover.asks'));
  for (const a of ASKS) {
    const link = el('a', 'ask', t(a.key));
    link.href = a.href;
    asks.append(link);
  }
  box.append(asks);
  host.append(box);
}
