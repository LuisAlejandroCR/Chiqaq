// storyStage.ts: the 3D khipu of story scene 1, drawn on a 2D canvas with our own perspective (no library, no model file).
// Reads the real cords of QU1001; turns 360 degrees (drag on empty space, arrows), picks a cord (click, Enter), zooms like a map
// (buttons, Ctrl+wheel, pinch; the plain wheel scrolls the page). Grabbing cord 13 in the game turns the khipu to the front and the
// drag moves the cord on one axis, not the camera. Outside the game a cord never leaves its lane:
// it only bobs a little in depth (z); the picked one turns red and comes toward the viewer. Publishes a read-only probe at
// window.__chiqaqStage that reads the very variables the render uses, so what it reports is what is drawn: x is the lateral
// position of the cord TIP (anchor plus lean plus pendulum), z the depth of the tip. Look: thin cords, a dark outline on light
// ones, round outlined beads for knots, a tie bead on the primary cord, an oval long knot (as in khipuCanvas.ts).
import type { Rgb } from './types';
import { colorStops, knotsFor } from './khipu3dMath';
import { KNOT_LEFT, KNOT_RIGHT, MOVER, SELECT_Z, clampDrag, clampZoom, frontYaw, handValue, lanes, laneSpacing, lean, levelOrders, nextOrder, panFor, pastDash, pendulum, restLane, shownValue, wheelZoom, ZOOM_STEP } from './storyModel';
import type { Knots, Level, Step } from './storyModel';

export interface StageCord {
  order: number;
  value: number | null;
  rgb: Rgb | Rgb[] | null;
}

export interface StageText {
  noKnots: string;
  more: (n: number) => string;
  picked: (order: number, value: number | null) => string;
  idle: string;
  /** short notice drawn beside the chosen cord when tapping it ties a knot (game step 2) */
  knotHint?: string;
}

interface Live extends StageCord {
  lane: number; // rest x of the lane (target)
  x: number; // x drawn now
  alpha: number; // opacity drawn now
  toAlpha: number;
  z: number; // depth offset drawn now (selection part)
  toZ: number;
  zNow: number; // depth of the cord tip drawn now: z plus the pendulum
  xTip: number; // lateral position of the cord tip drawn now: anchor x plus lean plus pendulum
  dx: number; // pendulum offsets drawn now
  dz: number;
  member: boolean;
  pts: [number, number][];
}

export interface Stage {
  setLevel(l: Level): void;
  setStep(s: Step): void;
  setKnots(k: Knots): void;
  pick(order: number | null): void;
  zoomBy(f: number): void;
  resetZoom(): void;
  destroy(): void;
  /** Viewport CSS px of the middle of a drawn cord (same reading as the probe); null if it is not drawn. */
  screen(order: number): { x: number; y: number } | null;
  /** Viewport CSS x of the middle of a drawn cord inside the canvas, even while the canvas is scrolled out of view; null if not drawn. */
  cordX(order: number): number | null;
}

export interface StageEvents {
  onPick?: (order: number | null) => void;
  /** cord 13 was dropped (by hand or with the right arrow key); `past` says whether it crossed the dashed line */
  onDrop?: (past: boolean) => void;
  /** called after every drawn frame (for DOM controls that follow the cords) */
  onFrame?: () => void;
  /** a tap on the cord that is already chosen; return true when the scene used it (the cord stays chosen) */
  onTap?: (order: number) => boolean;
  /** Enter on the canvas while a cord is chosen; return true when the scene used it (no move to the next cord) */
  onEnter?: (order: number) => boolean;
}

const TAU = 90; // ms: easing of lane changes, fades and the forward step
const YAW0 = 0; // the game starts facing front, so grabbing cord 13 never has to turn it
const PITCH0 = 0.22;
const PITCH_MAX = 0.9;

const css = (el: Element, name: string, fallback: string): string => getComputedStyle(el).getPropertyValue(name).trim() || fallback;

