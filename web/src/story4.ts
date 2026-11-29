// story4.ts: scene 4 ("Compare") of the storytelling: one switch between "the model against chance" (QU1001 shuffled 1000 times,
// the published null beads and its red knot with its p) and "your khipu against the corpus" (the same beads regrouped as the S2
// scores of the evaluable khipus other than QU1001, the model line, the chosen khipu with its own chance band, its place, BH and "not a finding"),
// the shuffles by hand (once or 100 times, each scored with the pipeline's S2 statistic, story4Shuffle.ts, and stacked on the
// histogram), four levels (where it lands, the ranking, part by part, the benchmark table of story4Bench.ts), source "i" notes, the
// Colab chip, "See data" and the way on. Every figure is read from data/compare/*.json or computed from it. It keeps the shared rail on step 4 while the scene is in view, and its links to other scenes
// (way on, Colab chip, rail) check the position when a smooth scroll stops and jump the rest of the way.
import { COLAB_ENABLED, COLAB_URL } from './colab';
import { el } from './util';
import { getLang, t } from './i18n';
import type { Key } from './i18n';
import { hintGuide, panel } from './story';
import { MODEL_KEY, keyOf, loadCompareIndex, loadDoc } from './compareLogic';
import type { IndexEntry, KhipuDoc } from './compareLogic';
import {
  PARTS, PER_BEAD, applying, atOrAbove, band, corpus, dec, dropOrder, evaluable, findKey, oneIn, partsOf, rankByP, scene4Active, scoreBins,
  topByP, travelScroll,
} from './story4Model';
import type { Level4, Mode4 } from './story4Model';
import { mountStage4 } from './story4Stage';
import type { Mine, Stage4 } from './story4Stage';
import { buildBench } from './story4Bench';
import type { BenchFilter } from './story4Model';
import { permute, randomOrder, scordsOf, statisticS2 } from './story4Shuffle';
import { dataBars, dataToggle } from './storyData';
import { scene3Active } from './story3Model';

const k = (s: string): Key => s as Key;
const BASE = import.meta.env.BASE_URL;
const DEFAULT = 'QU0504-KH0519';

