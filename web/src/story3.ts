// story3.ts: scene 3 ("Solve", the sealed rule and the result) of the storytelling: the play panel (three baskets that fill with one
// little cord per khipu of corpus.json S1, each basket a button that says what it holds and jumps to the benchmark table of scene 4
// filtered by its status, level 2 with the four reasons of the not-evaluable ones, "See data") and the meaning panel
// (the sealed-rule card with the commit and date of PREREGISTRO.md from the build stamp, the approved reading). Every figure carries
// its source "i". It also keeps the shared rail on step 3 (the guide's own line and hints) while the scene is in view.
import type { Corpus, KhipuView, Rgb } from './types';
import { el } from './util';
import { getLang, t } from './i18n';
import type { Key } from './i18n';
import { hintGuide, panel } from './story';
import { activeScene } from './story2Model';
import { BASKETS, basketCounts, reasons, scene3Active, sealWhen } from './story3Model';
import type { BasketKey, Level3 } from './story3Model';
import { mountStage3 } from './story3Stage';
import type { Stage3 } from './story3Stage';
import { dataBars, dataToggle } from './storyData';

const k = (s: string): Key => s as Key;
const BASE = import.meta.env.BASE_URL;
/** The status of the compare index behind each basket (the jump to the table of scene 4 filters by it). */
const STATUS_OF: Record<BasketKey, string> = { compatible: 'compatible', not: 'not_compatible', ne: 'not_evaluable' };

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

/** The approved reading, verbatim: the first sentence of the short answer of the cover (its clause before the semicolon). */
export const readingOf = (answer: string): string => `${answer.split(';')[0].trim().replace(/\.$/, '')}.`;

const firstRgb = (rgb: Rgb | Rgb[] | null): Rgb | null => (rgb === null ? null : Array.isArray(rgb[0]) ? (rgb as Rgb[])[0] ?? null : (rgb as Rgb));

