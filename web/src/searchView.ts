// searchView.ts: the search section of the page: form, examples, live results with the analysis and, beside it, the contrast with links.
// DOM only; the matching lives in search.ts and every figure shown is read from the index entry.
import type { KhipuView } from './types';
import { Q_BH, loadIndex, resolveUrl, search } from './search';
import type { ContrastItem, FindingEntry, KhipuEntry, Result, SearchIndex, Seg, SegRecord, Status } from './search';
import { describeReason } from './states';
import { el, fmtP, reduced } from './util';
import { compareButton, compareCard, findInCompareIndex } from './compare';
import { getLang, t } from './i18n';
import type { Key } from './i18n';

const PAGE = 10;
const BASE = import.meta.env.BASE_URL;
const INDEX_URL = `${BASE}data/search-index.json`;
const lang = (): 'en' | 'es' => getLang();

function link(text: string, url: string): HTMLElement {
  const href = resolveUrl(url, BASE, __REPO__);
  if (!href) return el('span', 'mono', text);
  const a = el('a', 'ext', text);
  a.href = href;
  if (/^https:/.test(href)) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  return a;
}

function row(dl: HTMLElement, label: string, value: string | HTMLElement | null): void {
  if (value === null || value === '') return;
  const dd = el('dd');
  dd.append(value);
  dl.append(el('dt', undefined, label), dd);
}

const pText = (p: number | null): string => (p === null ? t('search.pNone') : fmtP(p));
const statusText = (s: Status): string => t(`status.${s}` as Key);

function segBlock(seg: Seg, r: SegRecord, control: boolean): HTMLElement {
  const box = el('div', 'sr-seg');
  box.append(el('h5', 'mono', `${t('search.seg')} ${seg}`));
  const dl = el('dl', 'sr-dl');
  row(dl, t('search.status'), statusText(r.status));
  row(dl, t('search.p'), pText(r.p));
  row(dl, t('search.pbh'), control ? t('search.pbhControl') : pText(r.p_bh));
  if (r.reason) {
    const why = el('span');
    why.append(document.createTextNode(`${r.reason_label?.[lang()] ?? describeReason(r.reason)} `), el('span', 'mono', `(${r.reason})`));
    row(dl, t('search.reason'), why);
  }
  box.append(dl);
  if (!control && (r.status !== 'compatible' || r.p_bh === null || r.p_bh >= Q_BH)) box.append(el('p', 'sr-note', t('search.notFinding')));
  return box;
}

function khipuAnalysis(e: KhipuEntry): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (e.control) out.push(el('p', 'sr-note', t('search.control')));
  (['S1', 'S2'] as const).forEach((s) => {
    const r = e.segmentations[s];
    if (r) out.push(segBlock(s, r, e.control));
  });
  const dl = el('dl', 'sr-dl');
  row(dl, t('search.collection'), e.collection);
  row(dl, t('search.provenance'), e.provenance);
  if (dl.childElementCount) out.push(dl);
  return out;
}

function findingAnalysis(e: FindingEntry): HTMLElement[] {
  const dl = el('dl', 'sr-dl');
  row(dl, t('search.seg'), e.segmentation);
  row(dl, t('search.records'), String(e.records));
  (['compatible', 'not_compatible', 'not_evaluable'] as const).forEach((s) => row(dl, statusText(s), String(e.counts[s])));
  row(dl, t('search.pGlobal'), pText(e.p_global));
  row(dl, t('search.survivors'), String(e.survivors_bh));
  const out: HTMLElement[] = [dl];
  const reasons = Object.entries(e.reasons);
  if (reasons.length) {
    const list = el('ul', 'sr-list');
    reasons.forEach(([code, n]) => {
      const li = el('li', undefined, `${n} · ${describeReason(code)} `);
      li.append(el('span', 'mono', `(${code})`));
      list.append(li);
    });
    out.push(el('h5', 'mono', t('search.reasons')), list);
  }
  return out;
}

