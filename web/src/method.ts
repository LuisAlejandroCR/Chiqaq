// method.ts: "How it was made" (pipeline trace, negative control and why no synthetic khipus) and "The mathematics" (score, findings,
// bounds). Every figure is quoted from PREREGISTRO.md or read from corpus.json, and sits next to a link to its source.
import { el } from './util';
import { fixed, fmtInt, t } from './i18n';
import { loadCorpus } from './data';
import { COLAB_ENABLED, COLAB_URL, IPYNB_URL } from './colab';
import { BOUNDS, CONTROL, DOI, TRACE, colabHtml, doiUrl, pct, preregUrl, range } from './methodCore';
import { det, fig, getJson, heading, srcLink, whyLine } from './methodDom';
import type { Corpus, KhipuView } from './types';

function controlTable(): HTMLTableElement {
  const table = el('table', 'm-table');
  table.append(el('caption', undefined, t('m.control.cap')));
  const head = el('thead');
  const hr = el('tr');
  for (const h of [t('m.control.proc'), 'S1', 'S2']) {
    const th = el('th', undefined, h);
    th.scope = 'col';
    hr.append(th);
  }
  head.append(hr);
  const body = el('tbody');
  const row = (label: string, s1: Node[], s2: Node[], src: string, anchor: string): void => {
    const tr = el('tr');
    const th = el('th', undefined, label);
    th.scope = 'row';
    th.append(el('br'), srcLink(src, preregUrl(anchor)));
    const c1 = el('td');
    c1.append(...s1);
    const c2 = el('td');
    c2.append(...s2);
    tr.append(th, c1, c2);
    body.append(tr);
  };
  const a1 = CONTROL.amend1;
  row(t('m.control.a1'), [fig(pct(a1.s1))], [fig(pct(a1.s2))], t('m.src.a1'), 'amendment-1-control');
  const withRange = (r: { rate: number; lo: number; hi: number }): Node[] => [
    fig(pct(r.rate)),
    document.createTextNode(' ['),
    fig(range(r.lo, r.hi)),
    document.createTextNode(']'),
  ];
  const e = CONTROL.erratum;
  row(t('m.control.e1'), withRange(e.s1), withRange(e.s2), t('m.src.e1'), 'erratum-1-figures');
  row(t('m.control.lim'), [fig(pct(CONTROL.limit, 0))], [fig(pct(CONTROL.limit, 0))], t('m.src.s7'), 'section-7-negative');
  table.append(head, body);
  return table;
}

function traceList(): HTMLOListElement {
  const ol = el('ol', 'm-trace');
  for (const s of TRACE) {
    const li = el('li');
    // file names and commits are English identifiers: marked lang="en" so a Spanish page does not read them as Spanish words
    const raw = el('i', 'raw');
    raw.lang = 'en';
    raw.append(el('code', undefined, s.file), document.createTextNode(' '), el('code', undefined, s.commit));
    li.append(el('span', undefined, t(s.key)), el('br'), raw);
    ol.append(li);
  }
  return ol;
}

function synthetic(): HTMLElement {
  const box = el('div', 'm-synth');
  box.append(el('p', undefined, t('m.synth.p1')), el('p', undefined, t('m.synth.p2')));
  const refs = el('p', 'm-refs');
  refs.append(
    srcLink(`${t('m.synth.r1')} · doi:${DOI.willroth}`, doiUrl(DOI.willroth), true),
    srcLink(`${t('m.synth.r2')} · doi:${DOI.lipsitch}`, doiUrl(DOI.lipsitch), true),
  );
  box.append(refs);
  return box;
}

function scoreList(): HTMLElement {
  const box = el('div');
  const ul = el('ul', 'm-comps');
  for (const k of ['sum', 'structure', 'color', 'round'] as const) {
    const li = el('li');
    li.append(el('b', undefined, t(`mm.c.${k}` as 'mm.c.sum')), document.createTextNode(`: ${t(`mm.c.${k}.d` as 'mm.c.sum.d')}`));
    ul.append(li);
  }
  box.append(ul, el('p', undefined, t('mm.score.p')), srcLink(t('m.src.score'), preregUrl('section-6-score')));
  return box;
}