export function buildScene3(host: HTMLElement, corpus: Corpus | null, model: KhipuView | null): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  host.setAttribute('aria-label', t(k('story3.aria')));
  // "See results" in scene 1 lands here: with the old page retired, the results are this scene
  host.dataset.storyResults = '';
  document.getElementById('scene-2')?.after(host);
  const s1 = corpus?.segmentations.S1 ?? null;
  const counts = s1 ? basketCounts(s1) : null;
  const rs = s1 ? reasons(s1) : [];
  const stamp = __PREREG__;
  const short = stamp.hash ? stamp.hash.slice(0, 7) : '';

  const panels = el('div', 'story-panels');
  const play = panel('play', t(k('story3.play'), { n: corpus?.records ?? '' }));
  const mean = panel('meaning', t(k('story3.mean')));
  panels.append(play, mean);

  // ---- play panel ----
  play.append(el('h2', 'story-tag', t(k('story3.play'), { n: corpus?.records ?? '' })));
  let stage: Stage3 | null = null;
  let level: Level3 = 1;
  let mount: (() => void) | null = null; // the stage mounts once its canvas is on the page, so it can measure itself
  if (!s1 || !counts) play.append(el('p', 'story-nodata', t(k('story3.nodata'))));
  else {
    const levels = el('div', 'story-levels');
    levels.setAttribute('role', 'group');
    levels.setAttribute('aria-label', t(k('story3.lv.aria')));
    const canvas = el('canvas', 'story3-stage');
    canvas.dataset.storyStage = '3';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', t(k('story3.canvas.aria'), { c: counts[0], x: counts[1], ne: counts[2] }));
    const baskets = el('div', 'story3-baskets');
    const notes: HTMLElement[] = [];
    const nums: HTMLElement[] = [];
    const picks: HTMLButtonElement[] = [];
    BASKETS.forEach((b, i) => {
      const card = el('div', `story3-basket story3-basket--${b}`);
      // the card is a button (one pressed at a time) beside its source "i"
      const pick = el('button', 'story3-pick');
      pick.type = 'button';
      pick.dataset.basket = b;
      pick.setAttribute('aria-pressed', 'false');
      pick.setAttribute('aria-controls', 'story3-info');
      const note = fill('story-src-note', t(k(`story3.note.${b}`)), { link: link('corpus.json', `${BASE}data/corpus.json`) });
      note.id = `story3-note-${b}`;
      const nb = el('b', 'story3-count', String(counts[i]));
      nums.push(nb);
      pick.append(nb, el('span', 'story3-lab', t(k(`story3.b.${b}`))));
      card.append(pick, sourceI(note, t(k('story3.src.aria'))));
      baskets.append(card);
      notes.push(note);
      picks.push(pick);
    });
    // what the pressed basket holds, and the way to its rows in the table of scene 4
    const info = el('p', 'story3-info');
    info.id = 'story3-info';
    info.dataset.basketInfo = '';
    info.setAttribute('aria-live', 'polite');
    info.hidden = true;
    const jump = el('button', 'story3-jump', t(k('story3.jump')));
    jump.type = 'button';
    jump.dataset.basketJump = '';
    jump.hidden = true;
    let open: BasketKey | null = null;
    const why = el('ul', 'story3-why');
    why.setAttribute('aria-label', t(k('story3.reasons.aria')));
    why.hidden = true;
    const reasonText = (key: string): string => (t(k(`story3.r.${key}`)) === `story3.r.${key}` ? key.replace(/_/g, ' ') : t(k(`story3.r.${key}`)));
    for (const r of rs) {
      const li = el('li');
      li.dataset.reason = r.key;
      li.append(el('b', 'mono', String(r.n)), document.createTextNode(` · ${reasonText(r.key)}`));
      why.append(li);
    }
    const bars = dataBars(
      'story3-data',
      [
        ...BASKETS.map((b, i) => ({ label: t(k(`story3.b.${b}`)), value: counts[i], color: ['var(--signal)', 'var(--s3-brown)', 'var(--s3-not)'][i] })),
        ...rs.map((r) => ({ label: reasonText(r.key), value: r.n, color: 'var(--gold)' })),
      ],
      t(k('story3.data.aria')),
    );
    const lvBtns = ([1, 2] as Level3[]).map((l) => {
      const b = el('button', 'story-level');
      b.type = 'button';
      b.dataset.story3Level = String(l);
      b.setAttribute('aria-pressed', String(l === level));
      const num = el('span', undefined, String(l));
      num.setAttribute('aria-hidden', 'true');
      b.append(num, document.createTextNode(` ${t(k(`story3.lv.${l}`), { n: counts[2] })}`));
      levels.append(b);
      return b;
    });
    const dataRow = el('div', 'story2-datarow');
    dataRow.append(dataToggle(t(k('story3.data')), bars));
    const showWhy = (): void => {
      why.hidden = level !== 2 && open !== 'ne';
    };
    const press = (b: BasketKey | null): void => {
      open = b;
      for (const x of picks) x.setAttribute('aria-pressed', String(x.dataset.basket === b));
      info.hidden = b === null;
      jump.hidden = b === null;
      if (b) info.textContent = t(k(`story3.info.${b}`));
      showWhy();
    };
    for (const x of picks) x.addEventListener('click', () => press(open === x.dataset.basket ? null : (x.dataset.basket as BasketKey)));
    jump.addEventListener('click', () => {
      if (open) document.dispatchEvent(new CustomEvent('story4table', { detail: { status: STATUS_OF[open] } }));
    });
    play.append(levels, canvas, baskets, ...notes, info, why, jump, dataRow, bars);
    const cords = model ? model.cords.map((c) => firstRgb(c.rgb)) : [];
    mount = () => {
      // the card figures follow the cords drawn in their basket; with reduced motion the stage draws them full at once
      stage = mountStage3(canvas, counts, rs, cords, reduced, (f) => {
        f.forEach((n, i) => {
          const s = String(n);
          if (nums[i] && nums[i].textContent !== s) nums[i].textContent = s;
        });
      });
    };
    for (const b of lvBtns) {
      b.addEventListener('click', () => {
        level = Number(b.dataset.story3Level) as Level3;
        for (const x of lvBtns) x.setAttribute('aria-pressed', String(x === b));
        showWhy();
        stage?.setLevel(level);
      });
    }
  }

  // ---- meaning panel: the sealed rule and the reading ----
  mean.append(el('h2', 'story-tag', t(k('story3.mean'))));
  const seal = el('div', 'story3-seal');
  seal.dataset.storySeal = '';
  const knot = el('span', 'story3-knot', '✓');
  knot.setAttribute('aria-hidden', 'true');
  const facts = el('div', 'story3-facts');
  facts.append(
    el('b', undefined, 'PREREGISTRO.md'),
    el('span', 'mono', short ? t(k('story3.seal.commit'), { h: short }) : t('prereg.unavailable')),
    el('span', 'mono', stamp.time ? sealWhen(stamp.time, getLang()) : t('prereg.unavailable')),
  );
  const commitHref = __REPO__ && stamp.hash ? `${__REPO__}/commit/${stamp.hash}` : '';
  const sealNote = fill('story-src-note', t(k('story3.seal.note')), {
    rule: link(t(k('story3.seal.rule')), `${BASE}PREREGISTRO.html`),
    commit: commitHref ? link(t(k('story3.seal.see')), commitHref) : short,
  });
  sealNote.id = 'story3-note-seal';
  seal.append(knot, facts, sourceI(sealNote, t(k('story3.seal.aria'))), sealNote);
  mean.append(seal, el('p', 'story3-nobody', t(k('story3.nobody'))), el('p', 'story-reading', readingOf(t('cover.answer'))));

  const next = el('button', 'story-next');
  next.type = 'button';
  next.textContent = t(k('story3.next'));
  next.addEventListener('click', () => document.getElementById('scene-4')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }));
  const foot = el('div', 'story2-foot');
  foot.append(next);
  host.append(panels, foot);
  mount?.();

  // ---- the rail follows the story; the fall from scene 2 follows the scroll ----
  const sync = scene3Rail(corpus, counts, short);
  let queued = false;
  const onScroll = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      stage?.onScroll();
      sync?.();
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    stage?.redraw();
    onScroll();
  });
  onScroll();
}

