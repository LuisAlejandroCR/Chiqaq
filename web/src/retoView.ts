// retoView.ts: "Challenge 1" block above chapter 0, in three columns (journey rail, tabs History / How is it read? / Sources,
// and the "Complete the khipu" panel) that collapse to one column on a phone. The panel reuses KhipuCanvas on the real QU1001
// cords; every control is a native button (keyboard, screen reader, 44 px), and the canvas drag is only a shortcut.
import type { Corpus, KhipuView } from './types';
import { buildGuide, guideFigure, wave } from './guide';
import { KhipuCanvas } from './khipuCanvas';
import { SECTION_IDS, digit, focusAfterStep, initialState, move, slots, step, stepForSection, totals, verify } from './reto';
import type { RetoState, Side } from './reto';
import { CORPUS_REF, DECIMAL_REF, TIMELINE } from './timeline';
import { buildStepper } from './onboardingCards';
import type { Reference } from './timeline';
import { getLang, t } from './i18n';
import type { Key } from './i18n';
import { el, fmt, reduced, svg } from './util';

const ICON = { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' };

function icon(paths: string[], cls?: string): SVGSVGElement {
  const s = svg('svg', cls ? { ...ICON, class: cls } : ICON);
  for (const d of paths) s.append(svg('path', { d }));
  return s;
}
const PIN = ['M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z', 'M12 13.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z'];
const STAR = ['M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18', 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'];
const BULB = ['M9 18h6M10 21h4', 'M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.9V16h5v-.2c0-.8.4-1.5 1-1.9A6 6 0 0 0 12 3z'];
const CHECK = ['M5 12.5 10 17 19 7'];
const LIST = ['M8 6h12M8 12h12M8 18h12', 'M4 6h.01M4 12h.01M4 18h.01'];

/** Journey rail: the five steps of the page mapped to the chapters that exist. */
const STEPS: { key: string; href: string }[] = [
  { key: 'learn', href: '#reto-tabs' },
  { key: 'explore', href: '#ch0' },
  { key: 'solve', href: '#ch2' },
  { key: 'share', href: '#ch5' },
  { key: 'next', href: '#search' },
];

const SAFE = /^https:\/\//;

/** Text with *title* marks: the marked parts (titles of works, institutions) are set in italics and flagged as English. */
function richText(p: HTMLElement, text: string): HTMLElement {
  text.split('*').forEach((part, i) => {
    if (i % 2) {
      const it = el('i', undefined, part);
      it.lang = 'en';
      p.append(it);
    } else p.append(document.createTextNode(part));
  });
  return p;
}

function refLink(r: Reference): HTMLElement {
  const p = el('p', 'ref');
  p.append(el('span', 'ref-label', `${t('hist.source')}: `));
  if (r.href && SAFE.test(r.href)) {
    const a = el('a', undefined, r.cite);
    a.href = r.href;
    a.rel = 'noopener noreferrer';
    a.target = '_blank';
    p.append(a);
  } else p.append(document.createTextNode(r.cite));
  return p;
}

/** The journey rail: inline at the top of the challenge on small screens, a fixed left column on wide ones. It follows the
 *  scroll: the step of the section being read is marked as current, and the guide says one line about it. */
function buildRail(): HTMLElement {
  const rail = el('aside', 'reto-rail soft-card');
  rail.setAttribute('aria-label', t('journey.aria'));
  const head = el('div', 'rail-head');
  const badge = el('span', 'rail-step mono', t('reto.step', { i: 1, n: STEPS.length }));
  head.append(el('p', 'rail-kicker', t('reto.kicker')), badge);
  const h2 = el('h2', 'rail-title', t('reto.title'));
  h2.id = 'hr';
  const place = el('p', 'rail-place');
  place.append(icon(PIN), document.createTextNode(t('reto.place')));
  const nav = el('nav', 'journey');
  nav.setAttribute('aria-label', t('journey.aria'));
  const ol = el('ol');
  const links: HTMLAnchorElement[] = [];
  const marks: HTMLElement[] = [];
  STEPS.forEach((s, i) => {
    const li = el('li');
    const a = el('a');
    a.href = s.href;
    const n = el('span', 'jn mono', String(i + 1));
    n.setAttribute('aria-hidden', 'true');
    const txt = el('span', 'jt');
    const mark = el('span', 'sr-only', ` (${t('journey.current')})`);
    txt.append(el('b', undefined, t(`journey.${s.key}` as Key)), el('small', undefined, t(`journey.${s.key}.sub` as Key)));
    a.append(n, txt);
    li.append(a);
    ol.append(li);
    links.push(a);
    marks.push(mark);
  });
  nav.append(ol);
  const guide = el('div', 'rail-guide');
  const bubble = el('p', 'rail-bubble');
  const say = el('span', 'rail-say');
  const hello = el('b', 'rail-hello');
  bubble.append(hello, say);
  const girl = guideFigure('rail-girl');
  guide.append(bubble, girl);
  guide.dataset.extra = '';
  rail.append(head, h2, place, nav, guide);

  let current = -1;
  const setStep = (k: number): void => {
    if (k === current) return;
    current = k;
    links.forEach((a, i) => {
      if (i === k) {
        a.setAttribute('aria-current', 'step');
        a.querySelector('.jt')?.append(marks[i]);
      } else {
        a.removeAttribute('aria-current');
        marks[i].remove();
      }
      a.classList.toggle('done', i < k);
    });
    badge.textContent = t('reto.step', { i: k + 1, n: STEPS.length });
    hello.textContent = k === 0 ? t('railguide.hello') : t(`journey.${STEPS[k].key}` as Key);
    say.textContent = t(`railguide.s${k}` as Key);
    rail.dataset.step = String(k);
    wave(girl);
  };
  setStep(0);
  let raf = 0;
  const read = (): void => {
    raf = 0;
    const line = window.innerHeight * 0.4;
    let id = 'reto';
    for (const sid of SECTION_IDS) {
      const e = document.getElementById(sid);
      if (e && e.getBoundingClientRect().top <= line) id = sid;
    }
    setStep(stepForSection(id));
  };
  window.addEventListener('scroll', () => {
    if (!raf) raf = requestAnimationFrame(read);
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (!raf) raf = requestAnimationFrame(read);
  });
  return rail;
}

/** Drawing of one real cord with its knots at the Locke levels (inline SVG, colors from the theme). */
function lockeFigure(view: KhipuView): HTMLElement | null {
  const cord = view.cords.find((c) => c.order === 13);
  if (!cord || cord.value === null) return null;
  const v = cord.value;
  const h = digit(v, 100);
  const tn = digit(v, 10);
  const fig = el('figure', 'locke-fig');
  const W = 220;
  const H = 230;
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': t('read.svg', { n: cord.order, h, t: tn, v: fmt(v) }) });
  s.append(svg('line', { x1: 8, y1: 14, x2: 132, y2: 14, class: 'lf-primary' }));
  const x = 60;
  const top = 14;
  const len = 200;
  s.append(svg('line', { x1: x, y1: top, x2: x, y2: top + len, class: 'lf-cord' }));
  const levels: [Key, number][] = [
    ['read.lv.th', 0.2],
    ['read.lv.h', 0.4],
    ['read.lv.t', 0.58],
    ['read.lv.u', 0.78],
  ];
  for (const [k, f] of levels) {
    const y = top + len * f;
    s.append(svg('line', { x1: x + 14, y1: y, x2: 150, y2: y, class: 'lf-guide' }));
    const lab = svg('text', { x: 154, y: y + 4, class: 'lf-label' });
    lab.textContent = t(k);
    s.append(lab);
  }
  const knots = (count: number, f: number): void => {
    const y0 = top + len * f - ((count - 1) * 9) / 2;
    for (let k = 0; k < count; k++) s.append(svg('circle', { cx: x, cy: y0 + k * 9, r: 4.2, class: 'lf-knot' }));
  };
  knots(h, 0.4);
  knots(tn, 0.58);
  fig.append(s);
  fig.append(el('figcaption', undefined, t('read.example', { n: cord.order, v: fmt(v), h, t: tn })));
  return fig;
}

function extLink(text: string, href: string): HTMLAnchorElement {
  const a = el('a', 'more', text);
  a.href = href;
  a.rel = 'noopener noreferrer';
  a.target = '_blank';
  return a;
}

/** A one-line source under a card, behind a "Source" disclosure so the card stays short. */
function sourceFold(r: Reference | HTMLElement): HTMLElement {
  const d = el('details', 'card-src');
  d.append(el('summary', undefined, t('onboard.src')), r instanceof HTMLElement ? r : refLink(r));
  return d;
}

function orgCite(): HTMLElement {
  const p = el('p', 'org-cite', t('onboard.cite'));
  p.dataset.cite = 'org-2026-11-28';
  return p;
}

function cardOf(...kids: HTMLElement[]): HTMLElement {
  const c = el('div');
  c.append(...kids);
  return c;
}

function historyPanel(state: RetoState | null): HTMLElement {
  const box = el('div');
  const lang = getLang();
  const cards: HTMLElement[] = [];
  const more = el('p', 'more-row');
  more.dataset.extra = '';
  more.append(extLink(t('hist.more'), lang === 'es' ? 'https://es.wikipedia.org/wiki/Quipu' : 'https://en.wikipedia.org/wiki/Quipu'));
  cards.push(cardOf(el('p', undefined, t('hist.p1')), more));
  const today = TIMELINE[TIMELINE.length - 1];
  if (today) cards.push(cardOf(el('p', undefined, today.text[lang])));
  if (state) cards.push(cardOf(el('p', undefined, t('hist.c.model', { l: fmt(state.targetL), r: fmt(state.targetR) }))));
  box.append(buildStepper(cards).root);
  // the milestones with every one of their references stay one gesture away
  const det = el('details', 'tl-details');
  det.append(el('summary', undefined, t('hist.timeline')));
  if (state) det.append(el('p', 'callout', t('hist.model', { l: fmt(state.targetL), r: fmt(state.targetR) })));
  const ol = el('ol', 'timeline');
  for (const m of TIMELINE) {
    const li = el('li');
    const extra = m.model && state ? ' ' + m.model[lang].replace('{l}', fmt(state.targetL)).replace('{r}', fmt(state.targetR)) : '';
    li.append(el('p', 'tl-year mono', m.year[lang]), richText(el('p', 'tl-text'), m.text[lang] + extra));
    for (const r of m.refs) li.append(refLink(r));
    ol.append(li);
  }
  const corpus = el('li', 'tl-corpus');
  corpus.append(el('p', 'tl-text', t('hist.corpus')), refLink(CORPUS_REF));
  ol.append(corpus);
  det.append(ol);
  box.append(det);
  return box;
}

function readPanel(view: KhipuView): HTMLElement {
  const box = el('div');
  const cards: HTMLElement[] = [];
  cards.push(cardOf(el('p', undefined, t('read.p1')), sourceFold(DECIMAL_REF)));
  cards.push(cardOf(el('p', undefined, t('read.single'))));
  const kinds = el('ul', 'knot-list');
  for (const k of ['read.long', 'read.eight'] as Key[]) kinds.append(el('li', undefined, t(k)));
  const guide = el('p', 'more-row');
  guide.append(document.createTextNode(t('read.moreIn')), extLink(t('read.more'), 'https://www.khipufieldguide.com/guidebook/KhipuSigns.html'));
  cards.push(cardOf(kinds, sourceFold(guide)));
  const fig = lockeFigure(view);
  if (fig) cards.push(cardOf(fig));
  cards.push(cardOf(el('p', undefined, t('read.blocks'))));
  const ideas = el('ul', 'knot-list');
  for (const k of ['read.left', 'read.group', 'read.order'] as Key[]) ideas.append(el('li', undefined, t(k)));
  cards.push(cardOf(ideas, orgCite()));
  cards.push(cardOf(el('p', undefined, `${t('read.stepsIntro')} ${t('read.steps')}`), orgCite()));
  box.append(buildStepper(cards).root);
  // "empty is not zero" stays out of the card sequence (its text is unchanged): it sits in a closed note under the cards
  const note = el('details', 'card-src read-note');
  note.append(el('summary', undefined, t('read.emptyNote')), el('p', undefined, t('read.empty')));
  box.append(note);
  return box;
}

function sourcesPanel(): HTMLElement {
  const box = el('div');
  const h3 = el('h3', 'tab-title');
  h3.append(icon(LIST), document.createTextNode(t('tab.sources')));
  box.append(h3, el('p', undefined, t('src.lede')));
  const ol = el('ol', 'sources');
  const seen = new Set<string>();
  for (const r of [...TIMELINE.flatMap((m) => m.refs), CORPUS_REF]) {
    if (seen.has(r.cite)) continue;
    seen.add(r.cite);
    const li = el('li');
    if (r.href) {
      const a = el('a', undefined, r.cite);
      a.href = r.href;
      a.rel = 'noopener noreferrer';
      a.target = '_blank';
      li.append(a);
    } else li.append(document.createTextNode(r.cite));
    ol.append(li);
  }
  box.append(ol);
  return box;
}

/** WAI-ARIA tabs: roving tabindex, arrows / Home / End move and activate. */
function buildTabs(view: KhipuView, state: RetoState | null): HTMLElement {
  const main = el('div', 'reto-main soft-card');
  main.id = 'reto-tabs';
  const list = el('div', 'tabs');
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', t('tabs.aria'));
  const defs: [Key, () => HTMLElement][] = [
    ['tab.history', () => historyPanel(state)],
    ['tab.read', () => readPanel(view)],
    ['tab.sources', () => sourcesPanel()],
  ];
  const tabs: HTMLButtonElement[] = [];
  const panels: HTMLElement[] = [];
  defs.forEach(([k, make], i) => {
    const b = el('button', 'tab', t(k));
    b.type = 'button';
    b.id = `reto-tab-${i}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', `reto-panel-${i}`);
    const p = el('div', 'tabpanel');
    p.id = `reto-panel-${i}`;
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-labelledby', b.id);
    p.tabIndex = 0;
    p.append(make());
    tabs.push(b);
    panels.push(p);
  });
  const select = (i: number, focus: boolean): void => {
    tabs.forEach((b, k) => {
      b.setAttribute('aria-selected', String(k === i));
      b.tabIndex = k === i ? 0 : -1;
      panels[k].hidden = k !== i;
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => select(i, false));
    b.addEventListener('keydown', (e) => {
      const n = tabs.length;
      let j = -1;
      if (e.key === 'ArrowRight') j = (i + 1) % n;
      else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j >= 0) {
        e.preventDefault();
        select(j, true);
      }
    });
  });
  const skip = el('a', 'expert-skip', t('onboard.skip'));
  skip.href = '#ch3';
  skip.dataset.expertSkip = '';
  list.append(...tabs);
  main.append(skip, list, ...panels);
  select(0, false);
  return main;
}

/** A view with only the block cords (residual 22-24 left out), whose values the challenge changes. */
function challengeView(view: KhipuView, s: RetoState): KhipuView {
  const cords = s.cords.map((c) => {
    const src = view.cords.find((x) => x.order === c.order)!;
    return { ...src, value: c.value };
  });
  return { ...view, cords, groups: [], null: null, score: null };
}

function buildPuzzle(view: KhipuView): HTMLElement {
  const box = el('div', 'reto-panel soft-card');
  box.setAttribute('aria-labelledby', 'pz-h');
  box.setAttribute('role', 'region');
  const head = el('div', 'pz-head');
  const h3 = el('h3', 'pz-title');
  h3.id = 'pz-h';
  h3.append(icon(STAR), document.createTextNode(t('puzzle.title')));
  const about = el('details', 'pz-about');
  const sum = el('summary');
  sum.setAttribute('aria-label', t('puzzle.about'));
  sum.append(icon(['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5', 'M12 7.5h.01']));
  about.append(sum, el('p', undefined, t('puzzle.aboutText')));
  head.append(h3, about);
  box.append(head);

  const s = initialState(view);
  if (!s) {
    box.append(el('p', 'errbox', t('puzzle.missing')));
    return box;
  }
  let state: RetoState = s;
  box.append(el('p', 'pz-goal', t('puzzle.goal', { l: fmt(state.targetL), r: fmt(state.targetR) })));

  const totalsRow = el('div', 'pz-totals');
  const mkTotal = (label: string, target: number): { wrap: HTMLElement; num: HTMLElement } => {
    const wrap = el('div', 'pz-total');
    const num = el('b', 'num');
    wrap.append(el('span', undefined, label), num, el('small', 'mono', t('puzzle.target', { v: fmt(target) })));
    return { wrap, num };
  };
  const tl = mkTotal(t('puzzle.left'), state.targetL);
  const tr = mkTotal(t('puzzle.right'), state.targetR);
  totalsRow.append(tl.wrap, tr.wrap);
  box.append(totalsRow);

  const stage = el('div', 'pz-stage');
  box.append(stage);
  const cv = challengeView(view, state);
  const kc = new KhipuCanvas(stage, cv, { height: 300, label: t('puzzle.canvas'), cordWidth: 3, minCell: 11, extraBottom: 50 });
  const divider = el('div', 'pz-divider');
  divider.setAttribute('aria-hidden', 'true');
  kc.track.append(divider);
  const chips = new Map<number, HTMLElement>();
  state.cords.forEach((c, i) => {
    if (!c.movable && !c.editable) return;
    const chip = el('span', `pz-chip mono${c.movable ? ' move' : ''}`, String(c.order));
    chip.setAttribute('aria-hidden', 'true');
    kc.track.append(chip);
    chips.set(i, chip);
  });
  let dividerX = 0;
  const place = (): void => {
    const { nLeft } = slots(state);
    dividerX = (kc.slotX(nLeft - 1) + kc.slotX(nLeft)) / 2;
    divider.style.left = `${dividerX}px`;
    divider.style.height = `${kc.height}px`;
    chips.forEach((chip, i) => {
      chip.style.left = `${kc.finalX(i, false)}px`;
      chip.style.top = `${kc.height + (state.cords[i].movable ? 2 : 24)}px`;
    });
  };
  kc.onLayout = place;

  const hint = el('p', 'pz-hint');
  hint.append(icon(BULB), document.createTextNode(t('puzzle.hint')));
  box.append(hint);

  const controls = el('ul', 'pz-controls');
  controls.setAttribute('aria-label', t('puzzle.controls'));
  box.append(controls);
  const result = el('p', 'pz-result');
  result.setAttribute('role', 'status');
  const live = el('p', 'sr-only');
  live.setAttribute('aria-live', 'polite');
  const actions = el('div', 'pz-actions');
  const verifyBtn = el('button', 'btn-primary');
  verifyBtn.type = 'button';
  verifyBtn.append(icon(CHECK), document.createTextNode(t('puzzle.verify')));
  const resetBtn = el('button', 'btn-quiet', t('puzzle.reset'));
  resetBtn.type = 'button';
  actions.append(verifyBtn, resetBtn);
  box.append(actions, result, live);

  const sideName = (sd: Side): string => t(sd === 'L' ? 'puzzle.sideL' : 'puzzle.sideR');
  const other = (sd: Side): Side => (sd === 'L' ? 'R' : 'L');

  const sync = (animate: boolean): void => {
    state.cords.forEach((c, i) => (cv.cords[i].value = c.value));
    kc.setOrder(slots(state).slotOf, animate ? 600 : 0);
    kc.refreshLabels();
    place();
    const tt = totals(state);
    tl.num.textContent = fmt(tt.left);
    tr.num.textContent = fmt(tt.right);
    tl.wrap.classList.toggle('ok', tt.left === state.targetL);
    tr.wrap.classList.toggle('ok', tt.right === state.targetR);
    renderControls();
  };

  const doMove = (order: number): void => {
    if (!move(state, order)) {
      live.textContent = t('puzzle.fixed', { n: order });
      return;
    }
    const c = state.cords.find((x) => x.order === order)!;
    result.textContent = '';
    sync(!reduced());
    const tt = totals(state);
    live.textContent = `${t('puzzle.moved', { n: order, side: sideName(c.side) })} ${t('puzzle.totals', { l: fmt(tt.left), r: fmt(tt.right) })}`;
  };

  const doStep = (order: number, place: 100 | 10, sign: '+' | '-'): void => {
    const delta = sign === '+' ? place : -place;
    if (!step(state, order, delta)) return;
    result.textContent = '';
    sync(false);
    const c = state.cords.find((x) => x.order === order)!;
    const tt = totals(state);
    live.textContent = `${t('puzzle.knots', { n: order, v: c.value === null ? t('puzzle.untied') : fmt(c.value) })}. ${t('puzzle.totals', { l: fmt(tt.left), r: fmt(tt.right) })}`;
    controls.querySelector<HTMLButtonElement>(`[data-k="${order}-${place}${focusAfterStep(c.value, place, sign)}"]`)?.focus();
  };

  function renderControls(): void {
    controls.replaceChildren();
    for (const c of state.cords) {
      if (!c.movable && !c.editable) continue;
      const li = el('li', 'pz-cord');
      const name = el('p', 'pz-name');
      name.append(el('b', undefined, t('puzzle.cord', { n: c.order })));
      if (c.movable) {
        name.append(document.createTextNode(` · ${c.value === null ? t('puzzle.untied') : fmt(c.value)} · ${t('puzzle.on', { side: sideName(c.side) })}`));
        const b = el('button', 'btn-soft', t('puzzle.moveShort', { side: sideName(other(c.side)) }));
        b.type = 'button';
        b.dataset.k = `m${c.order}`;
        b.setAttribute('aria-label', t('puzzle.moveTo', { n: c.order, side: sideName(other(c.side)) }));
        b.addEventListener('click', () => {
          doMove(c.order);
          controls.querySelector<HTMLButtonElement>(`[data-k="m${c.order}"]`)?.focus();
        });
        li.append(name, b, el('p', 'pz-sub', t('puzzle.dragHint')));
      } else {
        name.append(document.createTextNode(` · ${c.value === null ? t('puzzle.untied') : fmt(c.value)}`));
        li.append(name);
        const row = el('div', 'pz-steppers');
        for (const [place, label, pk] of [
          [100, t('puzzle.h'), t('puzzle.placeH')],
          [10, t('puzzle.t'), t('puzzle.placeT')],
        ] as [100 | 10, string, string][]) {
          const g = el('div', 'pz-step');
          g.setAttribute('role', 'group');
          g.setAttribute('aria-label', `${label} · ${t('puzzle.cord', { n: c.order })}`);
          const minus = el('button', 'btn-round', '−');
          minus.type = 'button';
          minus.dataset.k = `${c.order}-${place}-`;
          minus.setAttribute('aria-label', t('puzzle.remove', { place: pk, n: c.order }));
          minus.disabled = digit(c.value, place) === 0;
          const plus = el('button', 'btn-round', '+');
          plus.type = 'button';
          plus.dataset.k = `${c.order}-${place}+`;
          plus.setAttribute('aria-label', t('puzzle.add', { place: pk, n: c.order }));
          plus.disabled = digit(c.value, place) === 9;
          const out = el('span', 'pz-digit mono', `${label}: ${digit(c.value, place)}`);
          minus.addEventListener('click', () => doStep(c.order, place, '-'));
          plus.addEventListener('click', () => doStep(c.order, place, '+'));
          g.append(minus, out, plus);
          row.append(g);
        }
        li.append(row);
      }
      controls.append(li);
    }
  }

  verifyBtn.addEventListener('click', () => {
    const v = verify(state);
    const l = fmt(state.targetL);
    const r = fmt(state.targetR);
    result.className = `pz-result ${v.kind}`;
    if (v.kind === 'untied') result.textContent = t('puzzle.vUntied', { n: v.n });
    else if (v.kind === 'off') result.textContent = t('puzzle.vOff', { dl: fmt(v.dl), dr: fmt(v.dr) });
    else if (v.kind === 'real') result.textContent = t('puzzle.vReal', { l, r });
    else result.textContent = t('puzzle.vOther');
  });
  resetBtn.addEventListener('click', () => {
    const fresh = initialState(view);
    if (!fresh) return;
    state = fresh;
    result.textContent = '';
    result.className = 'pz-result';
    sync(false);
    live.textContent = t('puzzle.resetDone');
  });

  // pointer shortcut: drag a cord across the dashed line (the button does the same for keyboard and screen readers)
  let dragI = -1;
  const localX = (e: PointerEvent): number => e.clientX - kc.canvas.getBoundingClientRect().left;
  const nearest = (x: number): number => {
    let best = -1;
    let bd = kc.cellWidth * 0.8;
    state.cords.forEach((_, i) => {
      const d = Math.abs(kc.anchorX(i) - x);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  kc.canvas.addEventListener('pointerdown', (e) => {
    dragI = nearest(localX(e));
  });
  const end = (e: PointerEvent): void => {
    if (dragI < 0) return;
    const c = state.cords[dragI];
    dragI = -1;
    const x = localX(e);
    const crossed = c.side === 'L' ? x > dividerX + kc.cellWidth / 2 : x < dividerX - kc.cellWidth / 2;
    if (crossed) doMove(c.order);
  };
  kc.canvas.addEventListener('pointerup', end);
  kc.canvas.addEventListener('pointercancel', () => (dragI = -1));

  sync(false);
  return box;
}

export function buildReto(host: HTMLElement, view: KhipuView | null, corpus: Corpus | null): void {
  host.setAttribute('aria-labelledby', 'hr');
  const grid = el('div', 'reto-grid');
  const state = view ? initialState(view) : null;
  grid.append(buildRail());
  if (view) {
    const center = el('div', 'reto-center');
    const gd = buildGuide(corpus);
    gd.dataset.extra = '';
    center.append(gd, buildTabs(view, state));
    grid.append(center, buildPuzzle(view));
  } else {
    grid.append(el('p', 'errbox', t('puzzle.missing')));
  }
  host.append(grid);
}
