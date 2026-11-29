// khipuCanvas.ts: KhipuCanvas component. Canvas 2D khipu with Verlet cords, Locke knots, brush/drag,
// hover/focus readout strip, keyboard navigation and a hidden accessible list. Physics pauses off-screen and when the tab is hidden.
import type { KhipuView, Rgb } from './types';
import { Rope, holdLane, windAt } from './physics';
import { readoutText } from './model';
import { cordEmphasis, selectedCord } from './highlight';
import { t } from './i18n';
import { cssVar, easeIO, el, reduced, reducedMotionQuery } from './util';
import './khipu.css';

const N_POINTS = 10;
const MARGIN = 28;
const TOP = 16;
const GAP_PX = 30;
const LEVELS = { th: 0.2, h: 0.4, t: 0.58, u: 0.78 };
const DIM_ALPHA = 0.3;
const REST_MS = 200; // the selected cord settles to rest within this time (< 250 ms)
let uidCounter = 0;

interface Palette {
  line: string;
  ink: string;
  inkMuted: string;
  surface: string;
  signal: string;
  dark: boolean;
}
interface Pt {
  x: number;
  y: number;
}
interface Tween {
  from: number;
  to: number;
  t0: number;
  dur: number;
}
export interface KhipuCanvasOptions {
  height: number;
  label: string;
  cordWidth?: number;
  gapBoundaries?: number[]; // cord indexes (0-based) after which a spatial gap may open
  minCell?: number;
  extraBottom?: number; // blank track space below the canvas, used by SVG overlays
  showReadout?: boolean; // false leaves the value strip out of the page (chapter 4 explains no touch interaction)
  ariaLabel?: string; // replaces the default accessible name of the canvas
  windScale?: number; // multiplies the wind (story scene 2 keeps a gentle sway that never leaves the lane)
  follow?: number; // share of an anchor move the whole cord follows at once (default 0.92; 1 = no swing from a move)
  laneHold?: number; // keeps every point of a cord within this share of the cell from its anchor, with a soft pull back (story scene 2)
  gapPx?: number; // width of one spatial gap (default 30)
  intro?: boolean; // false: the cords hang at full length from the first frame (no falling spring; story scene 2 fades them in)
  list?: boolean; // false leaves the hidden option list out (the canvas is then an image named by ariaLabel)
}

export class KhipuCanvas {
  readonly wrap: HTMLElement;
  readonly frame: HTMLElement;
  readonly track: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  onLayout: (() => void) | null = null;

  private ctx: CanvasRenderingContext2D;
  private list: HTMLElement;
  private ropes: Rope[] = [];
  private tweens: Tween[] = [];
  private slotOf: number[];
  private dim: Set<number> | null = null;
  private pal!: Palette;
  private w = 0;
  private h: number;
  private dpr = 1;
  private cell = 40;
  private offset = MARGIN;
  private gapFrom = 0;
  private gapTo = 0;
  private gapT0 = 0;
  private gapDur = 0;
  private visible = false;
  private raf = 0;
  private lastT = 0;
  private acc = 0;
  private clock = 0;
  private introT0: number | null = null;
  private hover = -1;
  private readout: HTMLElement;
  private focusIdx = -1;
  private grab = { rope: -1, point: 0, x: 0, y: 0 };
  private lastPtr: Pt | null = null;
  private uid = `kc${++uidCounter}`;
  private lastFrameW = 0;
  private lastScroll: number | null = null;
  private cordAlpha = 1;
  private actFrom: number[] = [];
  private actTo: number[] = [];
  private actT0 = 0;
  private actDur = 0;
  private nowDraw = 0;
  private selIdx = -1;
  private restFor = -1;
  private restT0 = 0;
  private tag: HTMLElement;
  private mul: number[] = [];
  private drawnMask: boolean[] = [];
  private dropT0: (number | null)[] = [];
  private zoomK = 1;
  private readonly withList: boolean;