export function mountStage(canvas: HTMLCanvasElement, status: HTMLElement, cords: StageCord[], text: StageText, reduced: boolean, ev: StageEvents = {}): Stage {
  const onPick = ev.onPick;
  const total = cords.length;
  const items: Live[] = cords.map((c) => ({ ...c, lane: restLane(c.order, total), x: restLane(c.order, total), alpha: 0, toAlpha: 0, z: 0, toZ: 0, zNow: 0, xTip: restLane(c.order, total), dx: 0, dz: 0, member: false, pts: [] }));
  const byOrder = (o: number): Live | undefined => items.find((c) => c.order === o);
  const ctx = canvas.getContext('2d');
  let level: Level = 1;
  let step: Step = 0;
  let yaw = YAW0;
  let pitch = PITCH0;
  let selected: number | null = null;
  let S = 1;
  let W = 0;
  let H = 0;
  let last = 0;
  let raf = 0;
  let drag: { x: number; y: number; moved: number; cord: boolean; grab: number } | null = null;
  let zoom = 1;
  let panX = 0; // device px, zoom pan from the center
  let panY = 0;
  let knots: Knots = { left: 0, right: 0 };
  const touches = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; z: number } | null = null;
  let dpr = 1; // device px per CSS px of the canvas
  let labelMin = Infinity; // smallest font (device px) drawn in the last frame
  let drawn: { text: string; x0: number; x1: number; y0: number; y1: number; color: string }[] = []; // cord labels of the last frame (device px)
  const LABEL_MIN = 14; // CSS px: no text is drawn smaller than this
  let col = { bar: '#b9ad9a', dash: '#bdb1a0', outline: '#1f1a16', sel: '#a3203a', ink: '#5e554b', bg: '#f4eee3', dark: false };

  /** A CSS color the canvas can paint, or `fallback` when the canvas does not parse it (checked against a sentinel). */
  const paintable = (c: string, fallback: string): string => {
    if (!ctx || !c) return fallback;
    ctx.fillStyle = '#010203';
    ctx.fillStyle = c;
    return ctx.fillStyle === '#010203' && c !== '#010203' ? fallback : c;
  };
  let sheets = -1; // stylesheets counted at the last color read: a new one (the stage CSS arriving late) triggers a re-read
  const readColors = (): void => {
    sheets = document.styleSheets.length;
    const dark = document.documentElement.dataset.theme === 'dark';
    const bg = paintable(getComputedStyle(canvas).backgroundColor, '');
    col = {
      bar: css(canvas, '--st-bar', col.bar),
      dash: css(canvas, '--st-dash', col.dash),
      outline: css(canvas, '--st-outline', col.outline),
      sel: css(canvas, '--st-sel', col.sel),
      ink: css(canvas, '--st-ink', col.ink),
      bg: bg || paintable(css(canvas, '--st-bg', col.bg), col.bg),
      dark,
    };
  };

  /** Applies a level or step: lanes, membership and targets; `snap` skips the easing (level changes, reduced motion). */
  function layout(snap: boolean): void {
    const ls = lanes(level, step, total);
    const orders = new Set(levelOrders(level, total));
    for (const c of items) {
      c.member = orders.has(c.order);
      c.toAlpha = c.member ? 1 : 0;
      const lane = ls.get(c.order);
      if (lane !== undefined) c.lane = lane;
      c.toZ = c.order === selected ? SELECT_Z : 0;
      if (snap || reduced) {
        c.x = c.lane;
        if (reduced) {
          c.alpha = c.toAlpha;
          c.z = c.toZ;
        }
      }
    }
    redraw();
  }

  const stepNow = (now: number): void => {
    const dt = Math.min(now - (last || now), 50);
    last = now;
    const k = reduced ? 1 : 1 - Math.exp(-dt / TAU);
    const ease = (v: number, to: number, eps: number): number => (Math.abs(to - v) < eps ? to : v + (to - v) * k);
    for (const c of items) {
      c.x = ease(c.x, c.lane, 0.05);
      c.alpha = ease(c.alpha, c.toAlpha, 0.01);
      c.z = ease(c.z, c.toZ, 0.05);
      const sp = laneSpacing(level);
      const pd = pendulum(now, c.order, sp, !reduced);
      c.dx = pd.dx + lean(c.order, sp);
      c.dz = pd.dz;
      c.zNow = c.z + c.dz;
      c.xTip = c.x + c.dx;
    }
  };

  const P = (x: number, y: number, z: number): [number, number, number] => {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const X = x * cy + z * sy;
    const Zr = -x * sy + z * cy;
    const Y = y * cp - Zr * sp;
    const Z = y * sp + Zr * cp;
    const f = 520 / (520 + Z);
    const qx = X * f * S;
    const qy = 32 * S + (H - 230 * S) / 2 + Y * f * S - H / 2; // the drawing is centered in the stage
    return [W / 2 + panX + qx * zoom, H / 2 + panY + qy * zoom, Z];
  };
  /** Model x of a canvas x while the khipu faces front (yaw is a full turn), at the height where the cords are grabbed. */
  const unprojectX = (px: number): number => {
    const f = 520 / (520 + 60 * Math.sin(pitch));
    return (px - W / 2 - panX) / (zoom * f * S);
  };

  function resize(): void {
    const r = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * ratio));
    const h = Math.max(1, Math.round(r.height * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    W = w;
    H = h;
    dpr = w / Math.max(1, r.width);
    S = Math.min(W / 440, H / 230);
  }

  /** Canvas box (device px, with a 6 CSS px margin) of the zoom buttons that float over the stage; null when there are none. */
  const zoomBar = canvas.parentElement?.querySelector('.story-zoom') ?? null;
  function avoidBox(): { l: number; r: number; t: number; b: number } | null {
    if (!zoomBar) return null;
    const zr = zoomBar.getBoundingClientRect();
    if (!zr.width) return null;
    const cr = canvas.getBoundingClientRect();
    const k = W / Math.max(1, cr.width);
    const m = 6 * k;
    return { l: (zr.left - cr.left) * k - m, r: (zr.right - cr.left) * k + m, t: (zr.top - cr.top) * k - m, b: (zr.bottom - cr.top) * k + m };
  }

  function paint(now: number): void {
    if (!ctx) return;
    resize();
    if (document.styleSheets.length !== sheets) readColors(); // colors are read on load, on a new stylesheet and on a theme change, not every frame
    stepNow(now);
    ctx.clearRect(0, 0, W, H);
    labelMin = Infinity;
    /** Font size (device px) for text of `px` model units: never below LABEL_MIN CSS px; remembered for the probe. */
    const fontPx = (px: number): number => {
      const f = Math.max(px, LABEL_MIN * dpr);
      labelMin = Math.min(labelMin, f);
      return f;
    };
    const Sz = S * zoom;
    const shown = items.filter((c) => c.alpha > 0.05);
    if (shown.length) {
      const xs = shown.map((c) => c.lane);
      const a = P(Math.min(...xs) - 30, 0, 0);
      const b = P(Math.max(...xs) + 30, 0, 0);
      ctx.strokeStyle = col.bar;
      ctx.lineWidth = 5 * Sz;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    if (level === 1) {
      const d0 = P(0, -10, 0);
      const d1 = P(0, 150, 0);
      ctx.setLineDash([4 * Sz, 4 * Sz]);
      ctx.lineWidth = Sz;
      ctx.strokeStyle = col.dash;
      ctx.beginPath();
      ctx.moveTo(d0[0], d0[1]);
      ctx.lineTo(d1[0], d1[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const len = level === 3 ? 110 : 140;
    const order = shown.map((c) => ({ c, d: P(c.x, 60, c.zNow)[2] })).sort((p, q) => q.d - p.d);
    const thin = level === 3 ? 0.7 : 1;
    const labels: { x: number; y: number; text: string; color: string; alpha: number }[] = [];
    const hints: { x: number; y: number; text: string }[] = [];
    for (const { c } of order) {
      const on = c.order === selected;
      // pendulum around the tie: the tip moves by (dx, dz), the tie stays on the primary cord (s = 0)
      const at = (s: number): [number, number, number] => P(c.x + c.dx * s * s, s * len, c.z + c.dz * s * s);
      const raw = Array.from({ length: 13 }, (_, k) => at(k / 12));
      c.pts = raw.map((p) => [p[0], p[1]] as [number, number]);
      const stops = colorStops(c.rgb, [200, 190, 170]);
      const rgbOf = (rgb: Rgb): string => `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      const light = stops.some((q) => (0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]) / 255 > 0.82);
      const w = (level === 3 ? 2.2 : 3) * Sz;
      const trace = (): void => {
        ctx.beginPath();
        c.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.stroke();
      };
      ctx.globalAlpha = c.alpha;
      ctx.lineCap = 'round';
      if (on) {
        // crisp halo: a solid ring of the selection color with a gap of the stage background (no translucent blur)
        ctx.strokeStyle = col.sel;
        ctx.lineWidth = w + 5 * Sz;
        trace();
        ctx.strokeStyle = col.bg;
        ctx.lineWidth = w + 2 * Sz;
        trace();
      }
      if (light && !col.dark && !on) {
        ctx.strokeStyle = col.outline;
        ctx.globalAlpha = c.alpha * 0.55;
        ctx.lineWidth = w + 2 * Sz;
        trace();
        ctx.globalAlpha = c.alpha;
      }
      ctx.lineWidth = w;
      ctx.strokeStyle = on ? col.sel : rgbOf(stops[0]);
      trace();
      if (!on && stops.length > 1) {
        ctx.setLineDash([7 * Sz, 7 * Sz]);
        ctx.strokeStyle = rgbOf(stops[1]);
        trace();
        ctx.setLineDash([]);
      }
      const fill = on ? col.sel : rgbOf(stops[0]);
      const bead = (x: number, y: number, r: number): void => {
        const a0 = ctx.globalAlpha;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = Sz;
        ctx.strokeStyle = col.outline;
        ctx.globalAlpha = a0 * 0.6;
        ctx.stroke();
        ctx.globalAlpha = a0;
      };
      bead(c.pts[0][0], c.pts[0][1], (on ? 5 : 3.6) * Sz * thin);
      const shownV = level === 1 ? handValue(step, c.order, c.value, knots) : shownValue(level, step, c.order, c.value);
      for (const kn of knotsFor(shownV)) {
        const p = at(kn.frac);
        if (kn.kind === 'single') bead(p[0], p[1], 3.6 * Sz * thin);
        else if (kn.kind === 'eight') {
          const a1 = at(kn.frac - 0.025);
          const a2 = at(kn.frac + 0.025);
          bead(a1[0], a1[1], 3.2 * Sz * thin);
          bead(a2[0], a2[1], 3.2 * Sz * thin);
        } else {
          const a1 = at(kn.frac - 0.01);
          const a2 = at(kn.frac + 0.01);
          const ang = Math.atan2(a2[1] - a1[1], a2[0] - a1[0]);
          const a0 = ctx.globalAlpha;
          ctx.save();
          ctx.translate(p[0], p[1]);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(0, 0, 8 * Sz * thin, 3.8 * Sz * thin, 0, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = col.outline;
          ctx.globalAlpha = a0 * 0.6;
          ctx.lineWidth = Sz;
          ctx.stroke();
          for (let t = 0; t < kn.turns; t++) {
            const x = (-6 + (12 * (t + 0.5)) / kn.turns) * Sz * thin;
            ctx.beginPath();
            ctx.moveTo(x - 0.8 * Sz, -2.6 * Sz * thin);
            ctx.lineTo(x + 0.8 * Sz, 2.6 * Sz * thin);
            ctx.stroke();
          }
          ctx.restore();
          ctx.globalAlpha = a0;
        }
      }
      if (on && level === 1 && step === 1 && text.knotHint && (c.order === KNOT_LEFT || c.order === KNOT_RIGHT)) {
        const p = at(0.5);
        hints.push({ x: p[0] + 10 * Sz, y: p[1], text: text.knotHint });
      }
      if (level === 1 || on) {
        const p = P(c.x + c.dx, len + 14, c.z + c.dz);
        labels.push({ x: p[0], y: p[1], text: `${c.order} · ${shownV ? shownV : text.noKnots}`, color: on ? col.sel : col.ink, alpha: c.alpha });
      }
    }
    // labels: one row per collision, so "25 · no knots" and "13 · 240" never overlap
    const lf = labels.length ? fontPx(13 * Sz) : 0;
    ctx.font = `${lf}px ui-monospace, Consolas, monospace`;
    ctx.textAlign = 'center';
    // no text under the zoom buttons: a label that would fall under them moves to their left (and, last, above them)
    const bar = avoidBox();
    const under = (x0: number, x1: number, y0: number, y1: number): boolean => !!bar && x1 > bar.l && x0 < bar.r && y1 > bar.t && y0 < bar.b;
    const widths = labels.map((l) => ctx.measureText(l.text).width);
    const rowH = Math.max(17 * Sz, lf * 1.45);
    const base = labels.length ? Math.max(...labels.map((l) => l.y)) : 0;
    // every label is placed against all the ones already placed and the zoom buttons, so none overlaps another after a move;
    // it keeps to its cord (a shift of at most 56 CSS px) and keeps a wide gap on its row, so two labels never read as one line
    const gapX = Math.max(6 * Sz, lf * 1.6);
    const maxShift = 56 * dpr;
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const free = (x0: number, x1: number, y0: number, y1: number): boolean =>
      x0 >= 2 && x1 <= W - 2 && !under(x0, x1, y0, y1) && placed.every((q) => x1 + gapX <= q.x0 || x0 >= q.x1 + gapX || y1 + 2 * dpr <= q.y0 || y0 >= q.y1 + 2 * dpr);
    const shifts = [0];
    for (let d = 8 * dpr; d <= maxShift; d += 8 * dpr) shifts.push(-d, d);
    const ys: number[] = [];
    for (let r = 0; r < 8; r++) ys.push(base + r * rowH);
    for (let r = 1; r < 8; r++) ys.push(base - r * rowH);
    const byX = labels.map((_, i) => i).sort((p, q) => labels[p].x - labels[q].x);
    const spot = new Array<{ x: number; y: number }>(labels.length);
    for (const i of byX) {
      const w2 = widths[i] / 2;
      const cx = Math.min(Math.max(labels[i].x, w2 + 2), W - w2 - 2);
      const fits = (x: number, y: number): boolean => y + lf * 0.3 <= H && y - lf >= 0 && free(x - w2, x + w2, y - lf, y + lf * 0.3);
      let got: { x: number; y: number } | null = null;
      for (const y of ys) if (!got && fits(cx, y)) got = { x: cx, y };
      for (const y of ys) for (const d of shifts) if (!got && fits(cx + d, y)) got = { x: cx + d, y };
      if (bar && !got) for (const d of shifts) if (!got && fits(cx + d, bar.t - lf * 0.3 - 4 * dpr)) got = { x: cx + d, y: bar.t - lf * 0.3 - 4 * dpr };
      if (!got) got = { x: cx, y: base + 8 * rowH };
      spot[i] = got;
      placed.push({ x0: got.x - w2, x1: got.x + w2, y0: got.y - lf, y1: got.y + lf * 0.3 });
    }
    drawn = [];
    labels.forEach((l, i) => {
      const { x, y } = spot[i];
      ctx.globalAlpha = l.alpha;
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, x, y);
      drawn.push({ text: l.text, x0: x - widths[i] / 2, x1: x + widths[i] / 2, y0: y - lf, y1: y + lf * 0.3, color: l.color });
    });
    ctx.globalAlpha = 1;
    for (const h of hints) {
      // "+ knot" beside the chosen cord: a pill of the selection color with the stage background as text color
      const hf = fontPx(14 * Sz);
      ctx.font = `600 ${hf}px ui-monospace, Consolas, monospace`;
      const w = ctx.measureText(h.text).width + hf;
      let x = Math.min(h.x, W - w - 4);
      if (under(x, x + w, h.y - hf * 0.85, h.y + hf * 0.65) && bar) x = bar.l - w - 4 * dpr;
      ctx.fillStyle = col.sel;
      ctx.beginPath();
      ctx.roundRect(x, h.y - hf * 0.85, w, hf * 1.5, hf * 0.75);
      ctx.fill();
      ctx.fillStyle = col.bg;
      ctx.textAlign = 'left';
      ctx.fillText(h.text, x + hf / 2, h.y + hf * 0.25);
    }
    if (level < 3) {
      ctx.fillStyle = col.ink;
      const mf = fontPx(13 * S);
      ctx.font = `${mf}px Georgia, serif`;
      ctx.textAlign = 'right';
      ctx.fillText(text.more(total - levelOrders(level, total).length), W - 10 * S, Math.max(18 * S, mf * 1.2));
    }
    ev.onFrame?.();
  }

  const tick = (now: number): void => {
    raf = 0;
    paint(now);
    if (!reduced && !document.hidden) raf = requestAnimationFrame(tick);
  };
  function redraw(): void {
    if (raf) return;
    raf = requestAnimationFrame(tick);
  }

  function pick(order: number | null): void {
    const prev = selected !== null ? byOrder(selected) : undefined;
    if (prev) prev.toZ = 0;
    selected = order !== null && order === selected ? null : order;
    const c = selected !== null ? byOrder(selected) : undefined;
    if (c) c.toZ = SELECT_Z;
    if (reduced) for (const k of items) k.z = k.toZ;
    status.textContent = c ? text.picked(c.order, level === 1 ? handValue(step, c.order, c.value, knots) : shownValue(level, step, c.order, c.value)) : text.idle;
    onPick?.(selected);
    redraw();
  }

  const hit = (px: number, py: number): number | null => {
    let best: number | null = null;
    let bd = 16 * S;
    for (const c of items) {
      if (c.alpha < 0.5) continue;
      for (const p of c.pts) {
        const d = Math.hypot(p[0] - px, p[1] - py);
        if (d < bd) {
          bd = d;
          best = c.order;
        }
      }
    }
    return best;
  };

  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = canvas.getBoundingClientRect();
    const k = W / Math.max(1, r.width);
    return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
  };
  /** Cord 13 can be taken by hand while the game waits for it (level 1, step 0). */
  const grabbable = (): boolean => level === 1 && step === 0;
  const mover = (): Live | undefined => byOrder(MOVER);

  const onDown = (e: PointerEvent): void => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* capture unavailable: the drag still works while the pointer stays over the canvas */
    }
    if (touches.size === 2) {
      // two fingers: pinch to zoom, no rotation and no cord drag
      const [p1, p2] = [...touches.values()];
      pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, z: zoom };
      if (drag?.cord) layout(false);
      drag = null;
      return;
    }
    const [px, py] = local(e);
    if (grabbable() && hit(px, py) === MOVER) {
      // the khipu turns to the front and stays still while the cord is held
      yaw = frontYaw(yaw);
      const m = mover();
      drag = { x: e.clientX, y: e.clientY, moved: 0, cord: true, grab: m ? unprojectX(px) - m.lane : 0 };
    } else drag = { x: e.clientX, y: e.clientY, moved: 0, cord: false, grab: 0 };
    redraw();
  };
  const onMove = (e: PointerEvent): void => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) {
      const [p1, p2] = [...touches.values()];
      setZoom(pinch.z * (Math.hypot(p1.x - p2.x, p1.y - p2.y) / pinch.d));
      return;
    }
    if (!drag) {
      if (e.pointerType === 'mouse') {
        const [px, py] = local(e);
        canvas.style.cursor = grabbable() && hit(px, py) === MOVER ? 'ew-resize' : '';
      }
      return;
    }
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.cord) {
      // one axis only: the cord slides sideways along the primary cord
      const m = mover();
      if (m) {
        const x = clampDrag(unprojectX(local(e)[0]) - drag.grab);
        m.lane = x;
        m.x = x;
      }
    } else {
      yaw += dx * 0.01;
      pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch + dy * 0.006));
    }
    redraw();
  };
  const onUp = (e: PointerEvent): void => {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.moved < 6) {
      const [px, py] = local(e);
      if (d.cord) layout(false);
      const h = hit(px, py);
      if (h !== null && h === selected && ev.onTap?.(h)) return;
      pick(h);
      return;
    }
    if (d.cord) {
      const m = mover();
      const past = !!m && pastDash(m.lane);
      if (!past) layout(false); // back to its lane
      ev.onDrop?.(past);
    }
  };
  const onCancel = (e: PointerEvent): void => {
    touches.delete(e.pointerId);
    pinch = null;
    if (drag?.cord) layout(false);
    drag = null;
  };
  const onKey = (e: KeyboardEvent): void => {
    const k = e.key;
    if (k === 'ArrowRight' && selected === MOVER && grabbable()) {
      // keyboard alternative to the drag: the right arrow carries the chosen cord 13 across the dashed line
      yaw = frontYaw(yaw);
      ev.onDrop?.(true);
    } else if (k === 'ArrowLeft') yaw -= 0.15;
    else if (k === 'ArrowRight') yaw += 0.15;
    else if (k === 'ArrowUp') pitch = Math.max(-PITCH_MAX, pitch - 0.1);
    else if (k === 'ArrowDown') pitch = Math.min(PITCH_MAX, pitch + 0.1);
    else if (k === '+' || k === '=') setZoom(zoom * ZOOM_STEP);
    else if (k === '-') setZoom(zoom / ZOOM_STEP);
    else if (k === '0') resetZoom();
    else if (k === 'Enter' && selected !== null && ev.onEnter?.(selected)) {
      /* the scene used Enter on the chosen cord (a knot) */
    } else if (k === 'Enter') {
      const vis = items.filter((c) => c.toAlpha > 0).map((c) => ({ order: c.order, lane: c.lane }));
      const next = nextOrder(vis, selected);
      if (next !== null) pick(next);
    } else if (k === 'Escape' && selected !== null) pick(selected);
    else return;
    e.preventDefault();
    redraw();
  };
  /** Zoom about a canvas point (device px; the center when omitted), clamped; the plain wheel is never caught. */
  function setZoom(z: number, at?: [number, number]): void {
    const next = clampZoom(z);
    const ratio = next / zoom;
    panX = panFor(panX, at ? at[0] - W / 2 : 0, ratio);
    panY = panFor(panY, at ? at[1] - H / 2 : 0, ratio);
    zoom = next;
    redraw();
  }
  function resetZoom(): void {
    zoom = 1;
    panX = 0;
    panY = 0;
    redraw();
  }
  const onWheel = (e: WheelEvent): void => {
    if (!e.ctrlKey) return; // plain wheel: the page scrolls (the story goes on)
    e.preventDefault(); // Ctrl+wheel, and a trackpad pinch (it arrives as Ctrl+wheel), zoom the stage only
    setZoom(wheelZoom(zoom, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY), local(e));
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(() => redraw());
  ro.observe(canvas);
  const mo = new MutationObserver(() => {
    readColors();
    redraw();
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const scheme = window.matchMedia?.('(prefers-color-scheme: dark)');
  const onScheme = (): void => {
    readColors();
    redraw();
  };
  scheme?.addEventListener?.('change', onScheme);
  const onSheet = (e: Event): void => {
    if (e.target instanceof HTMLLinkElement) onScheme();
  };
  document.addEventListener('load', onSheet, true);
  const vis = (): void => {
    if (!document.hidden) redraw();
  };
  document.addEventListener('visibilitychange', vis);

  const probe = {
    get level(): Level {
      return level;
    },
    get yaw(): number {
      return yaw;
    },
    get pitch(): number {
      return pitch;
    },
    get selected(): number | null {
      return selected;
    },
    cords: (): { order: number; lane: number; x: number; z: number; visible: boolean }[] =>
      items.map((c) => ({ order: c.order, lane: c.lane, x: c.xTip, z: c.zNow, visible: c.alpha > 0.05 })),
    get zoom(): number {
      return zoom;
    },
    /** game step: 0 move cord 13, 1 tie the knots, 2 verify, 3 done */
    get step(): Step {
      return step;
    },
    /** Smallest font size (CSS px) of any text drawn in the last frame; null when the frame drew no text. */
    get labelPx(): number | null {
      return Number.isFinite(labelMin) ? Math.round((labelMin / dpr) * 100) / 100 : null;
    },
    /** Cord labels drawn in the last frame, as viewport CSS px boxes with their color, and the stage background they sit on. */
    labels: (): { text: string; left: number; right: number; top: number; bottom: number; color: string; bg: string }[] => {
      const r = canvas.getBoundingClientRect();
      const k = r.width / Math.max(1, W);
      return drawn.map((d) => ({ text: d.text, left: r.left + d.x0 * k, right: r.left + d.x1 * k, top: r.top + d.y0 * k, bottom: r.top + d.y1 * k, color: d.color, bg: col.bg }));
    },
    /** Viewport CSS px of the middle of the visible part of a cord, from the points the last frame drew; null if not drawn. */
    screen: (order: number): { x: number; y: number } | null => {
      const c = byOrder(order);
      if (!c || c.alpha < 0.05 || !c.pts.length) return null;
      // only the part of the cord that is on screen: inside the canvas and inside the viewport, so a tap there lands on it
      const r = canvas.getBoundingClientRect();
      const k = r.width / Math.max(1, W);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const inside = c.pts
        .filter((p) => p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H)
        .map((p) => ({ x: r.left + p[0] * k, y: r.top + p[1] * k }))
        .filter((p) => p.x >= 0 && p.x <= vw && p.y >= 0 && p.y <= vh);
      if (!inside.length) return null;
      return inside[Math.floor(inside.length / 2)];
    },
  };
  Object.defineProperty(window, '__chiqaqStage', { value: probe, configurable: true });

  readColors();
  layout(true);
  status.textContent = text.idle;
  return {
    setLevel(l) {
      level = l;
      if (selected !== null) {
        const c = byOrder(selected);
        if (c) c.toZ = 0;
        selected = null;
        status.textContent = text.idle;
        onPick?.(null);
      }
      layout(true);
    },
    setStep(s) {
      step = s;
      layout(false);
    },
    setKnots(k) {
      knots = { ...k };
      redraw();
    },
    zoomBy(f) {
      setZoom(zoom * f);
    },
    resetZoom,
    pick,
    screen: (order) => probe.screen(order),
    cordX(order) {
      const c = byOrder(order);
      if (!c || c.alpha < 0.05 || !c.pts.length) return null;
      const inside = c.pts.filter((p) => p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H);
      if (!inside.length) return null;
      const r = canvas.getBoundingClientRect();
      return r.left + inside[Math.floor(inside.length / 2)][0] * (r.width / Math.max(1, W));
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      scheme?.removeEventListener?.('change', onScheme);
      document.removeEventListener('load', onSheet, true);
      document.removeEventListener('visibilitychange', vis);
      canvas.removeEventListener('wheel', onWheel);
    },
  };
}
