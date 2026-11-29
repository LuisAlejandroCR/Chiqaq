// story2.ts: scene 2 ("Explore", the Huánuco model) of the storytelling: the play panel (3D khipu QU1001 by levels, zoom, the
// "See data" bars) and the meaning panel (the 1549 inspection, the two block cards with their sums, the difference, the sources, each
// figure with its source "i"; each card says in one line what its block is). Touching or focusing a group of the khipu lights it
// and writes its sum in the hint line; "See data" off leaves the khipu as an image. Every number is computed from the QU1001 cords. It also keeps the shared rail in step with the story
// (step 2 of 5, the guide's own line and hints) and ties the travel of the cords from scene 1 to the scroll.
import type { KhipuView } from './types';
import { el } from './util';
import { getLang, t } from './i18n';
import type { Key } from './i18n';
import { hintGuide, panel } from './story';
import { TIMELINE } from './timeline';
import { ZOOM_STEP, sumLine } from './storyModel';
import { mountStage2 } from './story2Stage';
import type { Group2, Stage2 } from './story2Stage';
import { BLOCK_LO, BLOCK_ST, RESIDUAL, activeScene, blockOf, blockSums, pctText, rangeText, travelProgress, travelWindow } from './story2Model';
import type { Block, Level2 } from './story2Model';
import { dataBars, dataToggle } from './storyData';

const k = (s: string): Key => s as Key;
const PREREG = (): string => `${import.meta.env.BASE_URL}PREREGISTRO.html#section-2`;
const GLOSS = '#g-bloques'; // the term in scene 5's glossary

