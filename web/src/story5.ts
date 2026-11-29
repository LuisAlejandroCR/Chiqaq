// story5.ts: scene 5 ("Go on", what it means and how it was computed), the last scene of the storytelling. A switch with two modes:
// "What it means" (the whole approved reading, the closest khipu that is not a finding, four open problems with their source "i",
// three calls to action and the open-code line) and "How it was computed" (the data path with its records, the four equal weights,
// the findings, the Colab chip, the glossary by topics and the bibliography, both folded). Figures come from corpus.json, methodCore.ts and the PREREGISTRO.md
// stamp. It also keeps the shared rail on step 5 (the guide's own line and hints) while the scene is in view. Since the old page was
// retired (29-nov) it holds the folded digitization priority table (#story5-digitize) and the glossary (#story5-glossary): four
// topics with a search over the 27 terms (round 2); #g-<key> opens its topic and marks the card for 2 s. Links to #story5-math,
// #story5-digitize and #story5-glossary switch to their mode and open their block before scrolling.
import type { Corpus, KhipuView } from './types';
import { el } from './util';
import { fixed, fmtInt, getLang, t } from './i18n';
import type { Key } from './i18n';
import { hintGuide, panel } from './story';
import { BOUNDS, CONTROL, DOI, OKR_MISSING, closestParts, doiUrl, pct, preregUrl } from './methodCore';
import { getJson } from './methodDom';
import { COLAB_ENABLED, COLAB_URL, IPYNB_URL } from './colab';
import { GLOSSARY, linksFor } from './glossary';
import type { Term } from './glossary';
import { BIBLIO, BIB_GROUPS, citeOf } from './bibliography';
import { buildDigitizeBlock } from './digitize';
import { GL_TOPICS, GL_TOPIC_KEYS, MODES, WEIGHTS, exploreHref, glMatch, pipeline, scene5Active, topicOf, weightPct } from './story5Model';
import type { GlTopic, Mode5 } from './story5Model';

const k = (s: string): Key => s as Key;
const BASE = import.meta.env.BASE_URL;
// the positive control's p (QU1001 against its own shuffles, S1) is read from data/QU1001.S1.json, the view method.ts also reads
const POSITIVE_PATH = 'data/QU1001.S1.json';

function link(text: string, href: string): HTMLAnchorElement {
  const a = el('a', undefined, text);
  a.href = href;
  if (/^https?:/.test(href) || href.endsWith('.json')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  return a;
}

const jsonLink = (): HTMLAnchorElement => link('corpus.json', `${BASE}data/corpus.json`);
const preLink = (label: string, anchor: string): HTMLAnchorElement => link(label, preregUrl(anchor));

/** Text with {slots} filled by nodes (links) or strings. */
function fill(tag: 'p' | 'span', cls: string, text: string, slots: Record<string, Node | string>): HTMLElement {
  const p = el(tag, cls);
  for (const part of text.split(/(\{\w+\})/)) {
    const m = /^\{(\w+)\}$/.exec(part);
    if (m && m[1] in slots) {
      const v = slots[m[1]];
      p.append(typeof v === 'string' ? document.createTextNode(v) : v);
    } else if (part) p.append(document.createTextNode(part));
  }
  return p;
}

let noteId = 0;
/** A source "i": a 22 px circle in a 44 px touch area (aria-expanded) that opens one short note with its links. */
function sourceI(note: HTMLElement): HTMLButtonElement {
  note.id = `story5-note-${++noteId}`;
  const b = el('button', 'story-src story-src-i');
  b.type = 'button';
  b.setAttribute('aria-label', t(k('story5.src.aria')));
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', note.id);
  const dot = el('span', undefined, 'i');
  dot.setAttribute('aria-hidden', 'true');
  b.append(dot);
  note.hidden = true;
  b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    note.hidden = !open;
  });
  return b;
}

/** A card with its source "i" at the top right and its note under the content. */
function card(cls: string, body: Node[], note: HTMLElement): HTMLElement {
  const c = el('div', `story5-card ${cls}`);
  c.append(...body, sourceI(note), note);
  return c;
}

