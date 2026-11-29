// story2Stage.ts: the khipu of story scene 2 (QU1001 by levels), drawn with the 2D khipu of the old chapter 1 (khipuCanvas.ts: light
// outlined cords in their real colors, knots as beads, the tie bead, the oval long knot, a gentle sway that never leaves the lane) and
// its gold group bars (signature.ts): level 1 opens the spatial gaps (S1), level 2 lights the color runs (S2), level 3 shows the
// blocks. A picked block keeps its cords and dims the rest. The travel from scene 1 brings the cords in by groups, tied to the scroll.
// "See data" off leaves only the image (bars, sums and names under the khipu hidden); a touched or focused group is lit (setGroup).
// Publishes a read-only probe at window.__chiqaqStage2 that reads what the canvas draws: lane is the anchor of the cord, x its tip,
// visible whether the last painted frame drew it, emph whether it is emphasized, lit whether it is in the lit group, labelPx the
// smallest font of the labels on the stage (null when none is shown), group the lit group, screen(order) a viewport point on a cord.
import type { KhipuView } from './types';
import { KhipuCanvas } from './khipuCanvas';
import { NAME_PX, drawGroupOverlay } from './signature';
import type { OverlayGroup } from './signature';
import { groupLabel } from './model';
import { clampZoom } from './storyModel';
import { BLOCK_LO, BLOCK_ST, RESIDUAL, blockOf, flight, flyAlpha, travelGroup } from './story2Model';
import type { Block, Level2 } from './story2Model';
import { svg } from './util';

export interface Stage2Text {
  label: string;
  group: (n: number) => string;
  blocks: { st: string; lo: string };
}

/** A group of the khipu at the current level: its cords (orders from..to) and its sum. */
export interface Group2 {
  level: Level2;
  from: number;
  to: number;
  sum: number | null;
}

export interface Stage2 {
  canvas: HTMLCanvasElement;
  setData(on: boolean): void;
  /** index of the cord nearest to a viewport x (within one cell), or -1 */
  cordAt(clientX: number): number;
  /** the group of cord index i at the current level (null at level 3) */
  groupOf(i: number): Group2 | null;
  setGroup(g: Group2 | null): void;
  readonly group: Group2 | null;
  setLevel(l: Level2): void;
  pickBlock(b: Block | null): void;
  setTravel(p: number): void;
  zoomBy(f: number): void;
  resetZoom(): void;
}

const sumOf = (view: KhipuView, orders: number[]): number =>
  view.cords.filter((c) => orders.includes(c.order)).reduce((a, c) => a + (c.value ?? 0), 0);

