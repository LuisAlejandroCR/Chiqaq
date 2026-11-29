// story1.ts: scene 1 ("Learn") of the storytelling: orientation, guide, the "See results" skip, the play panel (3D khipu of QU1001
// by levels and a three-step game) and the challenge panel with the five-step path. Text lives in strings/story.ts.
import type { Corpus, KhipuView } from './types';
import { el } from './util';
import { t } from './i18n';
import type { Key } from './i18n';
import { guide, orientation, panel, pathList } from './story';
import { mountStage } from './storyStage';
import { KNOT_LEFT, KNOT_RIGHT, MOVER, GOALS, nextStep, totals } from './storyModel';
import type { Level, Step } from './storyModel';

const MODEL_URL = 'https://sketchfab.com/3d-models/quipu-b7be24a001f4425bb9d13d53b41c528f';

const k = (s: string): Key => s as Key;

function credit(): HTMLElement {
  const p = el('p', 'story-credit');
  for (const part of t(k('story.credit')).split(/(\{link\})/)) {
    if (part === '{link}') {
      const a = el('a', undefined, t(k('story.credit.link')));
      a.href = MODEL_URL;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      p.append(a);
    } else if (part) p.append(document.createTextNode(part));
  }
  return p;
}

export function buildScene1(host: HTMLElement, model: KhipuView | null, corpus: Corpus | null): void {
  host.setAttribute('aria-label', t(k('story.aria')));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = corpus ? corpus.records : null;

  const top = el('div', 'story-top');
  top.append(
    orientation({
      id: 'story-orient',
      step: 1,
      of: 5,
      name: t(k('story.name.1')),
      more: t(k('story.orient.more')),
      open: false,
      also: ['story-guide-line', 'story-chal-sub', 'story-goal-left', 'story-goal-right', ...[1, 2, 3, 4, 5].map((i) => `story-p${i}-sub`)],
    }),
  );
  const lead = el('div', 'story-lead');
  const skip = el('div', 'story-skip');
  const results = el('a', 'story-results', t(k('story.results')));
  results.href = '#ch3';
  skip.append(el('p', undefined, t(k('story.skip.ask'))), results);
  lead.append(guide(n === null ? t(k('story.guide.qNoN')) : t(k('story.guide.q'), { n }), t(k('story.guide.line')), 'story-guide-line', false), skip);

  const panels = el('div', 'story-panels');
  const play = panel('play', t(k('story.play')));
  const chal = panel('challenge', t(k('story.chal.label')));
  panels.append(play, chal);

  // ---- play panel ----
  const cords = model ? model.cords.map((c) => ({ order: c.order, value: c.value, rgb: c.rgb })) : [];
  const levels = el('div', 'story-levels');
  levels.setAttribute('role', 'group');
  levels.setAttribute('aria-label', t(k('story.lv.aria')));
  const canvas = el('canvas', 'story-stage');
  canvas.dataset.storyStage = '';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', t(k('story.canvas.aria')));
  const status = el('p', 'sr-only');
  status.setAttribute('role', 'status');
  const game = el('div', 'story-game');
  const steps = el('ol', 'story-steps');
  steps.setAttribute('aria-label', t(k('story.steps.aria')));
  for (const key of ['story.s1', 'story.s2', 'story.s3']) steps.append(el('li', undefined, t(k(key))));
  const tot = el('div', 'story-totals');
  tot.setAttribute('aria-live', 'polite');
  const cell = (side: 'left' | 'right'): HTMLElement => {
    const d = el('div');
    const v = el('b');
    v.dataset.storyTotal = side;
    const goal = el('small', undefined, t(k('story.goal'), { n: GOALS[side] }));
    goal.id = `story-goal-${side}`;
    goal.hidden = true;
    const src = el('button', 'story-src');
    src.type = 'button';
    src.setAttribute('aria-label', t(k('story.src.aria')));
    src.setAttribute('aria-expanded', 'false');
    src.setAttribute('aria-controls', 'story-src-note');
    const dot = el('span', undefined, 'i');
    dot.setAttribute('aria-hidden', 'true');
    src.append(dot);
    d.append(el('span', undefined, t(k(`story.${side}`))), v, goal, src);
    return d;
  };
  tot.append(cell('left'), cell('right'));
  const note = el('p', 'story-src-note');
  note.id = 'story-src-note';
  note.hidden = true;
  for (const part of t(k('story.src.note')).split(/(\{link\})/)) {
    if (part === '{link}') {
      const a = el('a', undefined, t(k('story.src.link')));
      a.href = `${import.meta.env.BASE_URL}PREREGISTRO.html`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      note.append(a);
    } else if (part) note.append(document.createTextNode(part));
  }
  const srcBtns = [...tot.querySelectorAll<HTMLButtonElement>('.story-src')];
  for (const b of srcBtns) {
    b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') !== 'true';
      note.hidden = !open;
      for (const x of srcBtns) x.setAttribute('aria-expanded', String(open));
    });
  }
  const go = el('button', 'story-go');
  go.type = 'button';
  game.append(steps, tot, note, go);
  play.append(el('h2', 'story-tag', t(k('story.play'))), levels, canvas, status, credit(), game);

  if (!model || !cords.length) {
    canvas.replaceWith(el('p', 'story-nodata', t(k('story.nodata'))));
  } else {
    const val = (o: number): number => cords.find((c) => c.order === o)?.value ?? 0;
    const gv = { mover: val(MOVER), left: val(KNOT_LEFT), right: val(KNOT_RIGHT) };
    let level: Level = 1;
    let step: Step = 0;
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
    );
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
    const items = [...steps.children] as HTMLElement[];
    const totalsEls = {
      left: tot.querySelector<HTMLElement>('[data-story-total="left"]') as HTMLElement,
      right: tot.querySelector<HTMLElement>('[data-story-total="right"]') as HTMLElement,
    };
    function sync(): void {
      lvBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(level === i + 1)));
      game.hidden = level !== 1;
      const tt = totals(step, gv);
      totalsEls.left.textContent = String(tt.left);
      totalsEls.right.textContent = String(tt.right);
      items.forEach((li, i) => {
        li.classList.toggle('ok', i < step);
        if (i === step) li.setAttribute('aria-current', 'step');
        else li.removeAttribute('aria-current');
      });
      go.textContent = t(k(`story.go.${step}`));
    }
    go.addEventListener('click', () => {
      step = step >= 3 ? 0 : nextStep(step);
      stage.setStep(step);
      sync();
    });
    sync();
  }

  // ---- challenge panel ----
  const tag = el('h2', 'story-tag');
  const dot = el('span', undefined, ' · ');
  dot.setAttribute('aria-hidden', 'true');
  tag.append(t(k('story.chal.lv')), dot, t(k('story.chal.kind')));
  const sub = el('p', 'story-sub', n === null ? t(k('story.chal.subNoN')) : t(k('story.chal.sub'), { n }));
  sub.id = 'story-chal-sub';
  sub.hidden = true;
  chal.append(
    tag,
    el('p', 'story-q', t(k('story.chal.q'))),
    sub,
    pathList(
      [1, 2, 3, 4, 5].map((i) => ({ name: t(k(`story.p${i}`)), sub: t(k(`story.p${i}.sub`)), subId: `story-p${i}-sub` })),
      0,
    ),
  );

  host.append(top, lead, panels);
}
