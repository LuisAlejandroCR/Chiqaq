// story1.ts: scene 1 ("Learn") of the storytelling: the "Challenge 1" rail (index of the five scenes, with the guide and its hints),
// the "See results" skip, the play panel (3D khipu of QU1001 by levels, map-like zoom and the game played by hand: drag cord 13,
// knot 25 and 11 with steppers, verify the sums) and the challenge panel ("How it is read" and the history timeline).
import type { Corpus, KhipuView } from './types';
import { el } from './util';
import { getLang, t } from './i18n';
import type { Key } from './i18n';
import { hintGuide, panel, rail } from './story';
import { guideFigure } from './guide';
import { hintTexts } from './reto';
import { TIMELINE } from './timeline';
import { milestoneArt } from './storyTimelineArt';
import { mountStage } from './storyStage';
import { BLOCK_LEFT, BLOCK_RIGHT, GOALS, KNOT_LEFT, KNOT_RIGHT, MOVER, ZOOM_STEP, handTotals, knotGoal, knotsDone, stepKnot, sumLine } from './storyModel';
import type { Knots, Level, Step } from './storyModel';

const MODEL_URL = 'https://sketchfab.com/3d-models/quipu-b7be24a001f4425bb9d13d53b41c528f';
const SAFE = /^https:\/\//;

const k = (s: string): Key => s as Key;

/** Text with a {link} slot: the slot becomes a link that opens in a new tab. */
function withLink(cls: string, text: string, label: string, href: string): HTMLElement {
  const p = el('p', cls);
  for (const part of text.split(/(\{link\})/)) {
    if (part === '{link}') {
      const a = el('a', undefined, label);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      p.append(a);
    } else if (part) p.append(document.createTextNode(part));
  }
  return p;
}

/** A source "i": a 22 px circle inside a 44 px touch area that shows or hides one note. */
function srcButton(label: string, note: HTMLElement): HTMLButtonElement {
  const b = el('button', 'story-src');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', note.id);
  const dot = el('span', undefined, 'i');
  dot.setAttribute('aria-hidden', 'true');
  b.append(dot);
  return b;
}

/** Level 2 of the challenge panel, "The history": the dated milestones of timeline.ts, each with a link to its source. */
function history(): HTMLElement {
  const lang = getLang();
  const d = el('details', 'story-hist');
  d.dataset.storyTimeline = '';
  const sum = el('summary', undefined, t(k('story.hist')));
  const ol = el('ol', 'story-tl');
  ol.setAttribute('aria-label', t(k('story.hist.aria')));
  TIMELINE.forEach((m, i) => {
    const li = el('li');
    const body = el('div', 'story-tl-body');
    const ref = m.refs.find((r) => r.href && SAFE.test(r.href));
    body.append(el('b', 'story-tl-year', m.year[lang]), document.createTextNode(` ${m.text[lang].replace(/\*/g, '')} `));
    if (ref?.href) {
      const a = el('a', 'story-tl-src', t('onboard.src'));
      a.href = ref.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.title = ref.cite;
      body.append(a);
    }
    li.append(milestoneArt(i), body);
    ol.append(li);
  });
  ol.hidden = true; // closed: hidden from every reader until the summary opens it
  d.addEventListener('toggle', () => (ol.hidden = !d.open));
  d.append(sum, ol);
  return d;
}

/** "How it is read": the three rules of the event organization, with their source behind an "i". */
function howRead(): HTMLElement {
  const box = el('section', 'story-read');
  const head = el('div', 'story-read-head');
  const h = el('h3', undefined, t(k('story.read.h')));
  h.id = 'story-read-h';
  box.setAttribute('aria-labelledby', h.id);
  const note = el('p', 'story-src-note mono', t('onboard.cite'));
  note.id = 'story-read-note';
  note.hidden = true;
  const i = srcButton(t(k('story.read.src.aria')), note);
  i.addEventListener('click', () => {
    const open = i.getAttribute('aria-expanded') !== 'true';
    i.setAttribute('aria-expanded', String(open));
    note.hidden = !open;
  });
  head.append(h, i);
  const ul = el('ul', 'story-rules');
  for (const key of ['read.left', 'read.group', 'read.order']) ul.append(el('li', undefined, t(k(key))));
  box.append(head, ul, note);
  return box;
}