export function mountStage2(host: HTMLElement, view: KhipuView, text: Stage2Text, reduced: boolean): Stage2 {
  const narrow = window.matchMedia('(max-width: 720px)').matches;
  // S1 boundaries: after the last cord of each S1 group (the gaps of level 1)
  const bounds: number[] = [];
  view.cords.forEach((c, i) => {
    const nx = view.cords[i + 1];
    if (nx && nx.group_s1 !== c.group_s1) bounds.push(i);
  });
  const kc = new KhipuCanvas(host, view, {
    height: narrow ? 240 : 290,
    label: text.label,
    ariaLabel: text.label,
    gapBoundaries: bounds,
    extraBottom: 120,
    minCell: 14,
    gapPx: narrow ? 14 : 16,
    intro: false,
    showReadout: false,
    list: false,
    windScale: 0.5,
    laneHold: 0.18,
    follow: 1,
  });
  const canvas = kc.canvas;
  canvas.dataset.storyStage = '2';
  const overlay = svg('svg', { class: 'overlay story2-overlay', 'aria-hidden': 'true' });
  const names = document.createElement('canvas');
  names.className = 'story2-names';
  names.setAttribute('aria-hidden', 'true');
  overlay.dataset.story2Labels = '';
  names.dataset.story2Labels = '';
  kc.track.append(overlay, names);

  let level: Level2 = 1;
  let picked: Block | null = null;
  let travel = 1;
  let zoom = 1;
  let dataOn = false;
  let lit: Group2 | null = null;
  const started = view.cords.map(() => true);

  const S1 = view.groups.filter((g) => g.seg === 'S1');
  const S2 = view.groups.filter((g) => g.seg === 'S2');
  const local = (o: number): boolean => o >= 7 && o <= 21;
  const groupsFor = (l: Level2): OverlayGroup[] => {
    if (l === 1) return S1.map((g, i) => ({ from: g.from, to: g.to, sum: g.sum, name: text.group(i + 1) }));
    if (l === 2)
      return S2.map((g) => ({
        from: g.from,
        to: g.to,
        sum: g.sum,
        name: text.group(view.cords[g.from - 1].group_s2 ?? 0),
        sub: local(g.from) ? groupLabel(view, g.from) : undefined,
        faint: !local(g.from),
      }));
    // level 3: the two blocks and the residual cords, each in its color; cords 25 and 26 carry a bare bar of their block
    const lo = 'var(--s2-lo)';
    const re = 'var(--signal)';
    return [
      { from: 1, to: 6, sum: sumOf(view, BLOCK_ST), name: text.blocks.st },
      { from: 7, to: 21, sum: sumOf(view, BLOCK_LO), name: text.blocks.lo, color: lo },
      { from: 22, to: 24, sum: sumOf(view, RESIDUAL), name: '22–24', color: re },
      { from: 25, to: 25, sum: null, name: '', bare: true },
      { from: 26, to: 26, sum: null, name: '', bare: true, color: lo },
    ];
  };

  const landed = (): boolean => reduced || view.cords.every((c) => flight(travelGroup(c.order), travel) === 1);
  function drawLabels(animate: boolean): void {
    const h = drawGroupOverlay(overlay, kc, groupsFor(level), level === 1, animate && !reduced, 40, names);
    overlay.style.top = `${kc.height}px`;
    names.style.top = `${kc.height}px`;
    // "See data" off: only the image; the room under the khipu closes too, so no empty band is left
    kc.track.style.height = `${kc.height + (dataOn ? Math.max(120, h) : 8)}px`;
    overlay.style.display = names.style.display = dataOn ? '' : 'none';
    overlay.style.opacity = names.style.opacity = landed() ? '1' : '0';
  }

  const segOf = (l: Level2): typeof S1 | null => (l === 1 ? S1 : l === 2 ? S2 : null);
  function groupOf(i: number): Group2 | null {
    const order = view.cords[i]?.order;
    const g = segOf(level)?.find((x) => order >= x.from && order <= x.to);
    return g ? { level, from: g.from, to: g.to, sum: g.sum } : null;
  }

  function dims(): void {
    if (lit) kc.setDim(new Set(view.cords.filter((c) => c.order >= lit!.from && c.order <= lit!.to).map((c) => c.order)));
    else if (picked) kc.setDim(new Set(view.cords.filter((c) => blockOf(c.order) === picked).map((c) => c.order)));
    else if (level === 2) kc.setDim(new Set(view.cords.filter((c) => local(c.order)).map((c) => c.order)));
    else kc.setDim(null);
  }

  function apply(animate: boolean): void {
    kc.setGap(level === 1, animate && !reduced ? 450 : 0);
    dims();
    drawLabels(animate);
  }

  kc.onLayout = () => drawLabels(false);

  const probe = {
    get level(): Level2 {
      return level;
    },
    get yaw(): number {
      return 0;
    },
    get zoom(): number {
      return zoom;
    },
    get picked(): Block | null {
      return picked;
    },
    /** smallest font (CSS px) of the labels drawn on the stage now; null when it shows none */
    get labelPx(): number | null {
      if (!dataOn) return null;
      const px = [...overlay.querySelectorAll('text')].map((e) => parseFloat(getComputedStyle(e).fontSize)).filter((n) => n > 0);
      if (names.width > 0 && overlay.childElementCount) px.push(NAME_PX);
      return px.length ? Math.min(...px) : null;
    },
    get travel(): number {
      return travel;
    },
    get group(): Group2 | null {
      return lit;
    },
    screen(order: number): { x: number; y: number } | null {
      const i = view.cords.findIndex((c) => c.order === order);
      if (i < 0) return null;
      const r = canvas.getBoundingClientRect();
      return { x: r.left + kc.anchorX(i), y: r.top + r.height * 0.45 };
    },
    cords: (): { order: number; lane: number; x: number; z: number; visible: boolean; block: Block; emph: boolean }[] =>
      view.cords.map((c, i) => ({
        order: c.order,
        lane: kc.anchorX(i),
        x: kc.tipX(i),
        z: 0,
        visible: kc.drawn(i),
        block: blockOf(c.order),
        emph: picked !== null && blockOf(c.order) === picked,
        lit: lit !== null && c.order >= lit.from && c.order <= lit.to,
      })),
  };
  Object.defineProperty(window, '__chiqaqStage2', { value: probe, configurable: true });

  apply(false);
  return {
    canvas,
    get group() {
      return lit;
    },
    setData(on) {
      dataOn = on;
      drawLabels(false);
    },
    groupOf,
    cordAt(clientX) {
      const x = clientX - canvas.getBoundingClientRect().left;
      let best = -1;
      let bd = Infinity;
      view.cords.forEach((_, i) => {
        const d = Math.abs(kc.anchorX(i) - x);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      return bd <= kc.cellWidth ? best : -1;
    },
    setGroup(g) {
      lit = g;
      if (g) picked = null;
      dims();
    },
    setLevel(l) {
      if (l === level) return;
      level = l;
      lit = null;
      apply(true);
    },
    pickBlock(b) {
      picked = b;
      if (b) lit = null;
      dims();
    },
    setTravel(p) {
      if (p === travel) return;
      travel = p;
      const mul = view.cords.map((c, i) => {
        const f = reduced ? 1 : flight(travelGroup(c.order), p);
        const on = f !== null;
        if (on && !started[i]) kc.drop(i);
        started[i] = on;
        return reduced ? 1 : flyAlpha(f);
      });
      kc.setCordMul(mul);
      overlay.style.opacity = names.style.opacity = landed() ? '1' : '0';
    },
    zoomBy(f) {
      zoom = clampZoom(zoom * f);
      kc.setZoom(zoom);
    },
    resetZoom() {
      zoom = 1;
      kc.setZoom(1);
    },
  };
}