function link(text: string, href: string): HTMLAnchorElement {
  const a = el('a', undefined, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

/** Text with {slots} filled by nodes (links) or strings. */
function fill(cls: string, text: string, slots: Record<string, Node | string>): HTMLElement {
  const p = el('p', cls);
  for (const part of text.split(/(\{\w+\})/)) {
    const m = /^\{(\w+)\}$/.exec(part);
    if (m && m[1] in slots) {
      const v = slots[m[1]];
      p.append(typeof v === 'string' ? document.createTextNode(v) : v);
    } else if (part) p.append(document.createTextNode(part));
  }
  return p;
}

/** A source "i": a 22 px circle in a 44 px touch area (aria-expanded) that opens one short note. */
function sourceI(note: HTMLElement, label: string): HTMLButtonElement {
  const b = el('button', 'story-src story-src-i');
  b.type = 'button';
  b.setAttribute('aria-label', label);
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

const fileOf = (key: string): string => `${BASE}data/compare/${encodeURIComponent(key)}.json`;

export interface Scene4Data {
  entries: IndexEntry[];
  model: KhipuDoc;
  first: KhipuDoc | null;
}

/** The scene's files (the compare index, QU1001 and the default khipu), loaded alongside the corpus so the scene is built in the
 *  same pass as the others (no late insertion that would move the page under the reader). */
export async function loadScene4(): Promise<Scene4Data | null> {
  const [idx, model, first] = await Promise.all([loadCompareIndex(BASE), loadDoc(BASE, MODEL_KEY), loadDoc(BASE, DEFAULT)]);
  return idx && model?.S2.null ? { entries: idx.entries, model, first } : null;
}

/** Builds the scene's section and places it right after scene 3; it is created here, once its data are in, so it never appears
 *  empty and grows under the reader. */
export function buildScene4(data: Scene4Data | null): HTMLElement {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const host = el('section', 'story-scene');
  host.id = 'scene-4';
  host.dataset.scene = '4';
  host.setAttribute('aria-label', t(k('story4.aria')));
  const s3 = document.getElementById('scene-3');
  if (s3) s3.after(host);
  else document.querySelector('main')?.prepend(host);
  // the rail does not wait for the data: it follows the scroll from the start, and the guide's hints arrive with the numbers
  const rail = scene4Rail(host);
  if (rail) {
    let queued = false;
    const onScroll = (): void => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        rail.sync();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }
  if (!data) host.append(el('p', 'story-nodata', t(k('story4.nodata'))));
  else render(host, data.entries, data.model, data.first, reduced, rail);
  return host;
}

function render(host: HTMLElement, entries: IndexEntry[], model: KhipuDoc, first: KhipuDoc | null, reduced: boolean, rail: Rail4 | null): void {
  const lang = (): 'es' | 'en' => (getLang() === 'es' ? 'es' : 'en');
  const L = lang();
  const d2 = (x: number): string => dec(x, L, 2);
  const nl = model.S2.null!;
  // QU1001 is the model (the control), not a corpus khipu: it is the reference line, never a bead of the benchmark
  const ev = corpus(evaluable(entries), MODEL_KEY);
  const others = ev.length;
  const ge = atOrAbove(ev, nl.observed, MODEL_KEY);
  const top = topByP(ev);
  const benchBins = scoreBins(ev);
  const bestBh = top[0]?.S2.p_bh ?? null;

  const panels = el('div', 'story-panels');
  const play = panel('play', t(k('story4.play')));
  const mean = panel('meaning', t(k('story4.mean')));
  panels.append(play, mean);

  // ---- the switch ----
  const sw = el('div', 'story4-switch');
  sw.setAttribute('role', 'group');
  sw.setAttribute('aria-label', t(k('story4.mode.aria')));
  const modeBtn = (m: Mode4, i: number, label: string): HTMLButtonElement => {
    const b = el('button', 'story4-mode');
    b.type = 'button';
    b.dataset.story4Mode = m;
    b.setAttribute('aria-pressed', String(m === 'chance'));
    const num = el('span', 'story4-num', String(i));
    num.setAttribute('aria-hidden', 'true');
    b.append(num, document.createTextNode(label));
    sw.append(b);
    return b;
  };
  const mChance = modeBtn('chance', 1, t(k('story4.mode.chance')));
  const mBench = modeBtn('bench', 2, t(k('story4.mode.bench'), { n: others }));

  // ---- play panel: the khipu ----
  const kCanvas = el('canvas', 'story4-khipu');
  kCanvas.setAttribute('role', 'img');
  kCanvas.setAttribute('aria-label', t(k('story4.khipu.aria'), { n: model.cords.length, id: MODEL_KEY }));
  const chanceBox = el('div', 'story4-chance');
  const shuffle = el('button', 'story-shuffle');
  shuffle.type = 'button';
  shuffle.textContent = t(k('story4.shuffle'), { n: nl.n });
  // the shuffles by hand: the same N0 shuffle as the published null, scored here with the same rule
  const hand1 = el('button', 'story4-hand', t(k('story4.hand.one')));
  hand1.type = 'button';
  hand1.dataset.story4Hand = '1';
  const hand100 = el('button', 'story4-hand', t(k('story4.hand.many'), { n: 100 }));
  hand100.type = 'button';
  hand100.dataset.story4Hand = '100';
  const mineSay = el('p', 'story4-say story4-mine');
  mineSay.dataset.story4Mine = '';
  mineSay.setAttribute('aria-live', 'polite');
  const handRow = el('div', 'story4-handrow');
  handRow.append(hand1, hand100);
  chanceBox.append(shuffle, handRow, mineSay);
  const benchBox = el('form', 'story4-pick');
  benchBox.hidden = true;
  const pickId = 'story4-pick';
  const lab = el('label', undefined, t(k('story4.pick.label')));
  lab.htmlFor = pickId;
  const input = el('input');
  input.id = pickId;
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.dataset.story4Pick = '';
  input.value = first ? keyOf(first) : DEFAULT;
  const go = el('button', 'story4-go', t(k('story4.pick.go')));
  go.type = 'submit';
  go.dataset.story4Go = '';
  const miss = el('p', 'story4-miss', t(k('story4.pick.none')));
  miss.hidden = true;
  miss.setAttribute('role', 'status');
  benchBox.append(lab, input, go, miss);
  play.append(sw, kCanvas, chanceBox, benchBox);

  // ---- meaning panel: the histogram ----
  const levels = el('div', 'story-levels');
  levels.setAttribute('role', 'group');
  levels.setAttribute('aria-label', t(k('story4.lv.aria')));
  levels.hidden = true;
  let level: Level4 = 1;
  const lvBtns = ([1, 2, 3, 4] as Level4[]).map((l) => {
    const b = el('button', 'story-level');
    b.type = 'button';
    b.dataset.story4Level = String(l);
    b.setAttribute('aria-pressed', String(l === level));
    const num = el('span', undefined, String(l));
    num.setAttribute('aria-hidden', 'true');
    b.append(num, document.createTextNode(` ${t(k(`story4.lv.${l}`))}`));
    levels.append(b);
    return b;
  });
  const hCanvas = el('canvas', 'story4-hist');
  hCanvas.setAttribute('role', 'img');
  const histWrap = el('div', 'story4-histwrap');
  const histNote = fill('story-src-note', t(k('story4.chance.note'), { per: PER_BEAD.chance }), {
    a: link('QU1001.json', fileOf(MODEL_KEY)),
    rule: link('PREREGISTRO.md', `${BASE}PREREGISTRO.html`),
  });
  histNote.id = 'story4-note-hist';
  histWrap.append(hCanvas, sourceI(histNote, t(k('story4.src.aria'))));

  // chance: the line under the histogram
  const chanceText = el('p', 'story4-say');
  chanceText.setAttribute('aria-live', 'polite');
  chanceText.textContent = t(k('story4.chance.wait'));

  // bench, level 1: three cards and the computed fact
  const where = el('div', 'story4-where');
  const cards = el('div', 'story4-cards');
  const cScore = el('div', 'story4-card');
  const cRank = el('div', 'story4-card');
  const cBh = el('div', 'story4-card');
  const scoreText = el('b');
  const rankText = el('b');
  const bhText = el('b');
  const scoreNote = el('p', 'story-src-note');
  scoreNote.id = 'story4-note-score';
  const rankNote = fill('story-src-note', t(k('story4.note.rank'), { n: others, per: PER_BEAD.bench }), {
    a: link('index.json', `${BASE}data/compare/index.json`),
  });
  rankNote.id = 'story4-note-rank';
  const bhNote = fill('story-src-note', t(k('story4.note.bh')), {
    a: link('index.json', `${BASE}data/compare/index.json`),
    rule: link('PREREGISTRO.md', `${BASE}PREREGISTRO.html`),
  });
  bhNote.id = 'story4-note-bh';
  cScore.append(scoreText, sourceI(scoreNote, t(k('story4.src.aria'))));
  cRank.append(rankText, sourceI(rankNote, t(k('story4.src.aria'))));
  cBh.append(bhText, sourceI(bhNote, t(k('story4.src.aria'))));
  cards.append(cScore, cRank, cBh);
  const fact = el('p', 'story4-fact', ge.compatible === 0 ? t(k('story4.fact'), { n: ge.n }) : t(k('story4.fact.some'), { n: ge.n, c: ge.compatible }));
  const verdict = el('p', 'story-reading story4-verdict');
  where.append(cards, scoreNote, rankNote, bhNote, fact, verdict);

  // bench, level 2: the ranking
  const rank = el('ol', 'story4-rank');
  rank.setAttribute('aria-label', t(k('story4.rank.aria')));
  for (const e of top) {
    const li = el('li');
    li.dataset.rankRow = '';
    li.append(
      el('b', 'mono', keyOf(e)),
      el('span', undefined, t(k('story4.rank.row'), { s: d2(e.S2.observed as number), p: dec(e.S2.p as number, L, 3), bh: dec(e.S2.p_bh as number, L, 1) })),
    );
    rank.append(li);
  }
  const rankBox = el('div', 'story4-rankbox');
  rankBox.append(rank, el('p', 'story4-fact', t(k('story4.rank.note'))));
  rankBox.hidden = true;

  // bench, level 3: part by part
  const parts = el('ul', 'story4-parts');
  parts.setAttribute('aria-label', t(k('story4.part.aria')));
  const partsBox = el('div', 'story4-partsbox');
  const neLine = el('p', 'story4-fact');
  neLine.hidden = true;
  partsBox.append(parts, neLine, el('p', 'story4-fact', t(k('story4.part.note'))));
  partsBox.hidden = true;

  const dataHost = el('div', 'story4-datahost');
  const dataLayer = el('div');
  dataLayer.id = 'story4-data';
  dataHost.append(dataToggle(t(k('story4.data')), dataLayer), dataLayer);

  // bench, level 4: the table (a row opens level 3 for that khipu)
  const bench = buildBench(entries, MODEL_KEY, nl.observed, lang, (e) => openEntry(e));
  const benchTable = bench.box;
  benchTable.hidden = true;

  // "See data" sits under the image, as in the other scenes
  mean.append(levels, histWrap, histNote, dataHost, chanceText, where, rankBox, partsBox, benchTable);
  where.hidden = true;

  // ---- foot: the Colab chip and the way on ----
  const foot = el('div', 'story2-foot story4-foot');
  const colab = el('a', 'story4-colab');
  colab.dataset.storyColab = '';
  if (COLAB_ENABLED) {
    colab.href = COLAB_URL;
    colab.target = '_blank';
    colab.rel = 'noopener noreferrer';
  } else colab.href = '#story5-math';
  colab.append(el('b', undefined, t(k('story4.colab'))), el('span', undefined, t(k(COLAB_ENABLED ? 'story4.colab.on' : 'story4.colab.off'))));
  const next = el('button', 'story-next');
  next.type = 'button';
  next.textContent = t(k('story4.next'));
  next.addEventListener('click', () => {
    const to = document.getElementById('scene-5');
    if (to) arrive(to, reduced);
  });
  if (!COLAB_ENABLED) colab.addEventListener('click', (ev) => followHash(ev, colab, reduced));
  foot.append(colab, next);
  host.append(panels, foot);

  // ---- the stage ----
  const stage: Stage4 = mountStage4(
    kCanvas,
    hCanvas,
    {
      modelCords: model.cords,
      modelObs: nl.observed,
      nullBins: nl.bins,
      order: dropOrder(nl.bins),
      benchBins,
      lang,
      labels: () => ({ real: t(k('story4.real')), model: t(k('story4.model')), axis: '' }),
    },
    reduced,
  );
  let mode: Mode4 = 'chance';
  let chosen: KhipuDoc | null = null;

  const setData = (): void => {
    const bins = mode === 'chance' ? nl.bins : benchBins;
    const rows = bins
      .map((n, i) => ({ label: `${d2(i / bins.length)}–${d2((i + 1) / bins.length)}`, value: n, color: 'var(--s4-bead)' }))
      .filter((r) => r.value > 0);
    const fresh = dataBars('story4-databars', rows, t(k('story4.data.aria')));
    dataLayer.replaceChildren(fresh);
  };
  const setAria = (): void => {
    if (mode === 'chance') {
      hCanvas.setAttribute('aria-label', t(k('story4.hist.chance'), { n: nl.n, obs: d2(nl.observed), p: d2(nl.p) }));
      kCanvas.setAttribute('aria-label', t(k('story4.khipu.aria'), { n: model.cords.length, id: MODEL_KEY }));
    } else if (!chosen) {
      hCanvas.setAttribute('aria-label', t(k('story4.hist.bench0'), { n: ev.length, m: d2(nl.observed) }));
    } else if (chosen.S2.null) {
      const b = band(chosen.S2.null.bins);
      hCanvas.setAttribute(
        'aria-label',
        t(k('story4.hist.bench'), { n: ev.length, m: d2(nl.observed), id: keyOf(chosen), s: d2(chosen.S2.null.observed), lo: b ? d2(b[0]) : '—', hi: b ? d2(b[1]) : '—' }),
      );
      kCanvas.setAttribute('aria-label', t(k('story4.khipu.aria'), { n: chosen.cords.length, id: keyOf(chosen) }));
    }
  };

  const showChosen = (doc: KhipuDoc): void => {
    const cn = doc.S2.null;
    if (!cn) return;
    chosen = doc;
    neLine.hidden = true;
    const key = keyOf(doc);
    const r = rankByP(ev, key, MODEL_KEY);
    scoreText.textContent = t(k('story4.card.score'), { a: d2(cn.observed), b: d2(nl.observed) });
    rankText.textContent = r ? t(k('story4.card.rank'), { r, n: others }) : '—';
    bhText.textContent = t(k('story4.card.bh'), { bh: dec(cn.p_bh, L, 1) });
    const sc = doc.S2.score;
    const one = applying(sc) === 1 ? PARTS[partsOf(sc).findIndex((v) => v !== null)] : null;
    const only = one ? t(k('story4.note.only'), { id: key, part: t(k(`story4.part.${one}`)).toLowerCase() }) : '';
    const fresh = fill('story-src-note', t(k('story4.note.score'), { id: key, only }), { a: link(`${key}.json`, fileOf(key)), b: link('QU1001.json', fileOf(MODEL_KEY)) });
    scoreNote.replaceChildren(...fresh.childNodes);
    verdict.textContent = r === 1 ? t(k('story4.closest')) : t(k('story4.other'), { bh: dec(cn.p_bh, L, 1) });
    // part by part
    parts.replaceChildren(
      ...PARTS.map((p, i) => {
        const li = el('li');
        li.dataset.part = p;
        const a = partsOf(sc)[i];
        const b = partsOf(model.S2.score)[i];
        const na = t(k('story4.part.na'));
        li.append(el('b', undefined, t(k(`story4.part.${p}`))), el('span', undefined, t(k('story4.part.row'), { id: doc.id, a: a === null ? na : d2(a), b: b === null ? na : d2(b) })));
        return li;
      }),
    );
    stage.setChosen({ id: key, score: cn.observed, band: band(cn.bins), cords: doc.cords });
    setAria();
  };
  if (first) showChosen(first);

  const setLevel = (l: Level4): void => {
    level = l;
    for (const b of lvBtns) b.setAttribute('aria-pressed', String(Number(b.dataset.story4Level) === l));
    const bench = mode === 'bench';
    where.hidden = !bench || l !== 1;
    rankBox.hidden = !bench || l !== 2;
    partsBox.hidden = !bench || l !== 3;
    benchTable.hidden = !bench || l !== 4;
  };
  const closeNotes = (): void => {
    for (const b of host.querySelectorAll<HTMLButtonElement>('.story-src-i[aria-expanded="true"]')) b.click();
  };
  const setMode = (m: Mode4): void => {
    if (m === mode) return;
    closeNotes();
    mode = m;
    mChance.setAttribute('aria-pressed', String(m === 'chance'));
    mBench.setAttribute('aria-pressed', String(m === 'bench'));
    chanceBox.hidden = m !== 'chance';
    chanceText.hidden = m !== 'chance';
    histWrap.querySelector<HTMLElement>('.story-src-i')!.hidden = m !== 'chance';
    benchBox.hidden = m !== 'bench';
    levels.hidden = m !== 'bench';
    setLevel(level);
    stage.setMode(m);
    setData();
    setAria();
  };
  mChance.addEventListener('click', () => setMode('chance'));
  mBench.addEventListener('click', () => setMode('bench'));
  // the header's magnifier: open this scene's search (mode 2), scroll here and put the cursor in the field
  document.addEventListener('story4pick', () => {
    setMode('bench');
    if (location.hash !== '#scene-4') history.pushState(null, '', '#scene-4');
    arrive(host, reduced);
    input.focus({ preventScroll: true });
  });
  for (const b of lvBtns) b.addEventListener('click', () => setLevel(Number(b.dataset.story4Level) as Level4));

  shuffle.addEventListener('click', () => {
    shuffle.disabled = true;
    chanceText.textContent = t(k('story4.chance.wait'));
    stage.shuffle(() => {
      shuffle.disabled = false;
      chanceText.textContent = t(k('story4.chance.result'), { p: d2(nl.p), k: oneIn(nl.p) });
    });
  });
  let asked = 0;
  const choose = (key: string): void => {
    // the red point moves at once from the index; the band, the cords and the parts follow with the khipu's own file
    const entry = ev.find((x) => keyOf(x) === key);
    if (entry && entry.S2.observed !== null) stage.setChosen({ id: key, score: entry.S2.observed, band: null, cords: [] });
    const ask = ++asked;
    void loadDoc(BASE, key).then((doc) => {
      if (ask !== asked) return;
      if (doc && doc.S2.null) {
        input.value = keyOf(doc);
        showChosen(doc);
      } else miss.hidden = false;
    });
  };
  benchBox.addEventListener('submit', (e) => {
    e.preventDefault();
    const key = findKey(ev, input.value);
    miss.hidden = !!key;
    if (key) choose(key);
  });

  // a row of the table: an evaluable khipu becomes the chosen one; a not evaluable one has no score, so only its parts (none
  // applies) and its reason are shown, and the red point leaves the histogram
  const reasonText = (r: string | null): string => (r && t(k(`story3.r.${r}`)) !== `story3.r.${r}` ? t(k(`story3.r.${r}`)) : (r ?? '').replace(/_/g, ' '));
  const openEntry = (e: IndexEntry): void => {
    const key = keyOf(e);
    miss.hidden = true;
    input.value = key;
    if (e.S2.status !== 'not_evaluable' && typeof e.S2.observed === 'number') choose(key);
    else {
      asked++;
      chosen = null;
      stage.setChosen(null);
      scoreText.textContent = t(k('story4.card.none'));
      rankText.textContent = '—';
      bhText.textContent = '—';
      scoreNote.replaceChildren(document.createTextNode(t(k('story4.note.none'), { id: key })));
      verdict.textContent = t(k('story4.ne'), { r: reasonText(e.S2.reason) });
      neLine.textContent = verdict.textContent;
      neLine.hidden = false;
      const na = t(k('story4.part.na'));
      parts.replaceChildren(
        ...PARTS.map((p, i) => {
          const li = el('li');
          li.dataset.part = p;
          const a = partsOf(e.S2.score)[i];
          const b = partsOf(model.S2.score)[i];
          li.append(el('b', undefined, t(k(`story4.part.${p}`))), el('span', undefined, t(k('story4.part.row'), { id: e.id, a: a === null ? na : d2(a), b: b === null ? na : d2(b) })));
          return li;
        }),
      );
      setAria();
    }
    closeNotes();
    setLevel(3);
    arrive(levels, reduced);
  };
  // a basket of scene 3 opens the table filtered by its status
  document.addEventListener('story4table', (ev) => {
    const st = (ev as CustomEvent<{ status?: string }>).detail?.status ?? '';
    setMode('bench');
    setLevel(4);
    bench.setFilter((['compatible', 'not_compatible', 'not_evaluable'].includes(st) ? st : 'all') as BenchFilter);
    if (location.hash !== '#scene-4') history.pushState(null, '', '#scene-4');
    arrive(levels, reduced);
  });

  // ---- the shuffles by hand ----
  const handCords = scordsOf(model.cords);
  const mine: Mine = { n: 0, ge: 0, bins: new Array<number>(nl.bins.length).fill(0), perms: [], scores: [] };
  const sayMine = (): void => {
    mineSay.textContent = t(k('story4.hand.say'), { n: mine.n, m: mine.ge });
  };
  const handShuffle = (times: number): void => {
    if (!handCords) return;
    for (let i = 0; i < times; i++) {
      const order = randomOrder(handCords.length);
      const x = statisticS2(permute(handCords, order));
      mine.n++;
      if (x >= nl.observed) mine.ge++;
      mine.bins[Math.min(mine.bins.length - 1, Math.floor(x * mine.bins.length + 1e-9))]++;
      mine.perms.push(order);
      mine.scores.push(x);
      if (mine.perms.length > 200) {
        mine.perms.shift();
        mine.scores.shift();
      }
    }
    sayMine();
    stage.setMine(mine);
  };
  if (handCords) {
    hand1.addEventListener('click', () => handShuffle(1));
    hand100.addEventListener('click', () => handShuffle(100));
    sayMine();
  } else handRow.hidden = mineSay.hidden = true;
  for (const e of top) void loadDoc(BASE, keyOf(e));
  setData();
  setAria();

  // ---- the guide's hints get their numbers; the travel from scene 3 follows the scroll ----
  rail?.setHints([t(k('story4.hint.a'), { p: d2(nl.p) }), t(k('story4.hint.b'), { n: ge.n }), t(k('story4.hint.c'), { bh: bestBh === null ? '—' : dec(bestBh, L, 1) })]);
  let queued = false;
  const onScroll = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      stage.onScroll(travelScroll(hCanvas.getBoundingClientRect().top, window.innerHeight));
      rail?.sync();
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    stage.redraw();
    onScroll();
  });
  onScroll();
}

/** Keeps the shared rail on step 4 while scene 4 is the active one (scene 3 writes step 3 earlier in the same frame; this runs after
 *  it). On leaving, scene 3 takes the rail back on its next frame. */
interface Rail4 {
  sync(): void;
  setHints(hints: string[]): void;
}

function scene4Rail(host: HTMLElement): Rail4 | null {
  const aside = document.getElementById('story-rail');
  const guideBox = aside?.querySelector<HTMLElement>('.story-guide');
  if (!aside || !guideBox) return null;
  const items = [...aside.querySelectorAll<HTMLLIElement>('.story-path > li')];
  const reducedNow = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  aside.addEventListener('click', (ev) => {
    const a = (ev.target as Element | null)?.closest<HTMLAnchorElement>('.story-path a[href^="#"]');
    if (a) followHash(ev, a, reducedNow());
  });
  const fourth = items[3]?.querySelector('a');
  if (fourth) fourth.href = '#scene-4';
  const bubbleOf = (hints: string[]): HTMLElement =>
    hintGuide(
      t(k('story4.guide.q')),
      t(k('story4.guide.line')),
      hints,
      (i, m) => t('guide.ask', { i, n: m }),
      (i, m) => t('guide.none', { i, n: m }),
      el('span'),
    ).querySelector<HTMLElement>('.story-bubble') as HTMLElement;
  let bubble4 = bubbleOf([]);
  bubble4.querySelector<HTMLElement>('.story-hint')!.hidden = true;
  bubble4.hidden = true;
  const badge = aside.querySelector<HTMLElement>('.rail-step');
  const name = aside.querySelector<HTMLElement>('.story-rail-name');
  const mark = (scene: number): void => {
    items.forEach((li, i) => {
      const a = li.querySelector('a');
      if (i === scene - 1) {
        li.setAttribute('aria-current', 'step');
        a?.setAttribute('aria-current', 'step');
      } else {
        li.removeAttribute('aria-current');
        a?.removeAttribute('aria-current');
      }
      a?.classList.toggle('done', i < scene - 1);
    });
    if (badge) badge.textContent = t('reto.step', { i: scene, n: items.length || 5 });
    if (name?.lastChild) name.lastChild.textContent = t(k(`story.p${scene}`));
  };
  let on = false;
  const setHints = (hints: string[]): void => {
    const fresh = bubbleOf(hints);
    fresh.hidden = bubble4.hidden;
    if (bubble4.isConnected) bubble4.replaceWith(fresh);
    bubble4 = fresh;
  };
  const sync = (): void => {
    const vh = window.innerHeight;
    if (scene4Active(host.getBoundingClientRect().top, vh)) {
      if (!bubble4.isConnected) guideBox.append(bubble4);
      for (const b of guideBox.querySelectorAll<HTMLElement>('.story-bubble')) b.hidden = b !== bubble4;
      if (!on || items[3]?.getAttribute('aria-current') !== 'step') mark(4);
      on = true;
    } else if (on) {
      on = false;
      bubble4.hidden = true;
      const s3 = document.getElementById('scene-3');
      if (s3 && scene3Active(s3.getBoundingClientRect().top, vh)) {
        mark(3);
        const others = [...guideBox.querySelectorAll<HTMLElement>('.story-bubble')].filter((b) => b !== bubble4);
        const last = others[others.length - 1];
        if (last) last.hidden = false;
      }
    }
  };
  return { sync, setHints };
}

/** Where the window must stop for `to` to sit at the top under the header (scroll-padding-top), clamped to the page. */
function goalOf(to: HTMLElement): number {
  const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(max, Math.round(to.getBoundingClientRect().top + window.scrollY - pad)));
}