export function buildScene5(host: HTMLElement, corpus: Corpus | null): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  host.setAttribute('aria-label', t(k('story5.aria')));
  // the last scene of the frame: scene 4 (built on its own) goes after scene 3, so it lands before this one
  const frame = document.getElementById('scene-1')?.closest('.story-frame');
  if (frame) frame.append(host);
  else (document.getElementById('scene-4') ?? document.getElementById('scene-3'))?.after(host);
  const stamp = __PREREG__;
  const e = CONTROL.erratum;
  const lim = pct(CONTROL.limit, 0);
  const s1 = pct(e.s1.rate);
  const s2 = pct(e.s2.rate);
  const n = corpus ? fmtInt(corpus.records) : '';

  // ---- the switch ----
  const sw = el('div', 'story5-switch');
  sw.setAttribute('role', 'group');
  sw.setAttribute('aria-label', t(k('story5.modes.aria')));
  const modeBtns = MODES.map((m, i) => {
    const b = el('button', 'story-level story5-mode');
    b.type = 'button';
    b.dataset.story5Mode = m;
    b.setAttribute('aria-pressed', String(m === 'meaning'));
    const num = el('span', 'story5-mode-n', `${i + 1} · `);
    num.setAttribute('aria-hidden', 'true');
    b.append(num, document.createTextNode(t(k(`story5.mode.${m}`))));
    sw.append(b);
    return b;
  });

  const panels = el('div', 'story-panels');
  const play = panel('play', t(k('story5.play.meaning')));
  const mean = panel('meaning', t(k('story5.mean.meaning')));
  panels.append(play, mean);
  const blocks: Record<Mode5, HTMLElement[]> = { meaning: [], math: [] };
  const block = (m: Mode5, p: HTMLElement): HTMLElement => {
    const b = el('div', 'story5-block');
    b.dataset.story5Block = m;
    b.append(el('h2', 'story-tag', t(k(`story5.${p === play ? 'play' : 'mean'}.${m}`))));
    p.append(b);
    blocks[m].push(b);
    return b;
  };

  // ==== mode 1 · what it means ====
  const m1play = block('meaning', play);
  m1play.append(el('p', 'story-reading story5-reading', t('cover.answer')));
  if (corpus) {
    const cp = closestParts(corpus.lowest_p);
    const near = el('div', 'story5-near');
    near.dataset.storyNearest = '';
    near.append(
      el('p', 'story5-near-text', t(k('story5.nearest'), { id: cp.id, p: cp.p, pbh: cp.pbh })),
    );
    const note = fill('p', 'story-src-note', t(k('story5.nearest.note')), { seg: cp.seg, json: jsonLink() });
    near.append(sourceI(note), note);
    m1play.append(near);
  } else m1play.append(el('p', 'story-nodata', t(k('story5.nodata'))));

  const cta = el('div', 'story5-cta');
  cta.setAttribute('role', 'group');
  cta.setAttribute('aria-label', t(k('story5.cta.aria')));
  const go = (key: 'explore' | 'reproduce' | 'digitize', href: string, ghost: boolean): HTMLAnchorElement => {
    const a = el('a', `story5-go${ghost ? ' story5-go--ghost' : ''}`, t(k(`story5.cta.${key}`)));
    a.href = href;
    a.dataset.cta = key;
    cta.append(a);
    return a;
  };
  // scene 4 (Compare) is built before this one: when it is on the page the link names it, so the href says where the click goes
  const explore = go('explore', exploreHref(!!document.getElementById('scene-4')), false);
  explore.addEventListener('click', (ev) => {
    const s4 = document.getElementById('scene-4');
    if (!s4) return;
    ev.preventDefault();
    s4.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });
  go('reproduce', '#story5-math', true);
  go('digitize', '#story5-digitize', true);
  m1play.append(cta, el('p', 'story5-open', t(k('story5.open'))));

  const m1mean = block('meaning', mean);
  const todos = el('ul', 'story5-todos');
  const todo = (key: string, line: string, note: HTMLElement): void => {
    const li = el('li', 'story5-todo');
    li.dataset.todo = key;
    li.append(el('p', 'story5-todo-text', line), sourceI(note), note);
    todos.append(li);
  };
  todo('rule', t(k('story5.todo.rule'), { s1, s2, lim }),
    fill('p', 'story-src-note', t(k('story5.todo.rule.note'), { s1, s2, lim }), { link: preLink('PREREGISTRO.md · Erratum 1', 'erratum-1') }));
  todo('new', t(k('story5.todo.new')),
    fill('p', 'story-src-note', t(k('story5.todo.new.note')), { link: preLink(t('m.src.a3c'), 'amendment-3-c') }));
  todo('data', t(k('story5.todo.data'), { n: fmtInt(OKR_MISSING) }),
    fill('p', 'story-src-note', t(k('story5.todo.data.note'), { n: fmtInt(OKR_MISSING) }), {
      audit: preLink(t('m.src.a3b'), 'amendment-3-b'),
      link: preLink(t('m.src.a3d'), 'amendment-3-d'),
      doi: link(`OKR · DOI ${DOI.okr}`, doiUrl(DOI.okr)),
    }));
  // the positive control's p arrives with its view; until then (or without it) the line shows a dash
  const selfLine = (p: string): string => t(k('story5.todo.self'), { p });
  const selfNote = (p: string): HTMLElement =>
    fill('p', 'story-src-note', t(k('story5.todo.self.note'), { p }), {
      link: preLink(t('m.src.a3c'), 'amendment-3-c'),
      json: link('QU1001.S1.json', `${BASE}${POSITIVE_PATH}`),
    });
  todo('self', selfLine('–'), selfNote('–'));
  const selfLi = todos.lastElementChild as HTMLElement;
  void getJson<KhipuView>(POSITIVE_PATH).then((v) => {
    const p = v?.null?.p;
    if (typeof p !== 'number') return;
    const pp = fixed(p, 2);
    const line = selfLi.querySelector('.story5-todo-text');
    if (line) line.textContent = selfLine(pp);
    const old = selfLi.querySelector<HTMLElement>('.story-src-note');
    // filled in place: the source "i" keeps its hold on this note (aria-controls and its click)
    if (old) old.replaceChildren(...selfNote(pp).childNodes);
  });
  const digitize = buildDigitizeBlock();
  m1mean.append(todos, digitize);

  // ==== mode 2 · how it was computed ====
  const m2play = block('math', play);
  m2play.id = 'story5-math';
  if (corpus) {
    const pipe = el('ol', 'story5-pipe');
    pipe.dataset.pipeline = '';
    pipe.setAttribute('aria-label', t(k('story5.pipe.aria')));
    for (const st of pipeline(corpus, stamp.hash, fixed, fmtInt)) {
      const li = el('li');
      li.dataset.step = st.key;
      const rec = st.key === 'rule' && !st.record.h ? t('prereg.unavailable') : t(k(`story5.pipe.${st.key}.r`), st.record);
      li.append(el('b', undefined, t(k(`story5.pipe.${st.key}`), st.record)), el('small', 'story5-rec mono', rec));
      pipe.append(li);
    }
    const commitHref = __REPO__ && stamp.hash ? `${__REPO__}/commit/${stamp.hash}` : `${BASE}PREREGISTRO.html`;
    const note = fill('p', 'story-src-note', t(k('story5.pipe.note')), { json: jsonLink(), prereg: link('PREREGISTRO.md', commitHref) });
    m2play.append(card('story5-pipebox', [pipe], note));
  } else m2play.append(el('p', 'story-nodata', t(k('story5.nodata'))));

  const chip = el('div', 'story5-colab');
  chip.dataset.storyColab = '';
  if (COLAB_ENABLED) {
    chip.append(link(t(k('story5.colab.run')), COLAB_URL), document.createTextNode(' · '), link('.ipynb', IPYNB_URL));
  } else {
    chip.append(el('b', undefined, t(k('story5.colab'))), el('span', undefined, t(k('story5.colab.off'))));
  }
  m2play.append(chip);

  const m2mean = block('math', mean);
  const ws = el('div', 'story5-weights');
  ws.setAttribute('role', 'group');
  ws.setAttribute('aria-label', t(k('story5.w.aria')));
  const w = weightPct();
  for (const key of WEIGHTS) {
    const row = el('div', 'story5-weight');
    row.dataset.weight = key;
    const bar = el('span', 'story5-weight-bar');
    bar.setAttribute('aria-hidden', 'true');
    const fillBar = el('span');
    fillBar.style.width = `${w}%`;
    bar.append(fillBar);
    row.append(el('span', 'story5-weight-name', t(k(`story5.w.${key}`))), bar, el('b', 'mono', `${fmtInt(w)} %`));
    ws.append(row);
  }
  const wNote = fill('p', 'story-src-note', t(k('story5.w.note')), { link: preLink(t('m.src.score'), 'section-6-score') });
  m2mean.append(card('story5-wbox', [ws, el('p', 'story5-wline', t(k('story5.w.line')))], wNote));

  const finds = el('div', 'story5-finds');
  const finding = (key: string, big: string, label: string, note: HTMLElement): void => {
    const c = card('story5-find', [el('b', 'story5-big', big), el('span', 'story5-find-l', label)], note);
    c.dataset.finding = key;
    finds.append(c);
  };
  const j = pct(BOUNDS.jeffreys, 3);
  const cp = pct(BOUNDS.clopper, 3);
  if (corpus) {
    finding('zero', t(k('story5.f.zero'), { n }), t(k('story5.f.zero.l')),
      fill('p', 'story-src-note', t(k('story5.f.zero.note')), { json: jsonLink(), link: preLink(t('m.src.a1'), 'amendment-1') }));
  }
  finding('bound', t(k('story5.f.bound'), { cp }), t(k('story5.f.bound.l'), { j }),
    fill('p', 'story-src-note', t(k('story5.f.bound.note'), { n, j, cp }), { link: preLink(t('m.src.a3a'), 'amendment-3-a') }));
  finding('control', t(k('story5.f.control'), { s1, s2 }), t(k('story5.f.control.l'), { lim }),
    fill('p', 'story-src-note', t(k('story5.f.control.note')), { link: preLink(t('m.src.e1'), 'erratum-1') }));
  if (corpus) {
    finding('global', t(k('story5.f.global'), { p: fixed(corpus.segmentations.S1.p_global, 1) }), t(k('story5.f.global.l')),
      fill('p', 'story-src-note', t(k('story5.f.global.note')), { json: jsonLink(), link: preLink(t('m.src.s6'), 'section-6') }));
  }
  m2mean.append(finds);

  const glossary = buildGlossary();
  const gl = glossary.box;
  m2mean.append(gl, buildBibliography());

  // ---- switching ----
  const setMode = (m: Mode5): void => {
    for (const b of modeBtns) b.setAttribute('aria-pressed', String(b.dataset.story5Mode === m));
    for (const mm of MODES) for (const b of blocks[mm]) b.hidden = mm !== m;
    play.setAttribute('aria-label', t(k(`story5.play.${m}`)));
    mean.setAttribute('aria-label', t(k(`story5.mean.${m}`)));
  };
  for (const b of modeBtns) b.addEventListener('click', () => setMode(b.dataset.story5Mode as Mode5));
  setMode('meaning');

  // ---- in-page links into this scene (its calls to action, scene 4's Colab chip, the glossary popovers, the footer) ----
  // captured before any other handler: the mode switches and the block opens first, so the scroll that follows finds it on screen
  const opens: Record<string, [Mode5, HTMLDetailsElement | null]> = {
    'story5-math': ['math', null],
    'story5-glossary': ['math', gl],
    'story5-digitize': ['meaning', digitize],
  };
  const reveal = (id: string): HTMLElement | null => {
    const hit = id.startsWith('g-') ? ['story5-glossary', opens['story5-glossary']] as const : id in opens ? [id, opens[id]] as const : null;
    if (!hit) return null;
    const [mode, box] = hit[1];
    setMode(mode);
    if (box) box.open = true;
    // a term opens its own topic (and clears the search); the glossary itself opens on every topic
    if (id.startsWith('g-')) glossary.show(topicOf(id.slice(2)) ?? 'all');
    else if (id === 'story5-glossary') glossary.show('all');
    return document.getElementById(id);
  };
  const goTo = (id: string, to: HTMLElement): void => {
    const card = id.startsWith('g-');
    to.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: card ? 'center' : 'start' });
    if (card) glossary.mark(to);
  };
  document.addEventListener(
    'click',
    (ev) => {
      const a = (ev.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      const id = a?.getAttribute('href')?.slice(1) ?? '';
      const to = id ? reveal(id) : null;
      if (!to || !a) return;
      // links of this scene and the footer scroll here; others (scene 4's chip) keep their own scroll, now with the block open
      if (a.closest('#scene-4')) return;
      ev.preventDefault();
      if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
      goTo(id, to);
    },
    true,
  );

  host.append(sw, panels);
  // a hash in the address (#g-<key>, #story5-glossary…): opened once the scene is on the page, so the card can be scrolled to
  if (location.hash) {
    const id = location.hash.slice(1);
    const to = reveal(id);
    if (to) requestAnimationFrame(() => goTo(id, to));
  }

  // ---- the rail follows the story ----
  const sync = scene5Rail(corpus);
  let queued = false;
  const onScroll = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync?.();
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
}

