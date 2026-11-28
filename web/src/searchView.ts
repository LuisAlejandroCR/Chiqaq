// searchView.ts: the search section of the page: form, examples, live results with the analysis and, beside it, the contrast with links.
// DOM only; the matching lives in search.ts and every figure shown is read from the index entry.
import type { KhipuView } from './types';
import { loadIndex, search } from './search';
import type { SearchEntry, SearchIndex } from './search';
import { describeReason } from './states';
import { el, fmtP } from './util';
import { getLang, t } from './i18n';
import type { Key } from './i18n';

const PAGE = 10;
const INDEX_URL = `${import.meta.env.BASE_URL}data/search-index.json`;

/** Only web links from the index become anchors; anything else is shown as plain text. */
function safeHref(u: string): string | null {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

function link(text: string, url: string): HTMLElement {
  const href = safeHref(url);
  if (!href) return el('span', undefined, text);
  const a = el('a', 'ext', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function row(dl: HTMLElement, label: string, value: string | HTMLElement | null): void {
  if (value === null || value === '') return;
  const dd = el('dd');
  dd.append(value);
  dl.append(el('dt', undefined, label), dd);
}

function statusLabel(e: SearchEntry): string {
  return t(`status.${e.status}` as Key);
}

function analysisBlock(e: SearchEntry): HTMLElement {
  const box = el('div', 'sr-col');
  box.append(el('h4', undefined, t('search.analysis')));
  const dl = el('dl', 'sr-dl');
  row(dl, t('search.status'), statusLabel(e));
  row(dl, t('search.seg'), e.segmentation ?? null);
  row(dl, t('search.p'), e.p === null || e.p === undefined ? t('search.pNone') : fmtP(e.p));
  row(dl, t('search.pbh'), e.p_bh === null || e.p_bh === undefined ? t('search.pNone') : fmtP(e.p_bh));
  if (e.reason) {
    const why = el('span');
    why.append(document.createTextNode(`${describeReason(e.reason)} `), el('span', 'mono', `(${e.reason})`));
    row(dl, t('search.reason'), why);
  }
  row(dl, t('search.collection'), e.collection);
  row(dl, t('search.provenance'), e.provenance);
  box.append(dl);
  return box;
}

function contrastBlock(e: SearchEntry): HTMLElement {
  const box = el('div', 'sr-col');
  box.append(el('h4', undefined, t('search.contrast')));
  if (!e.contrast.length) box.append(el('p', 'sr-none', t('search.noContrast')));
  const ul = el('ul', 'sr-list');
  for (const c of e.contrast) {
    const li = el('li');
    const text = (getLang() === 'es' ? c.text_es || c.text_en : c.text_en || c.text_es) ?? '';
    li.append(el('span', undefined, `${text} `));
    li.append(link(c.source, c.url), el('span', 'mono sr-date', ` · ${t('search.accessed', { date: c.accessed })}`));
    ul.append(li);
  }
  if (e.contrast.length) box.append(ul);
  if (e.sources.length) {
    box.append(el('h5', undefined, t('search.sources')));
    const sl = el('ul', 'sr-list');
    for (const s of e.sources) {
      const li = el('li');
      li.append(link(s.name, s.url), el('span', 'mono sr-date', ` · ${t('search.license', { license: s.license })} · ${t('search.accessed', { date: s.accessed })}`));
      sl.append(li);
    }
    box.append(sl);
  }
  return box;
}

function card(e: SearchEntry): HTMLElement {
  const art = el('article', 'sr-card');
  const head = el('h3', 'mono sr-id', [e.qu ?? e.id, e.kh].filter(Boolean).join(' / '));
  const badge = el('span', `badge sr-status s-${e.status}`, statusLabel(e));
  art.append(head, badge, el('div', 'sr-cols'));
  art.querySelector('.sr-cols')?.append(analysisBlock(e), contrastBlock(e));
  return art;
}

export function buildSearch(host: HTMLElement, _views: KhipuView[]): void {
  const h2 = el('h2', undefined, t('search.title'));
  h2.id = 'hs';
  host.append(h2, el('p', 'lede', t('search.lede')));

  const form = el('form', 'ask');
  form.setAttribute('role', 'search');
  form.noValidate = true;
  const input = el('input');
  input.type = 'search';
  input.id = 'ask-q';
  input.autocomplete = 'off';
  input.placeholder = t('search.placeholder');
  input.setAttribute('aria-label', t('search.label'));
  const go = el('button', 'btn ask-go', t('search.button'));
  go.type = 'submit';
  form.append(input, go);

  const chips = el('div', 'chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', t('search.examples'));
  (['search.ex1', 'search.ex2', 'search.ex3'] as const).forEach((k) => {
    const b = el('button', 'chip', t(k));
    b.type = 'button';
    b.addEventListener('click', () => {
      input.value = t(k);
      run();
    });
    chips.append(b);
  });

  const status = el('p', 'ask-status mono', t('search.loading'));
  status.setAttribute('role', 'status');
  const out = el('div', 'sr-out');
  const more = el('button', 'btn sr-more', t('search.more'));
  more.type = 'button';
  more.hidden = true;
  host.append(form, chips, status, out, more);

  let index: SearchIndex | null = null;
  let ready = false;
  let shown = 0;
  let results: SearchEntry[] = [];

  const paint = (): void => {
    const next = results.slice(shown, shown + PAGE);
    next.forEach((e) => out.append(card(e)));
    shown += next.length;
    more.hidden = shown >= results.length;
    if (results.length) {
      status.textContent = results.length === 1 ? t('search.count.one') : t('search.count.many', { n: results.length });
      if (shown < results.length) status.textContent += ` · ${t('search.countShown', { shown, n: results.length })}`;
    }
  };

  function run(): void {
    out.replaceChildren();
    shown = 0;
    results = [];
    more.hidden = true;
    const q = input.value.trim();
    if (!ready) return;
    if (!index) {
      status.textContent = t('search.unavailable');
      return;
    }
    const res = search(index, q);
    if (res.kind === 'empty') status.textContent = t('search.intro');
    else if (res.kind === 'out_of_scope') status.textContent = t('search.outOfScope');
    else if (!res.results.length) status.textContent = t('search.noResults', { q });
    else {
      results = res.results;
      paint();
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run();
  });
  let timer = 0;
  input.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 250);
  });
  more.addEventListener('click', paint);
  document.addEventListener('askcorpus', (e) => {
    input.value = (e as CustomEvent<string>).detail;
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    run();
  });

  void loadIndex(INDEX_URL).then((idx) => {
    index = idx;
    ready = true;
    status.textContent = idx ? t('search.intro') : t('search.unavailable');
    if (idx && input.value.trim()) run();
  });
}