/** Scrolls to `to` (smooth unless reduced motion) and makes sure it gets there: a smooth scroll can stop midway in WebKit, so once
 *  the window stops moving (three still frames of 100 ms, or 4 s at most) the position is checked and corrected with a jump. */
function arrive(to: HTMLElement, reduced: boolean): void {
  if (reduced) {
    window.scrollTo({ top: goalOf(to), behavior: 'instant' });
    return;
  }
  window.scrollTo({ top: goalOf(to), behavior: 'smooth' });
  let last = window.scrollY;
  let still = 0;
  let ticks = 0;
  const timer = window.setInterval(() => {
    ticks++;
    still = Math.abs(window.scrollY - last) < 1 ? still + 1 : 0;
    last = window.scrollY;
    if (still < 3 && ticks < 40) return;
    window.clearInterval(timer);
    const goal = goalOf(to);
    if (Math.abs(window.scrollY - goal) > 2) window.scrollTo({ top: goal, behavior: 'instant' });
  }, 100);
}

/** An in-page link (#id) that scrolls with arrive() instead of the CSS smooth scroll, and keeps the hash in the address bar. */
function followHash(ev: Event, a: HTMLAnchorElement, reduced: boolean): void {
  const id = a.getAttribute('href')?.slice(1);
  const to = id ? document.getElementById(id) : null;
  if (!to) return;
  ev.preventDefault();
  if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
  arrive(to, reduced);
}