type GlShow = GlTopic | 'all';

/** A link of a glossary card: a scene of this page ("See in scene N") or an external source (its host, new tab). */
function glLink(href: string): HTMLAnchorElement {
  if (href.startsWith('#scene-')) {
    const a = el('a', 'story5-gl-link', t(k('story5.gl.scene'), { n: href.slice(7) }));
    a.href = href;
    return a;
  }
  const host = new URL(href).hostname.replace(/^www\./, '');
  const a = link(`${host.endsWith('wikipedia.org') ? 'Wikipedia' : host} ↗`, href);
  a.className = 'story5-gl-link';
  return a;
}

/** The glossary by topics (round 2): chips "All" + the four topics of the tour with their counters (aria-pressed), a search that
 *  looks in the 27 terms whatever the topic, "N of 27 terms" (polite), the cards (name, glossary.ts definition, links) grouped by
 *  topic, and "Back to the tour" under them. Folded and closed by default; `show` picks a topic, `mark` outlines a card for 2 s. */
function buildGlossary(): { box: HTMLDetailsElement; show: (tp: GlShow) => void; mark: (card: HTMLElement) => void } {
  const lang = getLang();
  const total = GLOSSARY.length;
  const box = el('details', 'story5-gloss') as HTMLDetailsElement;
  box.id = 'story5-glossary';
  box.dataset.storyGlossary = '';
  box.append(el('summary', undefined, t(k('story5.gloss'))));
  const body = el('div', 'story5-gl');

  const search = el('input', 'story5-gl-search') as HTMLInputElement;
  search.type = 'search';
  search.id = 'story5-gl-q';
  search.autocomplete = 'off';
  const label = el('label', 'story5-gl-label', t(k('story5.gl.search')));
  label.htmlFor = search.id;
  const chips = el('div', 'story5-gl-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', t(k('story5.gl.topics')));
  const chipBtns = (['all', ...GL_TOPICS] as GlShow[]).map((tp) => {
    const b = el('button', 'story-level story5-gl-chip');
    b.type = 'button';
    b.dataset.glChip = tp;
    const n = tp === 'all' ? total : GL_TOPIC_KEYS[tp].length;
    b.append(document.createTextNode(t(k(tp === 'all' ? 'story5.gl.all' : `story5.gl.t.${tp}`))), el('span', 'story5-gl-n mono', ` ${n}`));
    chips.append(b);
    return b;
  });
  const count = el('p', 'story5-gl-count');
  count.dataset.glCount = '';
  count.setAttribute('aria-live', 'polite');
  const none = el('p', 'story5-gl-none', t(k('story5.gl.none')));
  none.hidden = true;

  const groups = el('div', 'story5-gl-groups');
  groups.id = 'story5-gl-groups';
  search.setAttribute('aria-controls', groups.id);
  const cards: { term: Term; card: HTMLElement; topic: GlTopic }[] = [];
  const sections = GL_TOPICS.map((tp) => {
    const sec = el('section', 'story5-gl-group');
    sec.dataset.glTopic = tp;
    sec.append(el('h3', 'story5-gl-h', t(k(`story5.gl.t.${tp}`))));
    const dl = el('dl', 'story5-gl-cards');
    for (const key of GL_TOPIC_KEYS[tp]) {
      const term = GLOSSARY.find((g) => g.key === key);
      if (!term) continue;
      const card = el('div', 'story5-gl-card');
      card.id = `g-${key}`;
      const links = el('dd', 'story5-gl-links');
      for (const href of linksFor(term, lang)) links.append(glLink(href));
      card.append(el('dt', undefined, term.name[lang]), el('dd', 'story5-gl-def', term[lang]), links);
      dl.append(card);
      cards.push({ term, card, topic: tp });
    }
    sec.append(dl);
    groups.append(sec);
    return sec;
  });

  const back = el('button', 'story5-go story5-go--ghost story5-back', t(k('story5.back')));
  back.type = 'button';
  back.dataset.story5Back = '';
  back.addEventListener('click', () => {
    const rail = document.getElementById('story-rail');
    if (!rail) return;
    const frame = rail.closest('.story-frame') ?? rail;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: frame.getBoundingClientRect().top + window.scrollY, behavior: reduced ? 'auto' : 'smooth' });
    if (!rail.hasAttribute('tabindex')) rail.tabIndex = -1;
    rail.focus({ preventScroll: true });
  });

  let topic: GlShow = 'all';
  const apply = (): void => {
    const q = search.value;
    let n = 0;
    for (const c of cards) {
      // a query looks in the 27; without one, the chosen topic decides
      const on = q.trim() ? glMatch(c.term, q, lang) : topic === 'all' || c.topic === topic;
      c.card.hidden = !on;
      if (on) n++;
    }
    for (const sec of sections) sec.hidden = ![...sec.querySelectorAll<HTMLElement>('.story5-gl-card')].some((c) => !c.hidden);
    for (const b of chipBtns) b.setAttribute('aria-pressed', String(b.dataset.glChip === topic));
    count.textContent = t(k('story5.gl.count'), { n: String(n), total: String(total) });
    none.hidden = n > 0;
  };
  const show = (tp: GlShow): void => {
    topic = tp;
    search.value = '';
    apply();
  };
  for (const b of chipBtns) b.addEventListener('click', () => show(b.dataset.glChip as GlShow));
  search.addEventListener('input', apply);
  apply();

  let timer = 0;
  const mark = (card: HTMLElement): void => {
    for (const c of cards) c.card.removeAttribute('data-gl-hit');
    card.setAttribute('data-gl-hit', '');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => card.removeAttribute('data-gl-hit'), 2000);
  };

  const tools = el('div', 'story5-gl-tools');
  tools.append(label, search);
  body.append(tools, chips, count, none, groups, back);
  box.append(body);
  return { box, show, mark };
}

