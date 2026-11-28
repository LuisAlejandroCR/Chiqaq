// compare.ts: compare a chosen khipu A against another khipu, the QU1001 model or chance: component table with a meaning per row,
// shared cords, null histogram with p. Data is the exported compare JSON (index on first search, one file per khipu on demand).
// Emits `chiqaq:compare` with {a, b} cords so another part of the page can draw them in 3D.
import { COMPONENTS, MODEL_KEY, codesOf, findKhipus, histogram, keyOf, loadCompareIndex, loadDoc, readingOf, sharedCords, shufflesAtOrAbove, swatch } from './compareLogic';
import type { Component, CompareIndex, IndexEntry, KhipuDoc, Match, Seg, SegDoc } from './compareLogic';
import { Q_BH, resolveUrl } from './search';
import { describeReason } from './states';
import { el, fixed, fmt, fmtP, svg } from './util';
import { t } from './i18n';
import type { Key } from './i18n';

const BASE = import.meta.env.BASE_URL;
type Mode = 'other' | 'model' | 'chance';
const MODES: readonly Mode[] = ['other', 'model', 'chance'];
const SEGS: readonly Seg[] = ['S1', 'S2'];

interface State {
  a: KhipuDoc | null;
  mode: Mode | null;
  b: KhipuDoc | null;
  seg: Seg;
}
const state: State = { a: null, mode: null, b: null, seg: 'S1' };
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
    dd.append(`${statusText(r.status)}${r.p === null ? '' : ` · p ${fmtP(r.p)} · p BH ${pText(r.p_bh)}`}`);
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

function componentCell(v: number | null, side: 'a' | 'b'): HTMLElement {
  const td = el('td', 'num cmp-val', v === null ? t('cmp.na') : fixed(v, 3));
  td.dataset.side = side;
  td.dataset.value = v === null ? '' : String(v);
  return td;
}

function factCell(text: string, side: 'a' | 'b'): HTMLElement {
  const td = el('td', 'num cmp-val', text);
  td.dataset.side = side;
  return td;
}

function pBhText(doc: KhipuDoc, s: SegDoc): string {
  if (doc.id === MODEL_KEY) return t('search.pbhControl');
  return s.null ? fmtP(s.null.p_bh) : t('search.pNone');
}

function table(a: KhipuDoc, b: KhipuDoc, seg: Seg): HTMLElement {
  const wrap = el('div', 'cmp-tablewrap');
  const tb = el('table', 'cmp-table');
  const cap = el('caption', 'mono', t('cmp.table.caption', { a: keyOf(a), b: keyOf(b), seg }));
  const head = el('thead');
  const hr = el('tr');
  [t('cmp.col.component'), keyOf(a), keyOf(b)].forEach((h, i) => {
    const th = el('th', i ? 'mono' : undefined);
    th.append(...h.split(/(?<=-)/).flatMap((part, k) => (k ? [document.createElement('wbr'), part] : [part])));
    th.scope = 'col';
    hr.append(th);
  });
  head.append(hr);
  const comps = el('tbody');
  comps.dataset.role = 'components';
  let anyNa = false;
  COMPONENTS.forEach((c: Component) => {
    const tr = el('tr');
    tr.dataset.comp = c;
    const th = el('th');
    th.scope = 'row';
    th.append(el('span', 'cmp-comp', t(`cmp.comp.${c}` as Key)));
    const m = el('span', 'cmp-mean', t(`cmp.mean.${c}` as Key));
    m.dataset.role = 'meaning';
    th.append(m);
    const va = a[seg].score?.[c] ?? null;
    const vb = b[seg].score?.[c] ?? null;
    if (va === null || vb === null) anyNa = true;
    tr.append(th, componentCell(va, 'a'), componentCell(vb, 'b'));
    comps.append(tr);
  });
  const facts = el('tbody');
  facts.dataset.role = 'facts';
  const fact = (name: string, label: string, fa: string, fb: string): void => {
    const tr = el('tr');
    tr.dataset.fact = name;
    const th = el('th', undefined, label);
    th.scope = 'row';
    tr.append(th, factCell(fa, 'a'), factCell(fb, 'b'));
    facts.append(tr);
  };
  const sa = a[seg];
  const sb = b[seg];
  fact('status', t('search.status'), statusText(sa.status), statusText(sb.status));
  fact('reason', t('search.reason'), sa.reason ? describeReason(sa.reason) : t('cmp.fact.none'), sb.reason ? describeReason(sb.reason) : t('cmp.fact.none'));
  fact('p', t('search.p'), sa.null ? fmtP(sa.null.p) : t('search.pNone'), sb.null ? fmtP(sb.null.p) : t('search.pNone'));
  fact('p_bh', t('search.pbh'), pBhText(a, sa), pBhText(b, sb));
  tb.append(cap, head, comps, facts);
  wrap.append(tb);
  if (anyNa) {
    const note = el('p', 'sr-note', t('cmp.naNote'));
    note.dataset.role = 'na-note';
    wrap.append(note);
  }
  const w = el('p', 'cmp-weights');
  w.append(`${t('cmp.weights')} `);
  const href = resolveUrl('PREREGISTRO.md#6-the-null', BASE, __REPO__);
  if (href) {
    const l = el('a', 'ext', t('cmp.weights.link'));
    l.href = href;
    if (/^https:/.test(href)) {
      l.target = '_blank';
      l.rel = 'noopener noreferrer';
    }
    w.append(l);
  }
  wrap.append(w);
  return wrap;
}