/** The numbers of the run, read from corpus.json and from the two views of the positive control. */
function foundList(corpus: Corpus | null, p1: number | null, p2: number | null): HTMLElement {
  const dl = el('dl', 'm-found');
  const add = (k: string, v: Node, anchor: string, src: string): void => {
    const dd = el('dd');
    dd.append(v, el('br'), srcLink(src, preregUrl(anchor)));
    dl.append(el('dt', undefined, k), dd);
  };
  if (corpus) {
    const s = corpus.segmentations.S1;
    add(t('mm.f.compat'), fig(`${s.compatible}/${fmtInt(corpus.records)}`), 'amendment-1-control', t('m.src.a1'));
    add(t('mm.f.bh', { q: fixed(corpus.q, 2) }), fig(String(s.survivors_bh)), 'section-6', t('m.src.s6'));
    add(t('mm.f.global'), fig(fixed(s.p_global, 1)), 'section-6', t('m.src.s6'));
  }
  const approx =
    p1 !== null && p2 !== null
      ? t('mm.f.controlV', { p: fixed(Math.round(p1 * 10) / 10, 2), p1: fixed(p1, 4), p2: fixed(p2, 4) })
      : t('mm.f.controlN', { p: fixed(0.3, 2) });
  add(t('mm.f.control'), fig(approx), 'amendment-3-c', t('m.src.a3c'));
  return dl;
}

function boundsBlock(n: number): HTMLElement {
  const box = el('div');
  const ul = el('ul', 'm-bounds');
  for (const [name, v] of [[t('mm.J'), BOUNDS.jeffreys], [t('mm.CP'), BOUNDS.clopper]] as const) {
    const li = el('li');
    li.append(fig(pct(v, 3)), document.createTextNode(` (${name})`), el('br'), srcLink(t('m.src.a3a'), preregUrl('amendment-3-a')));
    ul.append(li);
  }
  box.append(el('p', undefined, t('mm.bounds.p', { n: fmtInt(n) })), ul, el('p', undefined, t('mm.bounds.caveat', { n: fmtInt(n) })));
  return box;
}

/** The measured parts of "The mathematics" arrive after the data: the lede and the three details are filled when they load. */
async function fillMath(math: HTMLElement, lede: HTMLElement): Promise<void> {
  const [corpus, v1, v2] = await Promise.all([
    loadCorpus(),
    getJson<KhipuView>('data/QU1001.S1.json'),
    getJson<KhipuView>('data/QU1001.S2.json'),
  ]);
  const n = corpus?.records ?? 605;
  if (corpus) {
    const s = corpus.segmentations.S1;
    lede.textContent = t('mm.ledeN', { n: fmtInt(corpus.records), c: s.compatible, s: s.survivors_bh });
  }
  math.append(
    det(t('mm.score'), scoreList()),
    det(t('mm.found'), foundList(corpus, v1?.null?.p ?? null, v2?.null?.p ?? null)),
    det(t('mm.bounds', { n: fmtInt(n) }), boundsBlock(n)),
  );
}

export function buildMethod(host: HTMLElement | null): void {
  if (!host) return;
  host.append(heading('h2', 'hm', t('m.title')), el('p', 'lede', t('m.lede')), whyLine(t('m.why')), el('p', 'm-role', t('m.role')));
  host.insertAdjacentHTML('beforeend', colabHtml(COLAB_ENABLED, COLAB_URL, IPYNB_URL));
  host.append(
    det(t('m.trace'), traceList()),
    det(t('m.control'), el('p', undefined, t('m.control.p', { limit: pct(CONTROL.limit, 0) })), controlTable()),
    det(t('m.synth'), synthetic()),
  );
  const math = el('div', 'm-math');
  const lede = el('p', 'lede', t('mm.lede'));
  math.append(heading('h3', 'hm-math', t('mm.title')), lede);
  host.append(math);
  void fillMath(math, lede);
}
