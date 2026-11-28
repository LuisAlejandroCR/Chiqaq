// signature.ts: chapter 1, "The signature": S1 gaps open, S2 color runs light up, gold sums count to the fixture values, state vs local block.
import type { KhipuView } from './types';
import { KhipuCanvas } from './khipuCanvas';
import { LOCAL_CORDS, STATE_CORDS, groupLabel, isModel, sumCords } from './model';
import { anchors } from './anchors';
import { countTo, el, fmt, reduced, svg } from './util';
import { clamp01, onScroll, state as scr } from './scroll';

type Stage = 1 | 2 | 3;
const OVERLAY_H = 110;

export function buildSignature(host: HTMLElement, maybe: KhipuView | null): void {
  const eyebrow = el('p', 'eyebrow', 'Chapter 1');
  host.append(eyebrow);
  if (!maybe || !isModel(maybe)) {
    const h = el('h2', undefined, 'The signature');
    h.id = 'h1';
    host.append(h, el('p', 'errbox', 'The QU1001 model view is not loaded, so the signature cannot be drawn.'));
    return;
  }
  const view: KhipuView = maybe;
  const grid = el('div', 'sig-grid');
  const stageBox = el('div', 'sig-stage');
  const steps = el('div', 'sig-steps');
  const seg = el('div', 'seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', 'Signature stage');
  const labels = ['1 · Spatial (S1)', '2 · Color runs (S2)', '3 · Blocks'];
  const btns = labels.map((l, i) => {
    const b = el('button', undefined, l);
    b.type = 'button';
    b.addEventListener('click', () => {
      cancelAuto();
      go((i + 1) as Stage);
    });
    seg.append(b);
    return b;
  });
  const replay = el('button', 'btn', 'Replay');
  replay.type = 'button';
  steps.append(seg, replay);
  stageBox.append(steps);

  // S1 boundaries: after the last cord of each S1 group
  const bounds: number[] = [];
  view.cords.forEach((c, i) => {
    const nx = view.cords[i + 1];
    if (nx && nx.group_s1 !== c.group_s1) bounds.push(i);
  });
  const canvas = new KhipuCanvas(stageBox, view, {
    height: 300,
    label: `${view.id} signature`,
    gapBoundaries: bounds,
    extraBottom: OVERLAY_H,
    minCell: 30,
  });
  anchors.ch1 = canvas;
  const overlay = svg('svg', { class: 'overlay', 'aria-hidden': 'true' });
  canvas.track.append(overlay);

  // text under the khipu
  const h2 = el('h2', undefined, 'The signature');
  h2.id = 'h1';
  const lede = el(
    'p',
    'lede',
    'Before searching anything, the model has to be read. Spatial groups come from the empty space between cords; color runs come from the alternating color of the cords in the middle of the record. Their sums are the numbers the search looks for.',
  );
  stageBox.append(el('div', undefined), h2, lede);

  // blocks panel
  const panel = el('aside', 'panel blocks');
  panel.setAttribute('aria-label', 'State and local blocks');
  const state = sumCords(view, STATE_CORDS);
  const local = sumCords(view, LOCAL_CORDS);
  const resid = sumCords(view, [22, 23, 24]);
  const mkRow = (name: string, v: number | null): { row: HTMLElement; num: HTMLElement; bar: HTMLElement } => {
    const row = el('div', 'block-row');
    row.append(el('div', 'lbl', name));
    const num = el('div', 'big');
    num.textContent = v === null ? 'n/a' : fmt(v);
    const bar = el('div', 'block-bar');
    row.append(num, bar);
    return { row, num, bar };
  };
  const rs = mkRow('State block · cords 1–6 and 25', state);
  const rl = mkRow('Local block · cords 7–21 and 26', local);
  const h3 = el('h3', undefined, 'Two blocks');
  const diff = el('p', 'block-diff');
  if (state !== null && local !== null) {
    const big = Math.max(state, local);
    const d = Math.abs(state - local);
    diff.textContent = `Difference ${fmt(d)} · ${((d / big) * 100).toFixed(1)} % of the larger block.${resid !== null ? ` Residual cords 22–24: ${fmt(resid)}.` : ''}`;
    const scale = (b: HTMLElement, v: number): void => {
      b.style.width = `${(v / big) * 100}%`;
    };
    scale(rs.bar, state);
    scale(rl.bar, local);
  }
  panel.append(h3, rs.row, rl.row, diff);
  grid.append(stageBox, panel);
  host.append(grid);

  // ---- stage logic ----
  let stage: Stage = 3;
  let drawn: 1 | 2 | 0 = 0;
  let timers: number[] = [];
  const cancelAuto = (): void => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  const later = (fn: () => void, ms: number): void => {
    timers.push(window.setTimeout(fn, ms));
  };
  const groupsFor = (s: Stage) =>
    s === 1
      ? view.groups.filter((g) => g.seg === 'S1')
      : view.groups.filter((g) => g.seg === 'S2' && g.from >= 7 && g.to <= 21);

  function drawOverlay(s: Stage, animate: boolean): void {
    const open = s === 1;
    overlay.replaceChildren();
    overlay.setAttribute('width', String(canvas.width));
    overlay.setAttribute('height', String(OVERLAY_H));
    overlay.style.top = `${canvas.height}px`;
    const y = 14;
    const cell = canvas.cellWidth;
    groupsFor(s).forEach((g, gi) => {
      const x1 = canvas.finalX(g.from - 1, open) - cell * 0.42;
      const x2 = canvas.finalX(g.to - 1, open) + cell * 0.42;
      const bar = svg('rect', { x: x1, y, width: Math.max(4, x2 - x1), height: 6, rx: 1, class: 'gold-bar' });
      const cx = (x1 + x2) / 2;
      const txt = svg('text', { x: cx, y: y + 28, 'text-anchor': 'middle', class: 'gold-txt' });
      const nCord = view.cords[g.from - 1];
      const num = s === 1 ? gi + 1 : nCord.group_s2 ?? gi + 1;
      const narrow = x2 - x1 < 64 && gi % 2 === 1;
      const lbl = svg('text', { x: cx, y: y + (narrow ? 62 : 46), 'text-anchor': 'middle', class: 'gold-lbl' });
      lbl.textContent = `Group ${num}`;
      overlay.append(bar, txt, lbl);
      let lbl2: SVGTextElement | null = null;
      if (s !== 1) {
        lbl2 = svg('text', { x: cx, y: y + (narrow ? 62 : 46) + 13, 'text-anchor': 'middle', class: 'gold-lbl' });
        lbl2.textContent = groupLabel(view, g.from);
        overlay.append(lbl2);
      }
      const show = (): void => {
        bar.classList.add('on');
        txt.classList.add('on');
        lbl.classList.add('on');
        lbl2?.classList.add('on');
        if (g.sum === null) txt.textContent = 'n/a';
        else if (animate) countTo(txt, g.sum, 900);
        else txt.textContent = fmt(g.sum);
      };
      if (animate) window.setTimeout(show, 80 + gi * 90);
      else show();
    });
  }

  function go(s: Stage): void {
    stage = s;
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === s)));
    const animate = !reduced();
    const which = s === 1 ? 1 : 2;
    if (which !== drawn) {
      drawn = which;
      if (which === 1) {
        canvas.setDim(null);
        canvas.setGap(true, 900);
        overlay.replaceChildren();
        later(() => drawOverlay(1, animate), animate ? 750 : 0);
      } else {
        canvas.setDim(new Set(view.cords.filter((c) => c.order >= 7 && c.order <= 21).map((c) => c.order)));
        canvas.setGap(false, 900);
        overlay.replaceChildren();
        later(() => drawOverlay(2, animate), animate ? 750 : 0);
      }
    }
    const showBlocks = s === 3;
    panel.classList.toggle('shown', showBlocks || !animate);
    if (showBlocks && state !== null && local !== null) {
      if (animate) {
        countTo(rs.num, state, 900);
        countTo(rl.num, local, 900);
      } else {
        rs.num.textContent = fmt(state);
        rl.num.textContent = fmt(local);
      }
    }
  }
  canvas.onLayout = () => {
    if (stage) drawOverlay(stage === 1 ? 1 : 2, false);
  };

  function play(): void {
    cancelAuto();
    if (reduced()) {
      go(3);
      return;
    }
    go(1);
    later(() => go(2), 3200);
    later(() => go(3), 6200);
  }
  replay.addEventListener('click', play);
  // scroll-linked: on wide screens the stage is pinned (CSS sticky) and the scroll position inside the pin picks the stage;
  // reduced motion gets the complete still version (stage 3 with everything drawn)
  const pre = (): void => {
    cancelAuto();
    stage = 1;
    drawn = 0;
    btns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    canvas.setDim(null);
    canvas.setGap(true, 0);
    overlay.replaceChildren();
  };
  if (reduced()) {
    go(3);
    return;
  }
  pre();
  const wide = window.matchMedia('(min-width: 721px)');
  let scrollStage = -1;
  let p = 0;
  onScroll({
    read: () => {
      const r = grid.getBoundingClientRect();
      if (wide.matches) {
        const room = Math.max(1, r.height - stageBox.offsetHeight);
        p = clamp01((stickTop() - r.top) / room);
      } else {
        const sr = stageBox.getBoundingClientRect();
        p = clamp01((scr.vh * 0.9 - sr.top) / (sr.height + scr.vh * 0.1));
      }
    },
    write: () => {
      const next = p < 0.08 ? 0 : p < 0.42 ? 1 : p < 0.74 ? 2 : 3;
      if (next === scrollStage) return;
      scrollStage = next;
      if (next === 0) pre();
      else go(next as Stage);
    },
  });
}

/** Distance from the viewport top where a pinned stage sticks (header height plus a small gap). */
function stickTop(): number {
  return (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64) + 12;
}