function cordStrip(doc: KhipuDoc, marks: Match[], side: 'a' | 'b'): HTMLElement {
  const ol = el('ol', 'cmp-cords');
  ol.dataset.side = side;
  ol.setAttribute('aria-label', t('cmp.shared.aria', { id: keyOf(doc) }));
  doc.cords.forEach((c, i) => {
    const li = el('li', `cmp-cord is-${marks[i]}`);
    li.dataset.shared = marks[i];
    li.dataset.order = String(c.order);
    const sw = el('span', 'cmp-sw');
    sw.style.background = swatch(c.rgb);
    sw.setAttribute('aria-hidden', 'true');
    li.append(sw, el('span', 'mono cmp-v', c.value === null ? '·' : String(c.value)));
    li.setAttribute(
      'aria-label',
      t('cmp.cord.aria', {
        n: c.order,
        v: c.value === null ? t('cmp.cord.noValue') : String(c.value),
        c: c.color ?? t('cmp.cord.noColor'),
        state: t(`cmp.cord.${marks[i]}` as Key),
      }),
    );
    ol.append(li);
  });
  return ol;
}

function sharedBlock(a: KhipuDoc, b: KhipuDoc): HTMLElement {
  const s = sharedCords(a.cords, b.cords);
  const box = el('section', 'cmp-shared');
  box.append(el('h4', 'mono', t('cmp.shared.title')));
  const sum = el(
    'p',
    'cmp-sum',
    t('cmp.shared.summary', { both: s.both, n: a.cords.length, a: keyOf(a), b: keyOf(b), value: s.value }),
  );
  sum.dataset.role = 'shared-summary';
  const lineA = el('div', 'cmp-line');
  lineA.append(el('span', 'mono cmp-who', keyOf(a)), cordStrip(a, s.a, 'a'));
  const lineB = el('div', 'cmp-line');
  lineB.append(el('span', 'mono cmp-who', keyOf(b)), cordStrip(b, s.b, 'b'));
  box.append(sum, lineA, lineB, el('p', 'cmp-legend', t('cmp.shared.legend')), el('p', 'cmp-legend', t('cmp.shared.caveat')));
  return box;
}

