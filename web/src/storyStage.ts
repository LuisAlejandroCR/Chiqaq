// storyStage.ts: the 3D khipu of story scene 1, drawn on a 2D canvas with our own perspective (no library, no model file).
// Reads the real cords of QU1001; turns 360 degrees (drag, arrows), picks a cord (click, Enter). A cord never leaves its lane:
// it only bobs a little in depth (z); the picked one turns red and comes toward the viewer. Publishes a read-only probe at
// window.__chiqaqStage that reads the very variables the render uses, so what it reports is what is drawn: x is the lateral
// position of the cord TIP (anchor plus lean plus pendulum), z the depth of the tip. Look: thin cords, a dark outline on light
// ones, round outlined beads for knots, a tie bead on the primary cord, an oval long knot (as in khipuCanvas.ts).
import type { Rgb } from './types';
import { colorStops, knotsFor } from './khipu3dMath';
import { SELECT_Z, lanes, laneSpacing, lean, levelOrders, nextOrder, pendulum, restLane, shownValue } from './storyModel';
import type { Level, Step } from './storyModel';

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
  pick(order: number | null): void;
  destroy(): void;
}

const TAU = 90; // ms: easing of lane changes, fades and the forward step
const YAW0 = -0.35;
const PITCH0 = 0.22;
const PITCH_MAX = 0.9;

const css = (el: Element, name: string, fallback: string): string => getComputedStyle(el).getPropertyValue(name).trim() || fallback;