/** Keeps the shared rail on step 3 while scene 3 is the active one. Scene 2 owns steps 1 and 2: on leaving scene 3 the rail goes back
 *  to the step scene 2 would show, and its own bubble comes back. Returns the sync function, or null when there is no rail. */
function scene3Rail(corpus: Corpus | null, counts: [number, number, number] | null, short: string): (() => void) | null {
  const aside = document.getElementById('story-rail');
  const guideBox = aside?.querySelector<HTMLElement>('.story-guide');
  const host = document.getElementById('scene-3');
  if (!aside || !guideBox || !host) return null;
  const items = [...aside.querySelectorAll<HTMLLIElement>('.story-path > li')];
  const third = items[2]?.querySelector('a');
  if (third) third.href = '#scene-3';
  const g3 = hintGuide(
    t(k('story3.guide.q'), { n: corpus?.records ?? '' }),
    t(k('story3.guide.line')),
    counts
      ? [t(k('story3.hint.a'), { c: counts[0] }), t(k('story3.hint.b'), { ne: counts[2] }), t(k('story3.hint.c'), { h: short || '—' })]
      : [],
    (i, m) => t('guide.ask', { i, n: m }),
    (i, m) => t('guide.none', { i, n: m }),
    el('span'),
  );
  const bubble3 = g3.querySelector<HTMLElement>('.story-bubble') as HTMLElement;
  bubble3.hidden = true;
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
  // the guide keeps the height of its tallest bubble, so showing the step 3 bubble never moves the page (measured before any paint)
  const reserve = (): void => {
    guideBox.style.minHeight = '';
    const had = bubble3.isConnected;
    if (!had) guideBox.append(bubble3);
    const all = [...guideBox.querySelectorAll<HTMLElement>('.story-bubble')];
    const prev = all.map((b) => b.hidden);
    let max = 0;
    for (const b of all) {
      for (const x of all) x.hidden = x !== b;
      max = Math.max(max, guideBox.getBoundingClientRect().height);
    }
    all.forEach((b, i) => (b.hidden = prev[i]));
    if (!had) bubble3.remove();
    guideBox.style.minHeight = `${Math.ceil(max)}px`;
  };
  reserve();
  void document.fonts?.ready.then(reserve);
  window.addEventListener('resize', reserve);
  let on = false;
  return () => {
    const vh = window.innerHeight;
    if (scene3Active(host.getBoundingClientRect().top, vh)) {
      // re-applied on every frame: scene 2 may have just written its own step
      if (!bubble3.isConnected) guideBox.append(bubble3);
      for (const b of guideBox.querySelectorAll<HTMLElement>('.story-bubble')) b.hidden = b !== bubble3;
      if (!on || items[2]?.getAttribute('aria-current') !== 'step') mark(3);
      on = true;
    } else if (on) {
      on = false;
      for (const b of guideBox.querySelectorAll<HTMLElement>('.story-bubble')) b.hidden = b === bubble3;
      const s2 = document.getElementById('scene-2');
      mark(s2 ? activeScene(s2.getBoundingClientRect().top, vh) : 1);
    }
  };
}