function chanceBlock(a: KhipuDoc, seg: Seg): HTMLElement {
  const box = el('section', 'cmp-chance');
  box.append(el('h4', 'mono', t('cmp.chance.title')));
  const nl = a[seg].null;
  if (!nl) {
    const p = el('p', 'cmp-nonull', t('cmp.noNull', { id: keyOf(a), status: statusText(a[seg].status), reason: a[seg].reason ? describeReason(a[seg].reason) : t('reason.none') }));
    p.dataset.role = 'no-null';
    box.append(p);
    return box;
  }
  const W = 420;
  const H = 208;
  const plot = { x: 14, y: 44, w: 392, h: 110 };
  const h = histogram(nl.bins, nl.observed, plot);
  const obs = fixed(nl.observed, 3);
  const fig = el('figure', 'cmp-fig');
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cmp-hist', role: 'img', focusable: 'false' });
  s.setAttribute('aria-label', t('cmp.chance.alt', { id: keyOf(a), seg, n: fmt(nl.n), obs, p: fmtP(nl.p) }));
  h.bars.forEach((bar) => {
    const r = svg('rect', { x: bar.x + 1, y: bar.y, width: Math.max(0, bar.w - 2), height: bar.h, class: 'cmp-bar' });
    r.dataset.bin = String(bar.bin);
    r.dataset.count = String(bar.count);
    s.append(r);
  });
  s.append(svg('line', { x1: plot.x, x2: plot.x + plot.w, y1: plot.y + plot.h, y2: plot.y + plot.h, class: 'cmp-axis' }));
  const mk = svg('line', { x1: h.markerX, x2: h.markerX, y1: plot.y - 8, y2: plot.y + plot.h, class: 'cmp-marker' });
  mk.dataset.observed = String(nl.observed);
  s.append(mk, svg('path', { d: `M${h.markerX - 6} ${plot.y - 16} L${h.markerX + 6} ${plot.y - 16} L${h.markerX} ${plot.y - 6} Z`, class: 'cmp-flag' }));
  const lab = svg('text', { x: Math.min(Math.max(h.markerX, 80), W - 80), y: plot.y - 20, class: 'cmp-lab', 'text-anchor': 'middle' });
  lab.textContent = t('cmp.chance.observed', { obs });
  const t0 = svg('text', { x: plot.x, y: plot.y + plot.h + 16, class: 'cmp-lab', 'text-anchor': 'start' });
  t0.textContent = fixed(0, 1);
  const t1 = svg('text', { x: plot.x + plot.w, y: plot.y + plot.h + 16, class: 'cmp-lab', 'text-anchor': 'end' });
  t1.textContent = fixed(1, 1);
  const ax = svg('text', { x: plot.x + plot.w / 2, y: plot.y + plot.h + 34, class: 'cmp-lab', 'text-anchor': 'middle' });
  ax.textContent = t('cmp.chance.axis');
  s.append(lab, t0, t1, ax);
  fig.append(s);
  box.append(fig);
  const pv = el('p', 'cmp-p mono');
  pv.dataset.role = 'p-value';
  pv.dataset.p = String(nl.p);
  pv.textContent = `${t('cmp.chance.p', { p: fmtP(nl.p) })} · ${t('cmp.chance.pbh', { pbh: a.id === MODEL_KEY ? t('search.pbhControl') : fmtP(nl.p_bh) })}`;
  box.append(pv, el('p', 'cmp-k', t('cmp.chance.k', { k: fmt(shufflesAtOrAbove(nl.p, nl.n)), n: fmt(nl.n) })));
  const kind = readingOf(nl.p, nl.p_bh, Q_BH);
  const rd = el('p', 'cmp-reading', t(`cmp.read.${kind}` as Key, { p: fmtP(nl.p), pbh: fmtP(nl.p_bh) }));
  rd.dataset.role = 'reading';
  box.append(rd);
  return box;
}