/** A link that opens in a new tab. */
function link(text: string, href: string): HTMLAnchorElement {
  const a = el('a', undefined, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

/** Text with {slots} filled by nodes (links) or strings. */
function fill(cls: string, tag: 'p' | 'span', text: string, slots: Record<string, Node | string>): HTMLElement {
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

/** A source "i": a 22 px circle in a 44 px touch area (aria-expanded) that opens one short note with a link. */
function sourceI(note: HTMLElement): HTMLButtonElement {
  const b = el('button', 'story-src story-src-i');
  b.type = 'button';
  b.setAttribute('aria-label', t(k('story2.src.aria')));
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', note.id);
  const dot = el('span', 'story2-glyph');
  dot.dataset.glyph = 'i'; // an icon, drawn by CSS: the button's name is its aria-label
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

export function buildScene2(host: HTMLElement, model: KhipuView | null): void {
  const lang = getLang();
  const and = lang === 'es' ? 'y' : 'and';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  host.setAttribute('aria-label', t(k('story2.aria')));
  // the scene sits right after scene 1, inside the frame of the rail
  document.getElementById('scene-1')?.after(host);

  const cords = model ? model.cords.map((c) => ({ order: c.order, value: c.value, rgb: c.rgb })) : [];
  const sums = blockSums(cords);
  const ranges = { st: rangeText(BLOCK_ST, and), lo: rangeText(BLOCK_LO, and), re: rangeText(RESIDUAL, and) };
  const blockName = (b: 'st' | 'lo'): string => t(k(`story2.${b}`));

  const panels = el('div', 'story-panels');
  const play = panel('play', t(k('story2.play')));
  const mean = panel('meaning', t(k('story2.mean')));
  panels.append(play, mean);

  // ---- play panel: levels, stage with zoom, the hint line, "See data" ----
  const levels = el('div', 'story-levels');
  levels.setAttribute('role', 'group');
  levels.setAttribute('aria-label', t(k('story2.lv.aria')));
  const box = el('div', 'story-stagebox story2-stagebox');
  const zoomBar = el('div', 'story-zoom');
  zoomBar.setAttribute('role', 'group');
  zoomBar.setAttribute('aria-label', t(k('story.zoom.aria')));
  const zoomBtn = (kind: 'in' | 'out' | 'reset', glyph: string): HTMLButtonElement => {
    const b = el('button', 'story-zoom-btn');
    b.type = 'button';
    b.dataset.storyZoom = kind;
    b.setAttribute('aria-label', t(k(`story.zoom.${kind}`)));
    b.title = t(k(`story.zoom.${kind}`));
    const g = el('span', 'story2-glyph');
    g.dataset.glyph = glyph; // an icon, drawn by CSS: the button's name is its aria-label
    g.setAttribute('aria-hidden', 'true');
    b.append(g);
    zoomBar.append(b);
    return b;
  };
  const zIn = zoomBtn('in', '+');
  const zOut = zoomBtn('out', '−');
  const zReset = zoomBtn('reset', '⊕');
  const hint = el('p', 'story2-hint');
  hint.id = 'story2-hint';
  hint.setAttribute('aria-live', 'polite');
  const bars = dataBars(
    'story2-data',
    [
      { label: blockName('st'), value: sums.st, color: 'var(--gold)' },
      { label: blockName('lo'), value: sums.lo, color: 'var(--s2-lo)' },
    ],
    t(k('story2.data.aria')),
  );
  const dataRow = el('div', 'story2-datarow');
  const dataBtn = dataToggle(t(k('story2.data')), bars);
  dataRow.append(dataBtn, hint);
  play.append(el('h2', 'story-tag', t(k('story2.play'))), levels, box, dataRow, bars);

  // ---- meaning panel ----
  const visit = TIMELINE.find((m) => m.year.en === '1549');
  const ordRef = visit?.refs.find((r) => /Ordóñez/.test(r.cite) && r.href);
  mean.append(el('h2', 'story-tag', t(k('story2.mean'))), el('h3', 'story2-title', t(k('story2.title'))));
  if (visit) mean.append(el('p', 'story2-visit', t(k('story2.visit'), { y: visit.year[lang] })));
  const cards = el('div', 'story2-cards');
  const cardBtns: HTMLButtonElement[] = [];
  const notes: HTMLElement[] = [];
  for (const b of ['st', 'lo'] as const) {
    const wrap = el('div', `story2-cardwrap story2-cardwrap--${b}`);
    wrap.dataset.reveal = ''; // the two cards appear after their panel (storyReveal.ts)
    const card = el('button', `story2-card story2-card--${b}`);
    card.type = 'button';
    card.dataset.block = b;
    card.setAttribute('aria-pressed', 'false');
    // the third line says what the block is (glossary "bloques"); its cords are named by the hint when the card is picked
    card.append(el('span', 'story2-card-name', blockName(b)), el('b', 'story2-card-sum', String(sums[b])), el('span', 'story2-card-def', t(k(`story2.def.${b}`))));
    const line = sumLine(b === 'st' ? BLOCK_ST : BLOCK_LO, cords);
    const gl = el('a', undefined, t(k('story2.gloss')));
    gl.href = GLOSS;
    const note = fill('story-src-note', 'p', t(k('story2.note.sum')), {
      terms: line.terms.join(' + '),
      n: String(line.total),
      link: link('PREREGISTRO.md §2', PREREG()),
      gl,
      y: visit?.year[lang] ?? '1549',
      ord: ordRef?.href ? link('Ordóñez (2019)', ordRef.href) : 'Ordóñez (2019)',
    });
    note.id = `story2-note-${b}`;
    wrap.append(card, sourceI(note));
    cards.append(wrap);
    notes.push(note);
    cardBtns.push(card);
  }
  cards.append(...notes); // the notes open under both cards, so the cards never move apart
  mean.append(cards);
  const diffNote = fill('story-src-note', 'p', t(k('story2.note.diff')), {
    a: String(Math.max(sums.st, sums.lo)),
    b: String(Math.min(sums.st, sums.lo)),
    d: String(Math.abs(sums.diff)),
    link: link('PREREGISTRO.md §2', PREREG()),
  });
  diffNote.id = 'story2-note-diff';
  const diffRow = el('div', 'story2-diff');
  diffRow.append(el('p', undefined, t(k('story2.diff'), { a: Math.max(sums.st, sums.lo), d: Math.abs(sums.diff), p: pctText(sums.pct, lang) })), sourceI(diffNote));
  mean.append(diffRow, diffNote);
  mean.append(
    fill('story2-srcline', 'p', t(k('story2.srcline')), {
      ord: ordRef?.href ? link('Ordóñez (2019)', ordRef.href) : 'Ordóñez (2019)',
      link: link('PREREGISTRO.md §2', PREREG()),
    }),
  );

  const next = el('button', 'story-next');
  next.type = 'button';
  next.textContent = t(k('story2.next'));
  next.addEventListener('click', () => document.getElementById('scene-3')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }));
  const foot = el('div', 'story2-foot');
  foot.append(next);

  host.append(panels, foot);

  // ---- the stage and its controls ----
  let stage: Stage2 | null = null;
  let level: Level2 = 1;
  let picked: Block | null = null;
  let lit: Group2 | null = null;
  const groupText = (g: Group2): string => {
    const first = model?.cords[g.from - 1];
    const num = (g.level === 1 ? first?.group_s1 : first?.group_s2) ?? 0;
    const orders = cords.filter((c) => c.order >= g.from && c.order <= g.to).map((c) => c.order);
    return t(k('story2.group'), { g: num, r: rangeText(orders, and), n: g.sum === null ? t('na') : g.sum });
  };
  const say = (): void => {
    if (lit) hint.textContent = groupText(lit);
    else if (picked === 'st' || picked === 'lo') {
      const name = blockName(picked);
      hint.textContent = t(k('story2.pick'), { b: lang === 'es' ? name.toLowerCase() : name, r: ranges[picked], n: sums[picked] });
    } else hint.textContent = t(k(`story2.hint.${level}`), { r: ranges.re, n: sums.re });
  };
  if (!cords.length || !model) box.replaceWith(el('p', 'story-nodata', t(k('story.nodata'))));
  else {
    stage = mountStage2(box, model, { label: t(k('story2.canvas.aria')), group: (n) => t('sig.group', { n }), blocks: { st: blockName('st'), lo: blockName('lo') } }, reduced);
    box.append(zoomBar); // the zoom buttons sit over the khipu frame
  }
  const canvas = stage?.canvas ?? null;
  dataBtn.addEventListener('click', () => stage?.setData(dataBtn.getAttribute('aria-pressed') === 'true'));
  const lvBtns = ([1, 2, 3] as Level2[]).map((l) => {
    const b = el('button', 'story-level');
    b.type = 'button';
    b.dataset.story2Level = String(l);
    b.setAttribute('aria-pressed', String(l === level));
    // "1 · Spatial (S1)": the number and its middle dot (drawn by CSS) lead the name of the level
    const num = el('span', 'story2-lvnum', String(l));
    b.append(num, document.createTextNode(t(k(`sig.stage${l}`)).replace(/^\d\s*·\s*/, '')));
    b.addEventListener('click', () => {
      level = l;
      lit = null;
      for (const x of lvBtns) x.setAttribute('aria-pressed', String(x === b));
      stage?.setLevel(l);
      say();
    });
    levels.append(b);
    return b;
  });
  const pickBlock = (b: Block | null): void => {
    picked = b;
    lit = null;
    for (const x of cardBtns) x.setAttribute('aria-pressed', String(x.dataset.block === picked));
    stage?.pickBlock(picked);
    say();
  };
  for (const card of cardBtns) {
    card.addEventListener('click', () => {
      const b = card.dataset.block as Block;
      pickBlock(picked === b ? null : b);
    });
  }
  // a group of the khipu: touched (pointer) or focused (keyboard: the canvas's arrows, Home and End move cord by cord); level 3
  // picks the block of the touched cord, like its card
  const light = (g: Group2 | null): void => {
    if (g && picked) pickBlock(null);
    lit = g;
    stage?.setGroup(g);
    say();
  };
  if (stage && canvas) {
    const st = stage;
    canvas.setAttribute('aria-describedby', hint.id);
    canvas.addEventListener('click', (e) => {
      const i = st.cordAt(e.clientX);
      if (level !== 3) {
        light(i >= 0 ? st.groupOf(i) : null);
        return;
      }
      const b = i >= 0 ? blockOf(cords[i].order) : null;
      pickBlock(b === 'st' || b === 'lo' ? b : null);
    });
    const fromFocus = (): void => {
      const i = Number(canvas.dataset.selectedIndex ?? -1);
      if (level !== 3 && i >= 0) light(st.groupOf(i));
    };
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') light(null);
      else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) fromFocus();
    });
    canvas.addEventListener('focus', () => {
      if (!lit) fromFocus();
    });
  }
  zIn.addEventListener('click', () => stage?.zoomBy(ZOOM_STEP));
  zOut.addEventListener('click', () => stage?.zoomBy(1 / ZOOM_STEP));
  zReset.addEventListener('click', () => stage?.resetZoom());
  say();

  // ---- the rail follows the story; the travel from scene 1 follows the scroll ----
  const rail = scene2Rail(ranges);
  let queued = false;
  const sync = (): void => {
    const s1 = document.getElementById('scene-1');
    if (!s1) return;
    const y = window.scrollY;
    const top1 = s1.getBoundingClientRect().top + y;
    const r2 = host.getBoundingClientRect();
    const rc = (canvas ?? box).getBoundingClientRect();
    const [from, to] = travelWindow(top1, r2.top + y, rc.top + y, rc.height, window.innerHeight);
    stage?.setTravel(reduced ? 1 : travelProgress(y, from, to));
    rail?.(activeScene(r2.top, window.innerHeight));
  };
  const onScroll = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  sync(); // before the first frame: the stage never paints a travel the scroll did not ask for
}