function contrastItem(c: ContrastItem, index: SearchIndex): HTMLElement {
  const li = el('li');
  const kind = c.kind === 'external' && c.relation ? `${t(`search.kind.${c.kind}` as Key)} · ${t(`search.rel.${c.relation}` as Key)}` : t(`search.kind.${c.kind}` as Key);
  li.append(el('span', 'mono sr-kind', kind), el('br'), el('span', undefined, `${c.text[lang()] || c.text.en} `));
  const src = c.source_id ? index.sources[c.source_id] : undefined;
  li.append(link(src?.name ?? c.url, c.url));
  if (src) {
    const lic = el('span', 'mono sr-date', ` · ${t('search.license', { license: '' })}`);
    li.append(lic, link(src.license, src.license_url), el('span', 'mono sr-date', ` · ${t('search.accessed', { date: src.consultado })}`));
  }
  return li;
}

function card(e: Result, index: SearchIndex): HTMLElement {
  const art = el('article', 'sr-card');
  const title = e.type === 'khipu' ? [e.qu, e.kh].filter(Boolean).join(' / ') : e.title[lang()] || e.title.en;
  art.append(el('h3', e.type === 'khipu' ? 'mono sr-id' : 'sr-id', title));
  const cols = el('div', 'sr-cols');
  const a = el('div', 'sr-col');
  a.append(el('h4', undefined, t('search.analysis')), ...(e.type === 'khipu' ? khipuAnalysis(e) : findingAnalysis(e)));
  const c = el('div', 'sr-col');
  c.append(el('h4', undefined, t('search.contrast')));
  if (!e.contrast.length) c.append(el('p', 'sr-none', t('search.noContrast')));
  else {
    const ul = el('ul', 'sr-list');
    e.contrast.forEach((it) => ul.append(contrastItem(it, index)));
    c.append(ul);
  }
  cols.append(a, c);
  const foot = el('p', 'sr-foot mono');
  foot.append(document.createTextNode(`${t('search.dataFrom')} `), link(e.fuente[lang()] || e.fuente.en, e.url), document.createTextNode(` · ${t('search.accessed', { date: e.consultado })}`));
  art.append(cols, foot);
  if (e.type === 'khipu') art.append(compareButton(e.id));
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
  const extra = el('div', 'sr-out cmp-extra');
  const more = el('button', 'btn sr-more', t('search.more'));
  more.type = 'button';
  more.hidden = true;
  host.append(form, chips, status, out, extra, more);

  let index: SearchIndex | null = null;
  let ready = false;
  let shown = 0;
  let results: Result[] = [];
  let runId = 0;

  const paint = (): void => {
    const next = results.slice(shown, shown + PAGE);
    next.forEach((e) => index && out.append(card(e, index)));
    shown += next.length;
    more.hidden = shown >= results.length;
    status.textContent = results.length === 1 ? t('search.count.one') : t('search.count.many', { n: results.length });
    if (shown < results.length) status.textContent += ` · ${t('search.countShown', { shown, n: results.length })}`;
  };

  /** Khipus of the compare data (all the evaluated ones) that the search index does not describe, found by their QU/KH code. */
  const addCompareHits = (q: string, id: number): void => {
    void findInCompareIndex(q).then((found) => {
      if (!found || id !== runId) return;
      const have = new Set(results.map((r) => r.id));
      const fresh = found.entries.filter((e) => !have.has(e.kh ? `${e.id}-${e.kh}` : e.id));
      fresh.forEach((e) => extra.append(compareCard(e, found.index.source)));
      if (fresh.length && !results.length) status.textContent = fresh.length === 1 ? t('search.count.one') : t('search.count.many', { n: fresh.length });
    });
  };

  function run(): void {
    runId += 1;
    extra.replaceChildren();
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
    addCompareHits(q, runId);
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
    host.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    run();
  });

  void loadIndex(INDEX_URL).then((idx) => {
    index = idx;
    ready = true;
    status.textContent = idx ? t('search.intro') : t('search.unavailable');
    if (idx && input.value.trim()) run();
  });
}