/** The folded bibliography (round 2): every source the page names, grouped (model, history, data, method), each with its copied
 *  citation, one line on what the page takes from it, and its link. */
function buildBibliography(): HTMLDetailsElement {
  const lang = getLang();
  const box = el('details', 'story5-gloss story5-bib') as HTMLDetailsElement;
  box.id = 'story5-biblio';
  box.dataset.storyBiblio = '';
  box.append(el('summary', undefined, t(k('story5.bib'))));
  for (const g of BIB_GROUPS) {
    const list = BIBLIO.filter((b) => b.group === g);
    if (!list.length) continue;
    const ol = el('ol', 'story5-bib-list');
    for (const b of list) {
      const li = el('li', 'story5-bib-item');
      li.dataset.ref = b.key;
      // the citation as copied; a trailing URL equal to the link is left to the link itself, *x* is a title in italics
      const cite = citeOf(b, lang).replace(new RegExp(`\\s*${b.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[.,]?$`), '');
      const p = el('p', 'story5-bib-cite');
      cite.split(/(\*[^*]+\*)/).forEach((part) => {
        if (/^\*[^*]+\*$/.test(part)) p.append(el('i', undefined, part.slice(1, -1)));
        else if (part) p.append(document.createTextNode(part));
      });
      const a = link(`${b.href.replace(/^https:\/\//, '')} ↗`, b.href);
      a.className = 'story5-bib-link mono';
      li.append(p, el('p', 'story5-bib-note', b.note[lang]), a);
      ol.append(li);
    }
    box.append(el('h3', 'story5-gl-h', t(k(`story5.bib.g.${g}`))), ol);
  }
  return box;
}