export function buildScene1(host: HTMLElement, model: KhipuView | null, corpus: Corpus | null): void {
  host.setAttribute('aria-label', t(k('story.aria')));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wide = window.matchMedia('(min-width: 1024px)');
  const n = corpus ? corpus.records : null;

  // ---- the rail (outside the scene section, so later scenes share it) ----
  const guide = hintGuide(
    n === null ? t(k('story.guide.qNoN')) : t(k('story.guide.q'), { n }),
    t(k('story.guide.line')),
    hintTexts(corpus),
    (i, m) => t('guide.ask', { i, n: m }),
    (i, m) => t('guide.none', { i, n: m }),
    guideFigure('story-girl'),
  );
  const hrefs = ['#scene-1', '#ch1', '#ch3', '#ch4', '#closing'];
  const aside = rail(
    {
      kicker: t('reto.kicker'),
      badge: t('reto.step', { i: 1, n: 5 }),
      name: t(k('story.name.1')),
      title: t('reto.title'),
      place: t('reto.place'),
      steps: [1, 2, 3, 4, 5].map((i) => ({ name: t(k(`story.p${i}`)), sub: t(k(`story.p${i}.sub`)), href: hrefs[i - 1] })),
      current: 0,
      iLabel: t(k('story.rail.i.aria')),
      label: t(k('story.rail.aria')),
      guide,
    },
    wide,
  );
  const frame = el('div', 'story-frame');
  host.before(frame);
  frame.append(aside, host);

  const lead = el('div', 'story-lead');
  const skip = el('div', 'story-skip');
  const results = el('a', 'story-results', t(k('story.results')));
  results.href = '#ch3';
  skip.append(el('p', undefined, t(k('story.skip.ask'))), results);
  lead.append(skip);

  const panels = el('div', 'story-panels');
  const play = panel('play', t(k('story.play')));
  const chal = panel('challenge', t(k('story.chal.label')));
  panels.append(play, chal);

  // ---- play panel ----
  const cords = model ? model.cords.map((c) => ({ order: c.order, value: c.value, rgb: c.rgb })) : [];
  const levels = el('div', 'story-levels');
  levels.setAttribute('role', 'group');
  levels.setAttribute('aria-label', t(k('story.lv.aria')));
  const box = el('div', 'story-stagebox');
  const canvas = el('canvas', 'story-stage');
  canvas.dataset.storyStage = '';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', t(k('story.canvas.aria')));
  const zoomBar = el('div', 'story-zoom');
  zoomBar.setAttribute('role', 'group');
  zoomBar.setAttribute('aria-label', t(k('story.zoom.aria')));
  const zoomBtn = (kind: 'in' | 'out' | 'reset', glyph: string): HTMLButtonElement => {
    const b = el('button', 'story-zoom-btn');
    b.type = 'button';
    b.dataset.storyZoom = kind;
    b.setAttribute('aria-label', t(k(`story.zoom.${kind}`)));
    b.title = t(k(`story.zoom.${kind}`));
    const g = el('span', undefined, glyph);
    g.setAttribute('aria-hidden', 'true');
    b.append(g);
    zoomBar.append(b);
    return b;
  };
  const zIn = zoomBtn('in', '+');
  const zOut = zoomBtn('out', '−');
  const zReset = zoomBtn('reset', '⊕');
  box.append(canvas, zoomBar);
  const status = el('p', 'sr-only');
  status.setAttribute('role', 'status');

  const game = el('div', 'story-game');
  const steps = el('ol', 'story-steps');
  steps.setAttribute('aria-label', t(k('story.steps.aria')));
  for (const key of ['story.s1', 'story.s2', 'story.s3']) {
    const li = el('li');
    li.append(el('span', 'story-step-t', t(k(key))));
    steps.append(li);
  }

  // steppers of step 2, under the stage: cord 25 (left block) and cord 11 (right block)
  const knotsRow = el('div', 'story-knots');
  const stepper = (cord: number): { count: HTMLElement; minus: HTMLButtonElement; plus: HTMLButtonElement } => {
    const row = el('div', 'story-knot');
    const mk = (dir: '+' | '-'): HTMLButtonElement => {
      const b = el('button', 'story-knot-btn');
      b.type = 'button';
      b.dataset.storyKnot = String(cord);
      b.dataset.dir = dir;
      b.setAttribute('aria-label', t(k(dir === '+' ? 'story.knot.add' : 'story.knot.del'), { n: cord }));
      const g = el('span', undefined, dir === '+' ? '+' : '−');
      g.setAttribute('aria-hidden', 'true');
      b.append(g);
      return b;
    };
    const minus = mk('-');
    const plus = mk('+');
    const count = el('span', 'story-knot-n mono');
    row.append(el('span', 'story-knot-name', t(k('story.knot.cord'), { n: cord })), minus, count, plus);
    knotsRow.append(row);
    return { count, minus, plus };
  };
  const sLeft = stepper(KNOT_LEFT);
  const sRight = stepper(KNOT_RIGHT);

  const tot = el('div', 'story-totals');
  tot.setAttribute('aria-live', 'polite');
  const note = withLink('story-src-note', t(k('story.src.note')), t(k('story.src.link')), `${import.meta.env.BASE_URL}PREREGISTRO.html`);
  note.id = 'story-src-note';
  note.hidden = true;
  const goals: HTMLElement[] = [];
  const cell = (side: 'left' | 'right'): HTMLElement => {
    const d = el('div');
    const v = el('b');
    v.dataset.storyTotal = side;
    const goal = el('small', undefined, t(k('story.goal'), { n: GOALS[side] }));
    goals.push(goal);
    d.append(el('span', undefined, t(k(`story.${side}`))), v, goal, srcButton(t(k('story.src.aria')), note));
    return d;
  };
  tot.append(cell('left'), cell('right'));
  const srcBtns = [...tot.querySelectorAll<HTMLButtonElement>('.story-src')];
  for (const b of srcBtns) {
    b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') !== 'true';
      note.hidden = !open;
      for (const x of srcBtns) x.setAttribute('aria-expanded', String(open));
    });
  }

  // step 3: the sums of each block, one line per block, with the real cords of QU1001
  const sum = el('div', 'story-sum');
  sum.setAttribute('role', 'group');
  sum.setAttribute('aria-label', t(k('story.sum.aria')));
  sum.tabIndex = -1;
  const sumRow = (side: 'left' | 'right', orders: number[]): void => {
    const line = sumLine(orders, cords);
    const p = el('p', 'story-sum-line');
    p.append(el('span', 'sr-only', `${t(k(`story.${side}`))}: `));
    const terms = el('span', 'story-sum-terms');
    line.terms.forEach((v, i) => {
      if (i) terms.append(el('span', 'sr-only', ` ${t(k('story.sum.plus'))} `));
      terms.append(el('span', 'story-sum-t', String(v)));
    });
    p.append(terms, el('span', 'story-sum-eq', ` = ${line.total}`));
    sum.append(p);
  };
  sumRow('left', BLOCK_LEFT);
  sumRow('right', BLOCK_RIGHT);

  const go = el('button', 'story-go');
  go.type = 'button';
  game.append(steps, tot, note, sum, go);
  play.append(el('h2', 'story-tag', t(k('story.play'))), levels, box, knotsRow, status, withLink('story-credit', t(k('story.credit')), t(k('story.credit.link')), MODEL_URL), game);

  if (!model || !cords.length) {
    box.replaceWith(el('p', 'story-nodata', t(k('story.nodata'))));
    knotsRow.hidden = true;
  } else {
    const val = (o: number): number => cords.find((c) => c.order === o)?.value ?? 0;
    const gv = { mover: val(MOVER), left: val(KNOT_LEFT), right: val(KNOT_RIGHT) };
    const goal: Knots = { left: knotGoal(gv.left), right: knotGoal(gv.right) };
    let level: Level = 1;
    let step: Step = 0;
    let knots: Knots = { left: 0, right: 0 };
    const say = (key: string): void => {
      status.textContent = t(k(key));
    };
    const stage = mountStage(
      canvas,
      status,
      cords,
      {
        noKnots: t(k('story.noKnots')),
        more: (c) => t(k('story.more'), { n: c }),
        idle: t(k('story.idle')),
        picked: (order, value) => (value ? t(k('story.picked'), { order, value }) : t(k('story.picked.none'), { order })),
      },
      reduced,
      {
        onDrop: (past) => {
          if (step !== 0) return;
          if (past) {
            toStep(1);
            say('story.drop.ok');
          } else say('story.drop.back');
        },
      },
    );
    const toStep = (s: Step): void => {
      step = s;
      stage.setKnots(knots);
      stage.setStep(s);
      sync();
    };
    zIn.addEventListener('click', () => stage.zoomBy(ZOOM_STEP));
    zOut.addEventListener('click', () => stage.zoomBy(1 / ZOOM_STEP));
    zReset.addEventListener('click', () => stage.resetZoom());
    const lvBtns = ([1, 2, 3] as Level[]).map((l) => {
      const b = el('button', 'story-level');
      b.type = 'button';
      b.dataset.storyLevel = String(l);
      const num = el('span', undefined, String(l));
      num.setAttribute('aria-hidden', 'true');
      b.append(num, document.createTextNode(` ${t(k(`story.lv.${l}`))}`));
      b.addEventListener('click', () => {
        level = l;
        stage.setLevel(l);
        sync();
      });
      levels.append(b);
      return b;
    });
    const knot = (side: 'left' | 'right', dir: 1 | -1): void => {
      if (step !== 1) return;
      knots = { ...knots, [side]: stepKnot(knots[side], dir) };
      stage.setKnots(knots);
      const cord = side === 'left' ? KNOT_LEFT : KNOT_RIGHT;
      status.textContent = t(k('story.knot.now'), { n: cord, k: knots[side], g: goal[side] });
      if (knotsDone(knots, goal)) {
        toStep(2);
        say('story.knots.ok');
      } else sync();
    };
    sLeft.plus.addEventListener('click', () => knot('left', 1));
    sLeft.minus.addEventListener('click', () => knot('left', -1));
    sRight.plus.addEventListener('click', () => knot('right', 1));
    sRight.minus.addEventListener('click', () => knot('right', -1));

    const items = [...steps.children] as HTMLElement[];
    const totalsEls = {
      left: tot.querySelector<HTMLElement>('[data-story-total="left"]') as HTMLElement,
      right: tot.querySelector<HTMLElement>('[data-story-total="right"]') as HTMLElement,
    };
    function sync(): void {
      lvBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(level === i + 1)));
      game.hidden = level !== 1;
      knotsRow.hidden = level !== 1 || step !== 1;
      const tt = handTotals(step, gv, knots);
      totalsEls.left.textContent = String(tt.left);
      totalsEls.right.textContent = String(tt.right);
      for (const g of goals) g.hidden = step >= 3;
      for (const [s, side] of [[sLeft, 'left'], [sRight, 'right']] as const) {
        s.count.textContent = `${knots[side]}/${goal[side]}`;
        s.minus.disabled = knots[side] <= 0;
      }
      items.forEach((li, i) => {
        li.classList.toggle('ok', i < step);
        if (i === step) li.setAttribute('aria-current', 'step');
        else li.removeAttribute('aria-current');
        li.firstElementChild?.classList.toggle('sr-only', i !== step); // only the current step is spelled out
      });
      sum.hidden = step < 3;
      go.textContent = t(k(`story.go.${step}`));
      go.classList.toggle('story-verify', step === 2);
    }
    go.addEventListener('click', () => {
      if (step === 0) {
        toStep(1);
        say('story.drop.ok');
      } else if (step === 1) {
        knots = { ...goal };
        toStep(2);
        say('story.knots.ok');
      } else if (step === 2) toStep(3);
      else {
        knots = { left: 0, right: 0 };
        toStep(0);
      }
    });
    sync();
  }

  // ---- challenge panel: the challenge, how it is read and, one level down, the history ----
  const tag = el('h2', 'story-tag');
  const dot = el('span', undefined, ' · ');
  dot.setAttribute('aria-hidden', 'true');
  tag.append(t(k('story.chal.lv')), dot, t(k('story.chal.kind')));
  chal.append(tag, el('p', 'story-q', t(k('story.chal.q'))), howRead(), history());

  host.append(lead, panels);
}