export function mountStage(canvas: HTMLCanvasElement, status: HTMLElement, cords: StageCord[], text: StageText, reduced: boolean, onPick?: (order: number | null) => void): Stage {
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
  let drag: { x: number; y: number; moved: number } | null = null;
  let col = { bar: '#b9ad9a', dash: '#bdb1a0', outline: '#1f1a16', sel: '#a3203a', ink: '#5e554b', dark: false };

  const readColors = (): void => {
    const dark = document.documentElement.dataset.theme === 'dark';
    col = {
      bar: css(canvas, '--st-bar', col.bar),
      dash: css(canvas, '--st-dash', col.dash),
      outline: css(canvas, '--st-outline', col.outline),
      sel: css(canvas, '--st-sel', col.sel),
      ink: css(canvas, '--st-ink', col.ink),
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
    return [W / 2 + X * f * S, 32 * S + Y * f * S, Z];
  };

  function resize(): void {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    W = w;
    H = h;
    S = Math.min(W / 440, H / 230);
  }

  function paint(now: number): void {
    if (!ctx) return;
    resize();
    stepNow(now);
    ctx.clearRect(0, 0, W, H);
    const shown = items.filter((c) => c.alpha > 0.05);
    if (shown.length) {
      const xs = shown.map((c) => c.lane);
      const a = P(Math.min(...xs) - 30, 0, 0);
      const b = P(Math.max(...xs) + 30, 0, 0);
      ctx.strokeStyle = col.bar;
      ctx.lineWidth = 5 * S;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    if (level === 1) {
      const d0 = P(0, -10, 0);
      const d1 = P(0, 150, 0);
      ctx.setLineDash([4 * S, 4 * S]);
      ctx.lineWidth = S;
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
    for (const { c } of order) {
      const on = c.order === selected;
      // pendulum around the tie: the tip moves by (dx, dz), the tie stays on the primary cord (s = 0)
      const at = (s: number): [number, number, number] => P(c.x + c.dx * s * s, s * len, c.z + c.dz * s * s);
      const raw = Array.from({ length: 13 }, (_, k) => at(k / 12));
      c.pts = raw.map((p) => [p[0], p[1]] as [number, number]);
      const stops = colorStops(c.rgb, [200, 190, 170]);
      const rgbOf = (rgb: Rgb): string => `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      const light = stops.some((q) => (0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]) / 255 > 0.82);
      const w = (level === 3 ? 2.2 : 3) * S;
      const trace = (): void => {
        ctx.beginPath();
        c.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.stroke();
      };
      ctx.globalAlpha = c.alpha;
      ctx.lineCap = 'round';
      if (on) {
        ctx.strokeStyle = col.sel;
        ctx.globalAlpha = c.alpha * 0.5;
        ctx.lineWidth = w + 6 * S;
        trace();
        ctx.globalAlpha = c.alpha;
      }
      if (light && !col.dark && !on) {
        ctx.strokeStyle = col.outline;
        ctx.globalAlpha = c.alpha * 0.55;
        ctx.lineWidth = w + 2 * S;
        trace();
        ctx.globalAlpha = c.alpha;
      }
      ctx.lineWidth = w;
      ctx.strokeStyle = on ? col.sel : rgbOf(stops[0]);
      trace();
      if (!on && stops.length > 1) {
        ctx.setLineDash([7 * S, 7 * S]);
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
        ctx.lineWidth = S;
        ctx.strokeStyle = col.outline;
        ctx.globalAlpha = a0 * 0.6;
        ctx.stroke();
        ctx.globalAlpha = a0;
      };
      bead(c.pts[0][0], c.pts[0][1], (on ? 5 : 3.6) * S * thin);
      const shownV = shownValue(level, step, c.order, c.value);
      for (const kn of knotsFor(shownV)) {
        const p = at(kn.frac);
        if (kn.kind === 'single') bead(p[0], p[1], 3.6 * S * thin);
        else if (kn.kind === 'eight') {
          const a1 = at(kn.frac - 0.025);
          const a2 = at(kn.frac + 0.025);
          bead(a1[0], a1[1], 3.2 * S * thin);
          bead(a2[0], a2[1], 3.2 * S * thin);
        } else {
          const a1 = at(kn.frac - 0.01);
          const a2 = at(kn.frac + 0.01);
          const ang = Math.atan2(a2[1] - a1[1], a2[0] - a1[0]);
          const a0 = ctx.globalAlpha;
          ctx.save();
          ctx.translate(p[0], p[1]);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(0, 0, 8 * S * thin, 3.8 * S * thin, 0, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = col.outline;
          ctx.globalAlpha = a0 * 0.6;
          ctx.lineWidth = S;
          ctx.stroke();
          for (let t = 0; t < kn.turns; t++) {
            const x = (-6 + (12 * (t + 0.5)) / kn.turns) * S * thin;
            ctx.beginPath();
            ctx.moveTo(x - 0.8 * S, -2.6 * S * thin);
            ctx.lineTo(x + 0.8 * S, 2.6 * S * thin);
            ctx.stroke();
          }
          ctx.restore();
          ctx.globalAlpha = a0;
        }
      }
      if (level === 1 || on) {
        const p = P(c.x + c.dx, len + 14, c.z + c.dz);
        ctx.fillStyle = on ? col.sel : col.ink;
        ctx.font = `${13 * S}px ui-monospace, Consolas, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`${c.order} · ${shownV ? shownV : text.noKnots}`, p[0], p[1]);
      }
    }
    ctx.globalAlpha = 1;
    if (level < 3) {
      ctx.fillStyle = col.ink;
      ctx.font = `${13 * S}px Georgia, serif`;
      ctx.textAlign = 'right';
      ctx.fillText(text.more(total - levelOrders(level, total).length), W - 10 * S, 18 * S);
    }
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
    status.textContent = c ? text.picked(c.order, shownValue(level, step, c.order, c.value)) : text.idle;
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

  const onDown = (e: PointerEvent): void => {
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* capture unavailable: the drag still works while the pointer stays over the canvas */
    }
  };
  const onMove = (e: PointerEvent): void => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * 0.01;
    pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch + dy * 0.006));
    drag.x = e.clientX;
    drag.y = e.clientY;
    redraw();
  };
  const onUp = (e: PointerEvent): void => {
    if (drag && drag.moved < 6) {
      const r = canvas.getBoundingClientRect();
      const dpr = W / r.width;
      pick(hit((e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr));
    }
    drag = null;
  };
  const onKey = (e: KeyboardEvent): void => {
    const k = e.key;
    if (k === 'ArrowLeft') yaw -= 0.15;
    else if (k === 'ArrowRight') yaw += 0.15;
    else if (k === 'ArrowUp') pitch = Math.max(-PITCH_MAX, pitch - 0.1);
    else if (k === 'ArrowDown') pitch = Math.min(PITCH_MAX, pitch + 0.1);
    else if (k === 'Enter') {
      const vis = items.filter((c) => c.toAlpha > 0).map((c) => ({ order: c.order, lane: c.lane }));
      const next = nextOrder(vis, selected);
      if (next !== null) pick(next);
    } else if (k === 'Escape' && selected !== null) pick(selected);
    else return;
    e.preventDefault();
    redraw();
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(() => redraw());
  ro.observe(canvas);
  const mo = new MutationObserver(() => {
    readColors();
    redraw();
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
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
    pick,
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', vis);
    },
  };
}