/** Builds the compare panel inside the host (the search section) and registers the entry point the search cards use. */
export function buildCompare(host: HTMLElement | null): void {
  if (!host) return;
  const root = el('section', 'cmp');
  root.id = 'compare';
  root.hidden = true;
  root.setAttribute('aria-labelledby', 'cmp-h');
  const h = el('h3', undefined, t('cmp.title'));
  h.id = 'cmp-h';
  h.tabIndex = -1;
  const head = el('p', 'cmp-head');
  const aLabel = el('span', 'mono cmp-alabel', `${t('cmp.a')}: `);
  const aId = el('strong', 'mono');
  aId.dataset.role = 'a-id';
  const change = el('button', 'btn cmp-change', t('cmp.change'));
  change.type = 'button';
  head.append(aLabel, aId, change);

  const vs = el('div', 'cmp-vs');
  vs.setAttribute('role', 'group');
  vs.setAttribute('aria-label', t('cmp.vs'));
  const modeBtns = new Map<Mode, HTMLButtonElement>();
  MODES.forEach((m) => {
    const b = el('button', 'btn cmp-mode', t(`cmp.mode.${m}` as Key));
    b.type = 'button';
    b.dataset.mode = m;
    b.setAttribute('aria-pressed', 'false');
    modeBtns.set(m, b);
    vs.append(b);
  });

  const segBox = el('div', 'cmp-seg');
  segBox.setAttribute('role', 'group');
  segBox.setAttribute('aria-label', t('cmp.seg.label'));
  const segBtns = new Map<Seg, HTMLButtonElement>();
  SEGS.forEach((s) => {
    const b = el('button', 'btn cmp-segbtn', t(`cmp.seg.${s}` as Key));
    b.type = 'button';
    b.dataset.seg = s;
    b.setAttribute('aria-pressed', String(s === state.seg));
    segBtns.set(s, b);
    segBox.append(b);
  });

  const picker = el('div', 'cmp-picker');
  picker.hidden = true;
  const label = el('label', undefined, t('cmp.pick.label'));
  label.htmlFor = 'cmp-b-q';
  const input = el('input');
  input.type = 'search';
  input.id = 'cmp-b-q';
  input.autocomplete = 'off';
  input.placeholder = 'QU0109';
  const hint = el('p', 'cmp-hint mono', t('cmp.pick.hint'));
  hint.id = 'cmp-b-hint';
  input.setAttribute('aria-describedby', 'cmp-b-hint');
  const picks = el('ul', 'cmp-picks');
  picks.setAttribute('aria-label', t('cmp.pick.label'));
  picker.append(label, input, hint, picks);

  const status = el('p', 'cmp-status mono');
  status.setAttribute('role', 'status');
  const out = el('div', 'cmp-out');
  const src = el('p', 'cmp-src mono');
  root.append(h, head, vs, segBox, picker, status, out, src);
  host.append(root);

  let token = 0;

  const emit = (): void => {
    if (!state.a) return;
    const b = state.mode === 'chance' ? null : state.b;
    if (state.mode !== 'chance' && !b) return;
    document.dispatchEvent(
      new CustomEvent('chiqaq:compare', { detail: { a: { id: keyOf(state.a), cords: state.a.cords }, b: b ? { id: keyOf(b), cords: b.cords } : null } }),
    );
  };

  const render = (): void => {
    out.replaceChildren();
    const a = state.a;
    modeBtns.forEach((b, m) => b.setAttribute('aria-pressed', String(state.mode === m)));
    segBtns.forEach((b, s) => b.setAttribute('aria-pressed', String(state.seg === s)));
    picker.hidden = state.mode !== 'other';
    segBox.hidden = state.mode === null;
    if (!a) return;
    if (state.mode === null) {
      status.textContent = t('cmp.choose', { id: keyOf(a) });
      return;
    }
    if (state.mode === 'chance') {
      status.textContent = '';
      out.append(chanceBlock(a, state.seg));
      return;
    }
    if (!state.b) {
      status.textContent = t('cmp.pick.prompt', { id: keyOf(a) });
      return;
    }
    status.textContent = '';
    out.append(table(a, state.b, state.seg), sharedBlock(a, state.b));
  };

  const fail = (): void => {
    out.replaceChildren();
    status.textContent = t('cmp.error');
  };

  const setMode = async (m: Mode): Promise<void> => {
    if (!state.a) return;
    const my = ++token;
    state.mode = m;
    state.b = null;
    if (m === 'model') {
      status.textContent = t('cmp.loading');
      const doc = await loadDoc(BASE, MODEL_KEY);
      if (my !== token) return;
      if (!doc) return fail();
      state.b = doc;
    }
    render();
    if (m === 'other') input.focus();
    emit();
  };

  const choose = async (key: string): Promise<void> => {
    if (!state.a) return;
    const my = ++token;
    status.textContent = t('cmp.loading');
    const doc = await loadDoc(BASE, key);
    if (my !== token) return;
    if (!doc) return fail();
    state.b = doc;
    render();
    emit();
  };

  let index: CompareIndex | null = null;
  const renderPicks = async (): Promise<void> => {
    picks.replaceChildren();
    const q = input.value.trim();
    if (!q) return;
    index ??= await loadCompareIndex(BASE);
    if (!index) return fail();
    if (q !== input.value.trim()) return;
    const found = findKhipus(index, q, 8).filter((e) => !state.a || keyOf(e) !== keyOf(state.a));
    if (!found.length) {
      picks.append(el('li', 'cmp-none', t('cmp.pick.none', { q })));
      return;
    }
    found.forEach((e) => {
      const li = el('li');
      const b = el('button', 'btn cmp-pick', t('cmp.pick.opt', { key: keyOf(e), s1: statusText(e.S1.status), s2: statusText(e.S2.status) }));
      b.type = 'button';
      b.dataset.id = keyOf(e);
      b.addEventListener('click', () => void choose(keyOf(e)));
      li.append(b);
      picks.append(li);
    });
  };
  input.addEventListener('input', () => void renderPicks());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      const first = picks.querySelector<HTMLButtonElement>('.cmp-pick');
      if (first) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  picks.addEventListener('keydown', (e) => {
    const cur = document.activeElement;
    if (!(cur instanceof HTMLButtonElement) || !cur.classList.contains('cmp-pick')) return;
    const all = [...picks.querySelectorAll<HTMLButtonElement>('.cmp-pick')];
    const i = all.indexOf(cur);
    if (e.key === 'ArrowDown' && all[i + 1]) {
      e.preventDefault();
      all[i + 1].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      (all[i - 1] ?? input).focus();
    }
  });

  modeBtns.forEach((b, m) => b.addEventListener('click', () => void setMode(m)));
  segBtns.forEach((b, s) =>
    b.addEventListener('click', () => {
      state.seg = s;
      render();
    }),
  );
  change.addEventListener('click', () => document.getElementById('ask-q')?.focus());

  pickHandler = (key: string): void => {
    const my = ++token;
    root.hidden = false;
    status.textContent = t('cmp.loading');
    void loadDoc(BASE, key).then(async (doc) => {
      if (my !== token) return;
      if (!doc) {
        root.hidden = false;
        return fail();
      }
      state.a = doc;
      state.mode = null;
      state.b = null;
      aId.textContent = keyOf(doc);
      input.value = '';
      picks.replaceChildren();
      src.textContent = '';
      const idx = await loadCompareIndex(BASE);
      if (my !== token) return;
      if (idx) src.textContent = t('cmp.source', { source: idx.source });
      render();
      h.focus();
      root.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  };
}
