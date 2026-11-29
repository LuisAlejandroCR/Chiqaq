// signature.ts: chapter 1, "The signature": S1 gaps open, S2 color runs light up, gold sums count to the fixture values, state vs local block.
import type { KhipuView } from './types';
import { KhipuCanvas } from './khipuCanvas';
import { LOCAL_CORDS, STATE_CORDS, groupLabel, isModel, sumCords } from './model';
import { anchors } from './anchors';
import { countTo, el, fixed, fmt, reduced, svg } from './util';
import { labelRows } from './storyModel';
import { clamp01, onScroll, state as scr } from './scroll';
import { t } from './i18n';

type Stage = 1 | 2 | 3;
const OVERLAY_H = 110;

export function buildSignature(host: HTMLElement, maybe: KhipuView | null): void {
  const eyebrow = el('p', 'eyebrow', t('eyebrow', { n: 1 }));
  host.append(eyebrow);
  if (!maybe || !isModel(maybe)) {
    const h = el('h2', undefined, t('sig.title'));
    h.id = 'h1';
    host.append(h, el('p', 'errbox', t('sig.noModel')));
    return;
  }
  const view: KhipuView = maybe;
  const grid = el('div', 'sig-grid');
  const stageBox = el('div', 'sig-stage');
  const steps = el('div', 'sig-steps');
  const seg = el('div', 'seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', t('sig.stageAria'));
  const labels = [t('sig.stage1'), t('sig.stage2'), t('sig.stage3')];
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
  const replay = el('button', 'btn', t('sig.replay'));
  replay.type = 'button';
  steps.append(seg, replay);
  stageBox.append(steps);

  // S1 boundaries: after the last cord of each S1 group
  const bounds: number[] = [];
  view.cords.forEach((c, i) => {
    const nx = view.cords[i + 1];
    if (nx && nx.group_s1 !== c.group_s1) bounds.push(i);
  });
  stageBox.append(el('p', 'viewer-hint', t('viewer.hint')));
  const canvas = new KhipuCanvas(stageBox, view, {
    height: 300,
    label: t('sig.label', { id: view.id }),
    gapBoundaries: bounds,
    extraBottom: OVERLAY_H,
    minCell: 30,
  });
  anchors.ch1 = canvas;
  const overlay = svg('svg', { class: 'overlay', 'aria-hidden': 'true' });
  canvas.track.append(overlay);

  // text under the khipu
  const h2 = el('h2', undefined, t('sig.title'));
  h2.id = 'h1';
  const lede = el('p', 'lede', t('sig.lede'));
  stageBox.append(el('div', undefined), h2, lede);

  // blocks panel
  const panel = el('aside', 'panel blocks');
  panel.setAttribute('aria-label', t('sig.panelAria'));
  const state = sumCords(view, STATE_CORDS);
  const local = sumCords(view, LOCAL_CORDS);
  const resid = sumCords(view, [22, 23, 24]);
  const mkRow = (name: string, v: number | null): { row: HTMLElement; num: HTMLElement; bar: HTMLElement } => {
    const row = el('div', 'block-row');
    row.append(el('div', 'lbl', name));
    const num = el('div', 'big');
    num.textContent = v === null ? t('na') : fmt(v);
    const bar = el('div', 'block-bar');
    row.append(num, bar);
    return { row, num, bar };
  };
  const rs = mkRow(t('sig.stateBlock'), state);
  const rl = mkRow(t('sig.localBlock'), local);
  const h3 = el('h3', undefined, t('sig.twoBlocks'));
  const diff = el('p', 'block-diff');
  if (state !== null && local !== null) {
    const big = Math.max(state, local);
    const d = Math.abs(state - local);
    diff.textContent = t('sig.diff', { d: fmt(d), pct: fixed((d / big) * 100, 1) }) + (resid !== null ? t('sig.resid', { r: fmt(resid) }) : '');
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
    const groups = groupsFor(s).map((g, gi) => ({
      from: g.from,
      to: g.to,
      sum: g.sum,
      name: t('sig.group', { n: s === 1 ? gi + 1 : view.cords[g.from - 1].group_s2 ?? gi + 1 }),
      sub: s !== 1 ? groupLabel(view, g.from) : undefined,
    }));
    const h = drawGroupOverlay(overlay, canvas, groups, open, animate);
    overlay.style.top = `${canvas.height}px`;
    canvas.track.style.height = `${canvas.height + Math.max(OVERLAY_H, h)}px`;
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

/** One group under the khipu: its cords (orders, inclusive), its sum, its name and an optional second line. */
export interface OverlayGroup {
  from: number;
  to: number;
  sum: number | null;
  name: string;
  sub?: string;
  /** CSS color of the bar and the sum (default: the gold of the chapter) */
  color?: string;
  /** a bar without text (a lone cord of a block whose label sits elsewhere) */
  bare?: boolean;
  /** dims the bar (the cords above are dimmed too); the text keeps its contrast */
  faint?: boolean;
}

const ROW_H = 52;

/** The gold bars of chapter 1 under each group, with its sum (marked [data-story-sum]) and its name; a label that would collide
 *  with its neighbour drops to the next row, joined to its bar by a thin tick. Returns the height the overlay needs. */
export function drawGroupOverlay(
  overlay: SVGSVGElement,
  canvas: KhipuCanvas,
  groups: OverlayGroup[],
  open: boolean,
  animate: boolean,
  stagger = 40,
  names?: HTMLCanvasElement,
): number {
  // names (and second lines) go to a canvas when one is given (story scene 2: the sums stay text, the names are drawing)
  const painted: { x: number; y: number; text: string }[] = [];
  overlay.replaceChildren();
  overlay.setAttribute('width', String(canvas.width));
  const y = 14;
  const cell = canvas.cellWidth;
  const spans = groups.map((g) => {
    const x1 = canvas.finalX(g.from - 1, open) - cell * 0.42;
    const x2 = canvas.finalX(g.to - 1, open) + cell * 0.42;
    const sum = g.sum === null ? t('na') : fmt(g.sum);
    const w = g.bare ? 0 : Math.max(sum.length * 9.8, g.name.length * 8.6, (g.sub ?? '').length * 8.6) + 6;
    return { g, x1, x2, cx: (x1 + x2) / 2, sum, w };
  });
  const textual = spans.filter((s) => !s.g.bare);
  const rows = labelRows(textual.map((s) => ({ x: s.cx, w: s.w })), 8);
  const rowOf = new Map(textual.map((s, i) => [s, rows[i]]));
  let bottom = y + 10;
  spans.forEach((s, gi) => {
    const { g, x1, x2, cx } = s;
    const bar = svg('rect', { x: x1, y, width: Math.max(4, x2 - x1), height: 6, rx: 1, class: 'gold-bar' });
    if (g.color) bar.style.fill = g.color;
    if (g.faint) bar.style.opacity = '0.45';
    overlay.append(bar);
    const parts: SVGElement[] = [bar];
    if (!g.bare) {
      const dy = (rowOf.get(s) ?? 0) * ROW_H;
      if (dy) {
        const tick = svg('line', { x1: cx, x2: cx, y1: y + 8, y2: y + dy + 12, class: 'gold-tick' });
        if (g.color) tick.style.stroke = g.color;
        overlay.append(tick);
        parts.push(tick);
      }
      const txt = svg('text', { x: cx, y: y + 28 + dy, 'text-anchor': 'middle', class: 'gold-txt' });
      txt.dataset.storySum = '';
      if (g.color) txt.style.fill = g.color;
      txt.textContent = s.sum;
      overlay.append(txt);
      parts.push(txt);
      if (names) painted.push({ x: cx, y: y + 46 + dy, text: g.name });
      else {
        const lbl = svg('text', { x: cx, y: y + 46 + dy, 'text-anchor': 'middle', class: 'gold-lbl' });
        lbl.textContent = g.name;
        overlay.append(lbl);
        parts.push(lbl);
      }
      bottom = Math.max(bottom, y + 52 + dy);
      if (g.sub) {
        if (names) painted.push({ x: cx, y: y + 62 + dy, text: g.sub });
        else {
          const lbl2 = svg('text', { x: cx, y: y + 62 + dy, 'text-anchor': 'middle', class: 'gold-lbl' });
          lbl2.textContent = g.sub;
          overlay.append(lbl2);
          parts.push(lbl2);
        }
        bottom = Math.max(bottom, y + 68 + dy);
      }
      if (animate && g.sum !== null) countTo(txt, g.sum, 400);
    }
    const show = (): void => parts.forEach((p) => p.classList.add('on'));
    if (animate) window.setTimeout(show, 40 + gi * stagger);
    else show();
  });
  overlay.setAttribute('height', String(bottom + 6));
  if (names) paintNames(names, painted, canvas.width, bottom + 6);
  return bottom + 6;
}

/** Font size (CSS px) of the group names painted on a canvas: the mono 14 px of the chapter labels. */
export const NAME_PX = 14;

function paintNames(c: HTMLCanvasElement, items: { x: number; y: number; text: string }[], w: number, h: number): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  c.style.width = `${w}px`;
  c.style.height = `${h}px`;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const cs = getComputedStyle(c);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = `500 ${NAME_PX}px ${cs.getPropertyValue('--font-mono').trim() || 'ui-monospace, monospace'}`;
  ctx.fillStyle = cs.getPropertyValue('--ink-muted').trim() || '#5e554b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // a patch in the panel color under each name keeps it clear of the bar ticks behind it
  const ink = ctx.fillStyle;
  ctx.fillStyle = cs.getPropertyValue('--surface').trim() || '#fbf7f0';
  for (const it of items) {
    const tw = ctx.measureText(it.text).width;
    ctx.fillRect(it.x - tw / 2 - 3, it.y - NAME_PX, tw + 6, NAME_PX + 5);
  }
  ctx.fillStyle = ink;
  for (const it of items) ctx.fillText(it.text, it.x, it.y);
}
