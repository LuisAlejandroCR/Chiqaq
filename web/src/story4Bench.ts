// story4Bench.ts: level 4 of story scene 4, the benchmark table: the corpus khipus of data/compare/index.json (never QU1001, the
// model), a code search (the QU/KH codes of compareLogic.ts), one chip per status with its count, ten rows a page with Khipu ·
// Status · Score (S2) · vs QU1001, and a row that opens the part-by-part comparison with the model. DOM only; the rows, chips,
// search and pages live in story4Model.ts and every figure is read from the index.
import { el } from './util';
import { t } from './i18n';
import type { Key } from './i18n';
import { keyOf } from './compareLogic';
import type { IndexEntry } from './compareLogic';
import { BENCH_FILTERS, benchCounts, benchFilter, benchPage, benchRows, dec, vsModel } from './story4Model';
import type { BenchFilter } from './story4Model';

const k = (s: string): Key => s as Key;

export interface Bench {
  box: HTMLElement;
  setFilter(f: BenchFilter): void;
}

export function buildBench(entries: IndexEntry[], modelKey: string, modelObs: number, lang: () => 'es' | 'en', onOpen: (e: IndexEntry) => void): Bench {
  const all = benchRows(entries, modelKey);
  const counts = benchCounts(all);
  let filter: BenchFilter = 'all';
  let page = 0;
  let query = '';

  const box = el('div', 'story4-bench');
  box.dataset.benchTable = '';
  const tools = el('div', 'story4-bench-tools');
  const qId = 'story4-bench-q';
  const lab = el('label', undefined, t(k('story4.tab.q')));
  lab.htmlFor = qId;
  const q = el('input');
  q.id = qId;
  q.type = 'search';
  q.autocomplete = 'off';
  q.spellcheck = false;
  q.dataset.benchQ = '';
  tools.append(lab, q);
  const chips = el('div', 'story4-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', t(k('story4.tab.filter')));
  const chipBtns = BENCH_FILTERS.map((f) => {
    const b = el('button', 'story4-chip', t(k(`story4.tab.f.${f}`), { n: counts[f] }));
    b.type = 'button';
    b.dataset.benchFilter = f;
    b.setAttribute('aria-pressed', String(f === filter));
    b.addEventListener('click', () => api.setFilter(f));
    chips.append(b);
    return b;
  });

  const wrap = el('div', 'story4-tablewrap');
  const table = el('table', 'story4-table');
  table.setAttribute('aria-label', t(k('story4.tab.aria'), { n: all.length, m: modelKey }));
  const head = el('tr');
  for (const h of ['khipu', 'status', 'score', 'vs']) {
    const th = el('th', undefined, t(k(`story4.tab.h.${h}`), { m: modelKey }));
    th.scope = 'col';
    head.append(th);
  }
  const thead = el('thead');
  thead.append(head);
  const body = el('tbody');
  table.append(thead, body);
  wrap.append(table);
  const empty = el('p', 'story4-fact', t(k('story4.tab.empty')));
  empty.dataset.benchEmpty = '';
  const pager = el('div', 'story4-pager');
  const prev = el('button', 'story4-pg', '‹');
  prev.type = 'button';
  prev.dataset.benchPage = 'prev';
  prev.setAttribute('aria-label', t(k('story4.tab.prev')));
  const next = el('button', 'story4-pg', '›');
  next.type = 'button';
  next.dataset.benchPage = 'next';
  next.setAttribute('aria-label', t(k('story4.tab.next')));
  const count = el('span', 'mono');
  count.dataset.benchCount = '';
  count.setAttribute('aria-live', 'polite');
  pager.append(prev, count, next);
  box.append(tools, chips, wrap, empty, pager);

  const row = (e: IndexEntry): HTMLTableRowElement => {
    const key = keyOf(e);
    const tr = el('tr');
    tr.dataset.benchRow = '';
    tr.dataset.key = key;
    tr.dataset.status = e.S2.status;
    const open = el('button', 'story4-open mono', key);
    open.type = 'button';
    open.dataset.benchOpen = '';
    open.setAttribute('aria-label', t(k('story4.tab.open'), { id: key, m: modelKey }));
    open.addEventListener('click', () => onOpen(e));
    const c1 = el('td');
    c1.append(open);
    const obs = e.S2.observed;
    const c3 = el('td', 'mono', typeof obs === 'number' ? dec(obs, lang(), 2) : '—');
    c3.dataset.benchScore = '';
    const c4 = el('td', 'mono', vsModel(obs, modelObs, lang()) ?? '—');
    c4.dataset.benchVs = '';
    tr.append(c1, el('td', undefined, t(k(`status.${e.S2.status}`))), c3, c4);
    // the whole row opens it too (the button is the keyboard way in)
    tr.addEventListener('click', (ev) => {
      if (!(ev.target as Element).closest('button')) onOpen(e);
    });
    return tr;
  };

  const render = (): void => {
    const rows = benchFilter(all, filter, query);
    const pg = benchPage(rows, page);
    page = pg.page;
    body.replaceChildren(...pg.rows.map(row));
    wrap.hidden = rows.length === 0;
    empty.hidden = rows.length !== 0;
    count.textContent = rows.length ? t(k('story4.tab.count'), { a: pg.from, b: pg.to, n: rows.length }) : t(k('story4.tab.zero'), { n: 0 });
    prev.disabled = pg.page === 0;
    next.disabled = pg.page >= pg.pages - 1;
    for (const b of chipBtns) b.setAttribute('aria-pressed', String(b.dataset.benchFilter === filter));
  };
  prev.addEventListener('click', () => {
    page--;
    render();
  });
  next.addEventListener('click', () => {
    page++;
    render();
  });
  q.addEventListener('input', () => {
    query = q.value;
    page = 0;
    render();
  });
  const api: Bench = {
    box,
    setFilter(f) {
      filter = f;
      page = 0;
      render();
    },
  };
  render();
  return api;
}
