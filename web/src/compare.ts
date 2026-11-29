// compare.ts: entry points of the khipu comparison used by the search (compare button, short cards, code lookup in the compare index)
// and the host hook; the panel itself lives in compareView.ts and is imported on demand when a khipu is chosen.
import { MODEL_KEY, codesOf, findKhipus, keyOf, loadCompareIndex } from './compareLogic';
import type { CompareIndex, IndexEntry, Seg, SegDoc } from './compareLogic';
import { describeReason } from './states';
import { el, fmtP } from './util';
import { t } from './i18n';
import type { Key } from './i18n';

const BASE = import.meta.env.BASE_URL;
const SEGS: readonly Seg[] = ['S1', 'S2'];

let pickHandler: ((key: string) => void) | null = null;

/** Starts a comparison with this khipu as A; the search cards call it. Does nothing before the panel is built. */
export function pickA(key: string): void {
  pickHandler?.(key);
}

/** The button every khipu card of the search carries: it chooses A. */
export function compareButton(key: string): HTMLButtonElement {
  const b = el('button', 'btn cmp-start', t('cmp.start'));
  b.type = 'button';
  b.setAttribute('aria-label', t('cmp.start.aria', { id: key }));
  b.dataset.id = key;
  b.addEventListener('click', () => pickA(key));
  return b;
}

const statusText = (s: SegDoc['status']): string => t(`status.${s}` as Key);
const pText = (p: number | null): string => (p === null ? t('search.pNone') : fmtP(p));

/** A short card for a khipu found in the compare index that the search index does not describe. */
export function compareCard(e: IndexEntry, source: string): HTMLElement {
  const key = keyOf(e);
  const art = el('article', 'sr-card cmp-card');
  art.append(el('h3', 'mono sr-id', key));
  const dl = el('dl', 'sr-dl');
  SEGS.forEach((seg) => {
    const r = e[seg];
    const dt = el('dt', undefined, `${t('search.seg')} ${seg}`);
    const dd = el('dd');
    dd.append(`${statusText(r.status)}${r.p === null ? '' : ` · p ${fmtP(r.p)} · p BH ${key === MODEL_KEY ? t('search.pbhControl') : pText(r.p_bh)}`}`);
    if (r.reason) dd.append(` · ${describeReason(r.reason)}`);
    dl.append(dt, dd);
  });
  art.append(dl, compareButton(key), el('p', 'sr-foot mono', t('cmp.source', { source })));
  return art;
}

/** Loads the compare index and returns the khipus whose code matches the query (empty when the query has no code). */
export async function findInCompareIndex(query: string): Promise<{ entries: IndexEntry[]; index: CompareIndex } | null> {
  if (!codesOf(query).length) return null;
  const index = await loadCompareIndex(BASE);
  return index ? { entries: findKhipus(index, query), index } : null;
}

/** Registers the entry point of the search cards; the panel code is fetched the first time a khipu is chosen. */
export function buildCompare(host: HTMLElement | null): void {
  if (!host) return;
  let open: ((key: string) => void) | null = null;
  pickHandler = (key: string): void => {
    void import('./compareView').then((m) => {
      open ??= m.buildPanel(host);
      open(key);
    });
  };
}