/** Keeps the shared rail (built by scene 1) on the scene in view: the current step, "Step n of 5", the name, the guide's bubble and
 *  its hints. Returns the sync function, or null when there is no rail. */
function scene2Rail(ranges: { st: string; lo: string; re: string }): ((scene: 1 | 2) => void) | null {
  const aside = document.getElementById('story-rail');
  const guideBox = aside?.querySelector<HTMLElement>('.story-guide');
  const bubble1 = guideBox?.querySelector<HTMLElement>('.story-bubble');
  if (!aside || !guideBox || !bubble1) return null;
  const items = [...aside.querySelectorAll<HTMLLIElement>('.story-path > li')];
  const second = items[1]?.querySelector('a');
  if (second) second.href = '#scene-2';
  const g2 = hintGuide(
    t(k('story2.guide.q')),
    t(k('story2.guide.line')),
    [t(k('story2.hint.a'), { r: ranges.st }), t(k('story2.hint.b'), { r: ranges.lo }), t(k('story2.hint.c'), { r: ranges.re })],
    (i, m) => t('guide.ask', { i, n: m }),
    (i, m) => t('guide.none', { i, n: m }),
    el('span'),
  );
  const bubble2 = g2.querySelector<HTMLElement>('.story-bubble') as HTMLElement;
  const badge = aside.querySelector<HTMLElement>('.rail-step');
  const name = aside.querySelector<HTMLElement>('.story-rail-name');
  let now: 1 | 2 = 1;
  return (scene) => {
    if (scene === now) return;
    now = scene;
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
    const out = scene === 2 ? bubble1 : bubble2;
    const into = scene === 2 ? bubble2 : bubble1;
    if (out.isConnected) out.replaceWith(into);
  };
}