/** Keeps the shared rail on step 5 while scene 5 is the active one: the step, "Step 5 of 5", the name, the guide's bubble and its
 *  hints. The earlier scenes keep their own steps; this listener runs after theirs, so its step is the one left on screen. */
function scene5Rail(corpus: Corpus | null): (() => void) | null {
  const aside = document.getElementById('story-rail');
  const guideBox = aside?.querySelector<HTMLElement>('.story-guide');
  const host = document.getElementById('scene-5');
  if (!aside || !guideBox || !host) return null;
  const items = [...aside.querySelectorAll<HTMLLIElement>('.story-path > li')];
  const fifth = items[4]?.querySelector('a');
  if (fifth) fifth.href = '#scene-5';
  const cp = corpus ? closestParts(corpus.lowest_p) : null;
  const g5 = hintGuide(
    t(k('story5.guide.q')),
    t(k('story5.guide.line')),
    cp && corpus
      ? [t(k('story5.hint.a')), t(k('story5.hint.b'), { p: cp.p, pbh: cp.pbh }), t(k('story5.hint.c'), { seed: corpus.seed })]
      : [t(k('story5.hint.a'))],
    (i, m) => t('guide.ask', { i, n: m }),
    (i, m) => t('guide.none', { i, n: m }),
    el('span'),
  );
  const bubble5 = g5.querySelector<HTMLElement>('.story-bubble') as HTMLElement;
  bubble5.hidden = true;
  // in the guide from the start (hidden): on a phone the bubbles share one cell, so the rail keeps its height while scenes change
  guideBox.append(bubble5);
  const badge = aside.querySelector<HTMLElement>('.rail-step');
  const name = aside.querySelector<HTMLElement>('.story-rail-name');
  const mark = (): void => {
    items.forEach((li, i) => {
      const a = li.querySelector('a');
      if (i === 4) {
        li.setAttribute('aria-current', 'step');
        a?.setAttribute('aria-current', 'step');
      } else {
        li.removeAttribute('aria-current');
        a?.removeAttribute('aria-current');
      }
      a?.classList.toggle('done', i < 4);
    });
    if (badge) badge.textContent = t('reto.step', { i: 5, n: items.length || 5 });
    if (name?.lastChild) name.lastChild.textContent = t(k('story.p5'));
  };
  let on = false;
  return () => {
    if (scene5Active(host.getBoundingClientRect().top, window.innerHeight)) {
      if (!bubble5.isConnected) guideBox.append(bubble5);
      for (const b of guideBox.querySelectorAll<HTMLElement>('.story-bubble')) b.hidden = b !== bubble5;
      if (!on || items[4]?.getAttribute('aria-current') !== 'step') mark();
      on = true;
    } else if (on) {
      on = false;
      bubble5.hidden = true;
      // the earlier scenes re-mark their own step on the next frame (they re-apply it whenever step 5 is the marked one)
      requestAnimationFrame(() => window.dispatchEvent(new Event('scroll')));
    }
  };
}