  constructor(
    parent: HTMLElement,
    readonly view: KhipuView,
    private opts: KhipuCanvasOptions,
  ) {
    this.h = opts.height;
    this.withList = opts.list !== false;
    this.slotOf = view.cords.map((_, i) => i);
    this.wrap = el('div', 'khipu-wrap');
    this.frame = el('div', 'khipu-frame');
    this.track = el('div', 'khipu-track');
    this.canvas = el('canvas', 'khipu-canvas');
    this.readout = el('div', 'khipu-readout mono', readoutText(view, null));
    this.readout.setAttribute('aria-live', 'polite');
    this.readout.setAttribute('aria-atomic', 'true');
    this.tag = el('span', 'khipu-tag mono');
    this.tag.setAttribute('aria-hidden', 'true');
    this.tag.hidden = true;
    this.list = el('ul', 'sr-only');
    this.list.setAttribute('role', 'listbox');
    this.list.id = `${this.uid}-list`;
    view.cords.forEach((c, i) => {
      const li = el('li', undefined, readoutText(view, c.order));
      li.id = `${this.uid}-o${i}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      this.list.append(li);
    });
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', this.withList ? 'application' : 'img');
    if (this.withList) this.canvas.setAttribute('aria-roledescription', 'khipu');
    this.canvas.setAttribute('aria-label', opts.ariaLabel ?? t('canvas.aria', { label: opts.label, n: view.cords.length }));
    this.canvas.setAttribute('data-active-cords', String(view.cords.length));
    this.canvas.setAttribute('data-order', this.slotOf.join(','));
    this.canvas.setAttribute('data-fading', '0');
    if (this.withList) this.canvas.setAttribute('aria-owns', this.list.id);
    this.track.append(this.canvas, this.tag);
    this.frame.append(this.track);
    this.wrap.append(this.frame);
    if (opts.showReadout !== false) this.wrap.append(this.readout);
    if (this.withList) this.wrap.append(this.list);
    parent.append(this.wrap);
    this.ctx = this.canvas.getContext('2d')!;
    this.readPalette();
    this.layout(true);
    this.bind();
    document.addEventListener('themechange', () => {
      this.readPalette();
      this.invalidate();
    });
    document.addEventListener('visibilitychange', () => this.updateRunning());
    reducedMotionQuery.addEventListener('change', () => {
      this.layout(true);
      this.updateRunning();
    });
    new IntersectionObserver((es) => {
      this.visible = es.some((e) => e.isIntersecting);
      if (this.visible && this.introT0 === null) this.introT0 = performance.now();
      this.updateRunning();
    }).observe(this.wrap);
    new ResizeObserver(() => {
      if (Math.abs(this.frame.clientWidth - this.lastFrameW) > 1) this.layout(false);
    }).observe(this.frame);
  }

  // ---- public API -------------------------------------------------------------------------
  /** Per-cord opacity multiplier (story scene 2: cords not yet arrived are 0); null restores 1 for every cord. */
  setCordMul(mul: number[] | null): void {
    this.mul = mul ? mul.slice() : [];
    this.invalidate();
  }
  /** Replays the falling-in of cord i (the intro spring of the chapter), starting now. */
  drop(i: number): void {
    this.dropT0[i] = reduced() ? null : performance.now();
    // laid straight and short, as in the intro, so it falls in its lane (or at full length when the intro is off)
    if (!reduced()) this.ropes[i]?.reset(this.anchorX(i), TOP, this.opts.intro === false ? (this.h - TOP - 14) / (N_POINTS - 1) : 0.5);
    this.invalidate();
  }
  /** Horizontal zoom: the cell width is multiplied by k and the khipu is laid out again (the frame scrolls). */
  setZoom(k: number): void {
    if (Math.abs(k - this.zoomK) < 1e-6) return;
    this.zoomK = k;
    this.layout(false);
  }
  /** Whether the last painted frame drew cord i. */
  drawn(i: number): boolean {
    return this.drawnMask[i] === true;
  }
  /** x of the tip of cord i (last rope point), in track pixels. */
  tipX(i: number): number {
    const r = this.ropes[i];
    return r ? r.x[r.n - 1] : 0;
  }
  /** slotOf[i] = slot position of cord i; null restores the recorded order. */
  setOrder(slotOf: number[] | null, ms: number): void {
    const next = slotOf ?? this.view.cords.map((_, i) => i);
    const now = performance.now();
    this.view.cords.forEach((_, i) => {
      const cur = this.tweenValue(i, now) ?? this.baseX(this.slotOf[i]);
      this.tweens[i] = { from: cur, to: this.baseX(next[i]), t0: now, dur: reduced() ? 0 : ms };
    });
    this.slotOf = next;
    this.canvas.setAttribute('data-order', next.join(','));
    this.hover = -1; // cords move under a resting pointer: drop the stale pointer selection, the keyboard one follows its cord by id
    this.syncSelection(false);
    this.invalidate();
  }
  slots(): number[] {
    return this.slotOf.slice();
  }
  setGap(open: boolean, ms: number): void {
    const now = performance.now();
    this.gapFrom = this.gapValue(now);
    this.gapTo = open ? 1 : 0;
    this.gapT0 = now;
    this.gapDur = reduced() ? 0 : ms;
    this.invalidate();
  }
  setDim(orders: Set<number> | null): void {
    this.dim = orders;
    this.invalidate();
  }
  /** Reading level: cords whose order is in `orders` stay at full alpha, the others fade; null restores every cord. */
  setActive(orders: Set<number> | null, ms: number): void {
    const now = performance.now();
    this.actFrom = this.view.cords.map((_, i) => this.actValue(i, now));
    this.actTo = this.view.cords.map((c) => (orders === null || orders.has(c.order) ? 1 : DIM_ALPHA));
    this.actT0 = now;
    this.actDur = reduced() ? 0 : ms;
    const on = this.view.cords.filter((c) => orders === null || orders.has(c.order));
    this.canvas.setAttribute('data-active-cords', String(on.length));
    this.canvas.setAttribute('data-active-orders', on.map((c) => c.order).join(','));
    this.canvas.setAttribute('data-fading', this.actDur > 0 ? '1' : '0');
    this.invalidate();
  }
  private actValue(i: number, now: number): number {
    if (this.actTo.length === 0) return 1;
    if (this.actDur <= 0) return this.actTo[i];
    const k = Math.min(1, (now - this.actT0) / this.actDur);
    return this.actFrom[i] + (this.actTo[i] - this.actFrom[i]) * easeIO(k);
  }
  /** Current anchor x of cord i in track pixels. */
  anchorX(i: number): number {
    const now = performance.now();
    return (this.tweenValue(i, now) ?? this.baseX(this.slotOf[i])) + this.gapShift(this.slotOf[i], this.gapValue(now));
  }
  /** Final x once tweens end, with the spatial gaps open or closed. */
  finalX(i: number, gapOpen: boolean): number {
    return this.baseX(this.slotOf[i]) + this.gapShift(this.slotOf[i], gapOpen ? 1 : 0);
  }
  /** x of a slot, gaps closed. */
  slotX(slot: number): number {
    return this.baseX(slot);
  }
  get cellWidth(): number {
    return this.cell;
  }
  get width(): number {
    return this.w;
  }
  get height(): number {
    return this.h;
  }
  get cordBottom(): number {
    return this.h - 14;
  }
  pluck(i: number): void {
    const r = this.ropes[i];
    if (!r) return;
    for (let k = 1; k < r.n; k++) r.px[k] -= 5 * (k / r.n);
    this.invalidate();
  }
  invalidate(): void {
    if (!this.raf) this.raf = requestAnimationFrame(this.frameFn);
  }
  /** Re-reads every cord's text after its value changed (the challenge ties knots): hidden list and readout strip. */
  refreshLabels(): void {
    this.list.querySelectorAll('li').forEach((li, i) => (li.textContent = readoutText(this.view, this.view.cords[i].order)));
    this.syncSelection(false);
    this.invalidate();
  }

  // ---- layout -----------------------------------------------------------------------------
  private readPalette(): void {
    this.pal = {
      line: cssVar('--line'),
      ink: cssVar('--ink'),
      inkMuted: cssVar('--ink-muted'),
      surface: cssVar('--surface'),
      signal: cssVar('--signal'),
      dark: document.documentElement.dataset.theme === 'dark',
    };
  }
  private nGaps(): number {
    return this.opts.gapBoundaries?.length ?? 0;
  }
  private gapShift(slot: number, g: number): number {
    const b = this.opts.gapBoundaries;
    if (!b || g === 0) return 0;
    let c = 0;
    for (const i of b) if (slot > i) c++;
    const gp = this.opts.gapPx ?? GAP_PX;
    return c * gp * g - (this.nGaps() * gp * g) / 2;
  }
  private baseX(slot: number): number {
    return this.offset + (slot + 0.5) * this.cell;
  }
  private gapValue(now: number): number {
    if (this.gapDur <= 0) return this.gapTo;
    const k = Math.min(1, (now - this.gapT0) / this.gapDur);
    return this.gapFrom + (this.gapTo - this.gapFrom) * easeIO(k);
  }
  private tweenValue(i: number, now: number): number | null {
    const t = this.tweens[i];
    if (!t) return null;
    if (t.dur <= 0) return t.to;
    const k = Math.min(1, (now - t.t0) / t.dur);
    return t.from + (t.to - t.from) * easeIO(k);
  }

  private layout(reinit: boolean): void {
    const n = this.view.cords.length;
    const hostW = this.frame.clientWidth || this.wrap.parentElement?.clientWidth || 800;
    this.lastFrameW = hostW;
    const minCell = this.opts.minCell ?? 28;
    const gapsW = this.nGaps() * (this.opts.gapPx ?? GAP_PX);
    this.cell = Math.max(minCell, (hostW - MARGIN * 2 - gapsW) / n) * this.zoomK;
    this.w = Math.max(hostW, Math.ceil(n * this.cell + gapsW + MARGIN * 2));
    this.offset = (this.w - n * this.cell) / 2;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.track.style.width = `${this.w}px`;
    this.track.style.height = `${this.h + (this.opts.extraBottom ?? 0)}px`;
    this.tweens = this.view.cords.map((_, i) => ({ from: this.baseX(this.slotOf[i]), to: this.baseX(this.slotOf[i]), t0: 0, dur: 0 }));
    const seg = (this.h - TOP - 14) / (N_POINTS - 1);
    if (reinit || this.ropes.length !== n) {
      this.ropes = this.view.cords.map((_, i) => {
        const r = new Rope(N_POINTS);
        r.reset(this.baseX(this.slotOf[i]), TOP, reduced() || this.opts.intro === false ? seg : 0.5);
        return r;
      });
      this.introT0 = this.visible ? performance.now() : null;
    }
    this.rebuildSnap();
    this.onLayout?.();
    this.invalidate();
  }

  private rebuildSnap(): void {
    this.track.querySelectorAll('.snap').forEach((e) => e.remove());
    let prev: number | null | undefined;
    this.view.cords.forEach((c, i) => {
      if (c.group_s1 !== prev) {
        const s = el('span', 'snap');
        s.style.left = `${Math.max(0, this.baseX(i) - this.cell)}px`;
        this.track.append(s);
        prev = c.group_s1;
      }
    });
  }

  // ---- loop -------------------------------------------------------------------------------
  private frameFn = (now: number): void => {
    this.raf = 0;
    const running = this.isRunning();
    if (running) {
      if (!this.lastT) this.lastT = now;
      this.acc += Math.min((now - this.lastT) / 16.667, 3);
      this.lastT = now;
      while (this.acc >= 1) {
        this.simulate(now);
        this.acc -= 1;
      }
    } else {
      this.lastT = 0;
      this.acc = 0;
      if (reduced()) this.simulateStatic();
    }
    if (this.actDur > 0 && now - this.actT0 >= this.actDur) {
      this.actDur = 0;
      this.canvas.setAttribute('data-fading', '0');
    }
    this.draw();
    const animating =
      this.tweens.some((t) => t.dur > 0 && now - t.t0 < t.dur) ||
      (this.gapDur > 0 && now - this.gapT0 < this.gapDur) ||
      this.actDur > 0 ||
      (this.restFor >= 0 && now - this.restT0 < REST_MS);
    if (running || animating) this.raf = requestAnimationFrame(this.frameFn);
  };

  private isRunning(): boolean {
    return this.visible && document.visibilityState === 'visible' && !reduced();
  }
  private updateRunning(): void {
    this.lastT = 0;
    this.acc = 0;
    this.invalidate();
  }

  private simulate(now: number): void {
    this.clock += 1 / 60;
    const seg = (this.h - TOP - 14) / (N_POINTS - 1);
    const t = this.introT0 === null ? 0 : (now - this.introT0) / 1000;
    this.ropes.forEach((r, i) => {
      const d0 = this.dropT0[i];
      const local = d0 != null ? (now - d0) / 1000 : t - i * 0.035;
      let s = 1;
      if (this.opts.intro === false) s = 1;
      else if (local < 0) s = 0.02;
      else if (local < 2.2) s = Math.max(0.02, 1 - Math.exp(-5 * local) * Math.cos(10 * local));
      r.rest = seg * s;
      const nax = this.anchorX(i);
      const shift = (nax - r.ax) * (this.opts.follow ?? 0.92); // the cord slides with its anchor; the rest is left as swing
      if (shift !== 0) {
        for (let k = 0; k < r.n; k++) {
          r.x[k] += shift;
          r.px[k] += shift;
        }
      }
      r.ax = nax;
      r.ay = TOP;
      const g = this.grab.rope === i ? this.grab.point : 0;
      r.step(windAt(this.clock, i) * (this.opts.windScale ?? 1), g, this.grab.x, this.grab.y);
      const hold = this.opts.laneHold;
      if (hold && g === 0) {
        holdLane(r, hold * this.cell); // the cord sways but never leaves its lane
      }
    });
  }

  private simulateStatic(): void {
    const seg = (this.h - TOP - 14) / (N_POINTS - 1);
    this.ropes.forEach((r, i) => {
      r.ax = this.anchorX(i);
      r.ay = TOP;
      r.rest = seg;
      r.straighten();
    });
  }

  // ---- drawing ----------------------------------------------------------------------------
  private dense(r: Rope): Pt[] {
    return KhipuCanvas.smooth(r.x, r.y, r.n);
  }

  /** Quadratic smoothing of a rope polyline (n control points) into a denser polyline. */
  static smooth(rx: ArrayLike<number>, ry: ArrayLike<number>, n: number): Pt[] {
    const out: Pt[] = [{ x: rx[0], y: ry[0] }];
    for (let i = 1; i < n - 1; i++) {
      const mx = (rx[i] + rx[i + 1]) / 2;
      const my = (ry[i] + ry[i + 1]) / 2;
      const sx = (rx[i - 1] + rx[i]) / 2;
      const sy = (ry[i - 1] + ry[i]) / 2;
      for (let k = 1; k <= 3; k++) {
        const t = k / 3;
        const a = (1 - t) * (1 - t);
        const b = 2 * (1 - t) * t;
        const c = t * t;
        out.push({ x: a * sx + b * rx[i] + c * mx, y: a * sy + b * ry[i] + c * my });
      }
    }
    out.push({ x: rx[n - 1], y: ry[n - 1] });
    return out;
  }

  private colors(i: number): Rgb[] {
    const c = this.view.cords[i];
    if (!c.rgb) return [];
    return Array.isArray(c.rgb[0]) ? (c.rgb as Rgb[]) : [c.rgb as Rgb];
  }

  private draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.lineCap = 'round';
    ctx.strokeStyle = this.pal.line;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(8, TOP - 2);
    ctx.lineTo(this.w - 8, TOP - 2);
    ctx.stroke();
    this.nowDraw = performance.now();
    this.selIdx = selectedCord(this.hover, this.focusIdx);
    if (this.selIdx !== this.restFor) {
      this.restFor = this.selIdx;
      this.restT0 = this.nowDraw;
    }
    const m = (i: number): number => this.cordAlpha * (this.mul[i] ?? 1);
    for (let i = 0; i < this.ropes.length; i++) this.drawnMask[i] = m(i) > 0.05;
    if (this.cordAlpha > 0.003) {
      for (let i = 0; i < this.ropes.length; i++) if (i !== this.selIdx && m(i) > 0.003) this.paintCord(this.dense(this.ropes[i]), i, m(i), true);
      if (this.selIdx >= 0 && m(this.selIdx) > 0.003) this.paintCord(this.selectedPts(this.selIdx), this.selIdx, m(this.selIdx), true);
    }
    ctx.globalAlpha = 1;
    this.placeTag();
  }


  /** Polyline of the selected cord: its swing is damped toward the vertical line under its anchor within REST_MS, so the selection stays in its own lane. */
  private selectedPts(i: number): Pt[] {
    const r = this.ropes[i];
    const k = reduced() ? 1 : this.grab.rope === i ? 0 : easeIO(Math.min(1, (this.nowDraw - this.restT0) / REST_MS));
    if (k <= 0) return this.dense(r);
    const x = Array.from({ length: r.n }, (_, j) => r.x[j] + (r.x[0] - r.x[j]) * k);
    return KhipuCanvas.smooth(x, r.y, r.n);
  }

  /** The value label of the selected cord: a DOM chip near the cord's end (never drawn on the canvas, never a full-height box). */
  private placeTag(): void {
    const sel = this.selIdx;
    if (sel < 0 || this.cordAlpha <= 0.003) {
      this.tag.hidden = true;
      return;
    }
    const r = this.ropes[sel];
    const x = Math.max(24, Math.min(this.w - 24, r.x[0]));
    this.tag.hidden = false;
    this.tag.style.left = `${x}px`;
    this.tag.style.top = `${this.h - 46}px`;
  }

  /** Public: paints cord i along an external polyline on another 2D context (the scroll spine). */
  paintOn(ctx: CanvasRenderingContext2D, rx: ArrayLike<number>, ry: ArrayLike<number>, n: number, i: number, alpha: number, width?: number): void {
    const prev = this.ctx;
    this.ctx = ctx;
    try {
      this.paintCord(KhipuCanvas.smooth(rx, ry, n), i, alpha, false, width);
    } finally {
      this.ctx = prev;
    }
  }

  /** Public: a neutral strand along an external polyline (no color, no knot, no value), for views the spine must not depict. */
  paintPlain(ctx: CanvasRenderingContext2D, rx: ArrayLike<number>, ry: ArrayLike<number>, n: number, alpha: number, width: number): void {
    const pts = KhipuCanvas.smooth(rx, ry, n);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = this.pal.inkMuted;
    ctx.lineWidth = width;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** CSS color of a neutral strand (the muted ink of the current theme). */
  get neutralCss(): string {
    return this.pal.inkMuted;
  }

  private paintCord(pts: Pt[], i: number, mul: number, withState: boolean, widthOverride?: number): void {
    const ctx = this.ctx;
    const { inkMuted, dark } = this.pal;
    const cw = widthOverride ?? this.opts.cordWidth ?? 3;
    const c = this.view.cords[i];
    const cols = this.colors(i);
    const dimmed = withState && this.dim !== null && !this.dim.has(c.order);
    const emph = withState ? cordEmphasis(i, this.selIdx, (dimmed ? DIM_ALPHA : 1) * this.actValue(i, this.nowDraw)) : { alpha: 1, extra: 0 };
    const base = emph.alpha * mul;
    const active = emph.extra > 0;
    ctx.globalAlpha = base;
    const w = cw + emph.extra;
    if (active) {
      // halo in the selection color, hugging the cord: the selection never leaves the cord's own strip
      ctx.strokeStyle = this.pal.signal;
      ctx.globalAlpha = base;
      ctx.lineCap = 'round';
      ctx.lineWidth = w + 5;
      ctx.save();
      ctx.beginPath();
      ctx.rect(pts[0].x - this.cell / 2, 0, this.cell, this.h);
      ctx.clip(); // the halo never leaves the lane of its own cord
      this.poly(pts, 0, pts.length);
      ctx.restore();
      ctx.lineCap = 'butt';
      ctx.globalAlpha = base;
    }
    const light = cols.some((k) => (0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]) / 255 > 0.82);
    if (c.value === null) {
      ctx.setLineDash([0.1, 7]);
      ctx.lineCap = 'round';
      ctx.strokeStyle = cols.length ? this.rgb(cols[0]) : inkMuted;
      ctx.lineWidth = w + 1;
      this.poly(pts, 0, pts.length);
      ctx.setLineDash([]);
      ctx.lineCap = 'butt';
    } else {
      ctx.lineCap = 'butt';
      if (light && !dark) {
        ctx.strokeStyle = inkMuted;
        ctx.globalAlpha = base * 0.55;
        ctx.lineWidth = w + 2;
        this.poly(pts, 0, pts.length);
        ctx.globalAlpha = base;
      }
      ctx.lineWidth = w;
      if (cols.length <= 1) {
        ctx.strokeStyle = cols.length ? this.rgb(cols[0]) : inkMuted;
        this.poly(pts, 0, pts.length);
      } else {
        this.barberPole(pts, cols, w);
      }
    }
    const k0 = cols[0];
    this.dot(pts[0].x, pts[0].y, active ? 5 : 3.6, k0 ? this.rgb(k0) : inkMuted);
    if (c.value !== null) this.locke(pts, c.value, cols);
    ctx.globalAlpha = 1;
  }

  /** 0 hides every cord (the scroll spine draws them instead); 1 is normal. */
  setCordAlpha(a: number): void {
    const v = Math.max(0, Math.min(1, a));
    if (Math.abs(v - this.cordAlpha) < 0.004) return;
    this.cordAlpha = v;
    this.invalidate();
  }
  /** Live rope points of cord i in canvas pixels (x, y arrays of rope.n points). */
  ropeXY(i: number): { x: Float64Array; y: Float64Array; n: number } | null {
    const r = this.ropes[i];
    return r ? { x: r.x, y: r.y, n: r.n } : null;
  }
  get cordCount(): number {
    return this.ropes.length;
  }
  /** Gentle vibration of cord i: stronger than a pluck, used by hover and tap. */
  vibrate(i: number, amp = 7): void {
    const r = this.ropes[i];
    if (!r || reduced()) return;
    const dir = (this.clock * 60) % 2 < 1 ? 1 : -1;
    for (let k = 1; k < r.n; k++) r.px[k] -= dir * amp * Math.sin((k / r.n) * Math.PI) * 0.9;
    this.invalidate();
  }

  /** CSS color of the first color of cord i (for ghost threads). */
  cordCss(i: number): string {
    const k = this.colors(i)[0];
    return k ? this.rgb(k) : this.pal.inkMuted;
  }

  private rgb(k: Rgb): string {
    return `rgb(${k[0]},${k[1]},${k[2]})`;
  }

  private poly(pts: Pt[], a: number, b: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pts[a].x, pts[a].y);
    for (let i = a + 1; i < b; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }

  private barberPole(pts: Pt[], cols: Rgb[], w: number): void {
    const ctx = this.ctx;
    ctx.lineWidth = w;
    ctx.lineCap = 'butt';
    let acc = 0;
    let start = 0;
    let ci = 0;
    for (let i = 1; i < pts.length; i++) {
      acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (acc >= 9 || i === pts.length - 1) {
        ctx.strokeStyle = this.rgb(cols[ci % cols.length]);
        this.poly(pts, start, i + 1);
        start = i;
        acc = 0;
        ci++;
      }
    }
  }

  private dot(x: number, y: number, r: number, fill: string): void {
    const ctx = this.ctx;
    const a = ctx.globalAlpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = this.pal.ink;
    ctx.globalAlpha = a * 0.6;
    ctx.stroke();
    ctx.globalAlpha = a;
  }

  private at(pts: Pt[], d: number): { p: Pt; tx: number; ty: number } {
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      const l = Math.hypot(dx, dy);
      if (acc + l >= d || i === pts.length - 1) {
        const k = l ? Math.min(1, Math.max(0, (d - acc) / l)) : 0;
        return { p: { x: pts[i - 1].x + dx * k, y: pts[i - 1].y + dy * k }, tx: l ? dx / l : 0, ty: l ? dy / l : 1 };
      }
      acc += l;
    }
    return { p: pts[0], tx: 0, ty: 1 };
  }

  /** Locke decimal knots: singles for tens/hundreds/thousands, long knot for units 2-9, figure-eight for unit 1. */
  private locke(pts: Pt[], value: number, cols: Rgb[]): void {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const fill = cols.length ? this.rgb(cols[0]) : this.pal.inkMuted;
    const digits = [
      { d: Math.floor(value / 1000) % 10, f: LEVELS.th },
      { d: Math.floor(value / 100) % 10, f: LEVELS.h },
      { d: Math.floor(value / 10) % 10, f: LEVELS.t },
    ];
    for (const { d, f } of digits) {
      for (let k = 0; k < d; k++) {
        const pos = this.at(pts, total * f + (k - (d - 1) / 2) * 7.5);
        this.dot(pos.p.x, pos.p.y, 3.6, fill);
      }
    }
    const u = value % 10;
    if (u === 1) {
      for (const off of [-3.4, 3.4]) {
        const pos = this.at(pts, total * LEVELS.u + off);
        this.dot(pos.p.x, pos.p.y, 3.2, fill);
      }
    } else if (u > 1) {
      const pos = this.at(pts, total * LEVELS.u);
      const ctx = this.ctx;
      const a = ctx.globalAlpha;
      ctx.save();
      ctx.translate(pos.p.x, pos.p.y);
      ctx.rotate(Math.atan2(pos.ty, pos.tx));
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 3.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = this.pal.ink;
      ctx.globalAlpha = a * 0.6;
      ctx.lineWidth = 1;
      ctx.stroke();
      for (let k = 0; k < u; k++) {
        const x = -6 + (12 * (k + 0.5)) / u;
        ctx.beginPath();
        ctx.moveTo(x - 0.8, -2.6);
        ctx.lineTo(x + 0.8, 2.6);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = a;
    }
  }

  // ---- interaction ------------------------------------------------------------------------
  private toLocal(e: PointerEvent): Pt {
    const b = this.canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  private hit(p: Pt, radius: number): number {
    let best = -1;
    let bd = radius;
    for (let i = 0; i < this.ropes.length; i++) {
      const r = this.ropes[i];
      for (let k = 0; k < r.n - 1; k++) {
        const d = this.segDist(p, r.x[k], r.y[k], r.x[k + 1], r.y[k + 1]);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    }
    return best;
  }
  private segDist(p: Pt, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / l2));
    return Math.hypot(p.x - (ax + t * dx), p.y - (ay + t * dy));
  }

  /** The ONE place that applies the selection: strip, option list (aria-activedescendant / aria-selected) and the box all read selectedCord. */
  private syncSelection(announce: boolean): void {
    const sel = selectedCord(this.hover, this.focusIdx);
    this.showTip(sel, announce);
    this.selIdx = sel;
    if (sel >= 0) {
      const c = this.view.cords[sel];
      this.tag.textContent = c.value === null ? t('cord.empty') : String(c.value);
      this.canvas.setAttribute('data-selected-index', String(sel));
    } else {
      this.canvas.removeAttribute('data-selected-index');
    }
    if (sel >= 0 && this.withList) this.canvas.setAttribute('aria-activedescendant', `${this.uid}-o${sel}`);
    else this.canvas.removeAttribute('aria-activedescendant');
    this.list.querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
  }

  /** Shows cord i in the fixed strip under the canvas (never over the cords); -1 returns the strip to its idle hint. */
  private showTip(i: number, announce = false): void {
    const text = readoutText(this.view, i < 0 ? null : this.view.cords[i].order);
    if (this.readout.textContent !== text) {
      if (announce) {
        this.readout.textContent = text;
      } else {
        // silent update (leaving the viewer, keyboard moves): the listbox already announces keyboard focus, and the idle hint must not be read out
        this.readout.removeAttribute('aria-live');
        this.readout.textContent = text;
        requestAnimationFrame(() => this.readout.setAttribute('aria-live', 'polite'));
      }
    }
    this.readout.classList.toggle('on', i >= 0);
  }

  private bind(): void {
    const c = this.canvas;
    c.addEventListener('pointermove', (e) => {
      const p = this.toLocal(e);
      if (this.lastPtr && !reduced() && this.grab.rope < 0) {
        const vx = p.x - this.lastPtr.x;
        const vy = p.y - this.lastPtr.y;
        for (const r of this.ropes) r.brush(p.x, p.y, vx, vy, 38);
      }
      this.lastPtr = p;
      if (this.grab.rope >= 0) {
        this.grab.x = p.x;
        this.grab.y = p.y;
      }
      const h = this.hit(p, e.pointerType === 'touch' ? 20 : 12);
      if (h !== this.hover) {
        this.hover = h;
        this.syncSelection(h >= 0);
        if (h >= 0) this.vibrate(h);
      }
      this.invalidate();
    });
    c.addEventListener('pointerdown', (e) => {
      const p = this.toLocal(e);
      const h = this.hit(p, e.pointerType === 'touch' ? 22 : 14);
      this.hover = h;
      if (h >= 0) this.focusIdx = h; // a tap or click also moves the keyboard selection, so box and strip never disagree
      this.syncSelection(h >= 0);
      if (h >= 0) this.vibrate(h, 9);
      if (h >= 0 && !reduced()) {
        const r = this.ropes[h];
        let bi = 1;
        let bd = 1e9;
        for (let k = 1; k < r.n; k++) {
          const d = Math.hypot(r.x[k] - p.x, r.y[k] - p.y);
          if (d < bd) {
            bd = d;
            bi = k;
          }
        }
        this.grab = { rope: h, point: bi, x: p.x, y: p.y };
        c.setPointerCapture(e.pointerId);
      }
      this.invalidate();
    });
    const release = (): void => {
      this.grab.rope = -1;
    };
    c.addEventListener('pointerup', release);
    c.addEventListener('pointercancel', release);
    c.addEventListener('pointerleave', () => {
      this.lastPtr = null;
      if (this.grab.rope < 0) {
        this.hover = -1;
        this.syncSelection(false);
        this.invalidate();
      }
    });
    c.addEventListener('focus', () => {
      if (this.focusIdx < 0) this.setFocus(0);
    });
    c.addEventListener('blur', () => {
      this.focusIdx = -1;
      this.syncSelection(false);
      this.invalidate();
    });
    c.addEventListener('keydown', (e) => {
      const n = this.view.cords.length;
      const bySlot = this.view.cords.map((_, i) => i).sort((a, b) => this.slotOf[a] - this.slotOf[b]);
      const pos = Math.max(0, bySlot.indexOf(this.focusIdx));
      let next = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = bySlot[Math.min(n - 1, pos + 1)];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = bySlot[Math.max(0, pos - 1)];
      else if (e.key === 'Home') next = bySlot[0];
      else if (e.key === 'End') next = bySlot[n - 1];
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (this.focusIdx >= 0) this.pluck(this.focusIdx);
        return;
      } else if (e.key === 'Escape') {
        c.blur();
        return;
      }
      if (next >= 0) {
        e.preventDefault();
        this.setFocus(next);
      }
    });
    this.frame.addEventListener('scroll', () => {
      if (reduced()) return;
      const dx = this.frame.scrollLeft - (this.lastScroll ?? this.frame.scrollLeft);
      this.lastScroll = this.frame.scrollLeft;
      for (const r of this.ropes) for (let k = 1; k < r.n; k++) r.px[k] += dx * 0.12 * (k / r.n);
      this.invalidate();
    });
  }

  private setFocus(i: number): void {
    this.focusIdx = i;
    this.hover = -1; // the last interaction wins: a key press clears the pointer selection until the pointer really moves
    this.syncSelection(false);
    const x = this.ropes[i].x[0];
    const fl = this.frame.scrollLeft;
    if (x < fl + 30 || x > fl + this.frame.clientWidth - 30) {
      this.frame.scrollTo({ left: x - this.frame.clientWidth / 2, behavior: reduced() ? 'auto' : 'smooth' });
    }
    this.invalidate();
  }
}
