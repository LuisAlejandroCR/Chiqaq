// story2Stage.ts: the 3D khipu of story scene 2 (QU1001 by blocks), drawn on a 2D canvas with the same perspective and look as
// scene 1 (storyStage.ts: thin outlined cords, outlined beads for knots, a tie bead, an oval long knot). Each of the 26 cords keeps
// its lane: it only swings a little sideways at the tip (pendulum, a small share of the lane spacing). Levels color the blocks, number
// the cords or point at the residual cords; a picked block comes forward in depth. The travel from scene 1 brings the cords down by
// groups, tied to the scroll, with the same lateral sweep for every cord. Publishes a read-only probe at window.__chiqaqStage2 that
// reads the very variables the render uses: x is the lateral position of the drawn tip, z its depth, visible whether the last painted
// frame drew the cord, labelPx the smallest font of that frame (null when it drew no text).
import type { Rgb } from './types';
import { knotsFor } from './khipu3dMath';
import { clampZoom, labelRows, lean, panFor, pendulum, wheelZoom, ZOOM_STEP } from './storyModel';
import { PICK_Z, SPACING2, blockOf, flight, flyAlpha, flyY, lane2, levelAlpha, sweep, travelGroup } from './story2Model';
import type { Block, Level2 } from './story2Model';

export interface Stage2Cord {
  order: number;
  value: number | null;
  rgb: Rgb | Rgb[] | null;
}

export interface Stage2Text {
  residual: (sum: number) => string;
  /** level 1: the name of each block, drawn under its cords (optional) */
  blocks?: { st: string; lo: string };
}

interface Live2 extends Stage2Cord {
  block: Block;
  group: number;
  lane: number;
  alpha: number; // opacity drawn now
  toAlpha: number;
  z: number; // depth drawn now (no depth sway: only the picked block moves in z)
  toZ: number;
  dx: number; // lean plus pendulum of the tip, drawn now
  fly: number; // flight progress drawn now (1 = at rest)
  dy: number; // vertical offset of the flight, drawn now
  sw: number; // lateral sweep of the tip, drawn now
  xTip: number;
  shown: boolean; // drawn in the last painted frame
}

export interface Stage2 {
  setLevel(l: Level2): void;
  pickBlock(b: Block | null): void;
  setTravel(p: number): void;
  zoomBy(f: number): void;
  resetZoom(): void;
}

const TAU = 90;
const PITCH0 = 0.22;
const PITCH_MAX = 0.9;
/** Font sizes in CSS px: cord numbers (mono) and the residual note. */
const NUM_PX = 14;
const NOTE_PX = 16;
const css = (el: Element, name: string, fallback: string): string => getComputedStyle(el).getPropertyValue(name).trim() || fallback;

export function mountStage2(canvas: HTMLCanvasElement, cords: Stage2Cord[], text: Stage2Text, reduced: boolean, residualSum: number): Stage2 {
  const total = cords.length;
  const items: Live2[] = cords.map((c) => {
    const lane = lane2(c.order, total);
    return { ...c, block: blockOf(c.order), group: travelGroup(c.order), lane, alpha: 1, toAlpha: 1, z: 0, toZ: 0, dx: 0, fly: 1, dy: 0, sw: 0, xTip: lane, shown: false };
  });
  const ctx = canvas.getContext('2d');
  let level: Level2 = 1;
  let picked: Block | null = null;
  let travel = 1;
  let yaw = 0;
  let pitch = PITCH0;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let S = 1;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let last = 0;
  let raf = 0;
  let onScreen = true;
  let painted = false;
  let labelPx: number | null = null;
  let drag: { x: number; y: number } | null = null;
  const touches = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; z: number } | null = null;
  let col = { st: '#7f5a0f', lo: '#33449a', re: '#a3203a', bar: '#b9ad9a', outline: '#1f1a16', ink: '#5e554b', dark: false };

  const readColors = (): void => {
    col = {
      st: css(canvas, '--gold', col.st),
      lo: css(canvas, '--s2-lo', col.lo),
      re: css(canvas, '--signal', col.re),
      bar: css(canvas, '--st-bar', col.bar),
      outline: css(canvas, '--st-outline', col.outline),
      ink: css(canvas, '--st-ink', col.ink),
      dark: document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches),
    };
  };

  function targets(): void {
    for (const c of items) {
      const f = reduced ? 1 : flight(c.group, travel);
      c.toAlpha = levelAlpha(level, c.block, picked) * (reduced ? 1 : flyAlpha(f));
      c.toZ = picked && c.block === picked ? PICK_Z : 0;
      if (reduced) {
        c.alpha = c.toAlpha;
        c.z = c.toZ;
      }
    }
  }

  const stepNow = (now: number): void => {
    const dt = Math.min(now - (last || now), 50);
    last = now;
    const k = reduced ? 1 : 1 - Math.exp(-dt / TAU);
    const ease = (v: number, to: number, eps: number): number => (Math.abs(to - v) < eps ? to : v + (to - v) * k);
    for (const c of items) {
      c.alpha = ease(c.alpha, c.toAlpha, 0.01);
      c.z = ease(c.z, c.toZ, 0.05);
      const pd = pendulum(now, c.order, SPACING2, !reduced);
      c.dx = pd.dx + lean(c.order, SPACING2);
      const f = reduced ? 1 : (flight(c.group, travel) ?? 0);
      c.fly = f;
      c.dy = flyY(f);
      c.sw = sweep(f, 1);
      c.xTip = c.lane + c.dx + c.sw;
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
    const qy = 26 * S + (H - 230 * S) * 0.3 + Y * f * S - H / 2; // the drawing sits a little high: numbers and notes go below
    return [W / 2 + panX + qx * zoom, H / 2 + panY + qy * zoom, Z];
  };

  function resize(): void {
    const r = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    W = w;
    H = h;
    S = Math.min(W / 380, H / 230);
  }

  function paint(now: number): void {
    stepNow(now);
    if (!ctx || !onScreen) return;
    resize();
    ctx.clearRect(0, 0, W, H);
    const Sz = S * zoom;
    const len = 150;
    let minFont = Infinity;
    const font = (px: number, family: string): void => {
      ctx.font = `${px * dpr}px ${family}`;
      minFont = Math.min(minFont, px);
    };
    const xs = items.map((c) => c.lane);
    const a = P(Math.min(...xs) - 16, 0, 0);
    const b = P(Math.max(...xs) + 16, 0, 0);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = col.bar;
    ctx.lineWidth = 5 * Sz;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    const order = items.filter((c) => c.alpha > 0.05).map((c) => ({ c, d: P(c.lane, 60, c.z)[2] })).sort((p, q) => q.d - p.d);
    painted = true;
    for (const c of items) c.shown = c.alpha > 0.05;
    const labels: { x: number; y: number; text: string; color: string; alpha: number }[] = [];
    for (const { c } of order) {
      const color = col[c.block];
      // pendulum and flight: the tie stays on the primary cord line, the tip carries the lean, the swing and the sweep
      const at = (s: number): [number, number, number] => P(c.lane + c.dx * s * s + sweep(c.fly, s), s * len + c.dy, c.z);
      const pts = Array.from({ length: 13 }, (_, i) => at(i / 12));
      const w = 2.4 * Sz;
      const trace = (): void => {
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.stroke();
      };
      ctx.lineCap = 'round';
      if (!col.dark) {
        ctx.globalAlpha = c.alpha * 0.45;
        ctx.strokeStyle = col.outline;
        ctx.lineWidth = w + 1.6 * Sz;
        trace();
      }
      ctx.globalAlpha = c.alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      trace();
      const bead = (x: number, y: number, r: number): void => {
        const a0 = ctx.globalAlpha;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 0.8 * Sz;
        ctx.strokeStyle = col.outline;
        ctx.globalAlpha = a0 * 0.6;
        ctx.stroke();
        ctx.globalAlpha = a0;
      };
      bead(pts[0][0], pts[0][1], 3 * Sz);
      for (const kn of knotsFor(c.value)) {
        const p = at(kn.frac);
        if (kn.kind === 'single') bead(p[0], p[1], 2.8 * Sz);
        else if (kn.kind === 'eight') {
          const a1 = at(kn.frac - 0.025);
          const a2 = at(kn.frac + 0.025);
          bead(a1[0], a1[1], 2.5 * Sz);
          bead(a2[0], a2[1], 2.5 * Sz);
        } else {
          const a1 = at(kn.frac - 0.01);
          const a2 = at(kn.frac + 0.01);
          const ang = Math.atan2(a2[1] - a1[1], a2[0] - a1[0]);
          ctx.save();
          ctx.translate(p[0], p[1]);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(0, 0, 6 * Sz, 3 * Sz, 0, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.strokeStyle = col.outline;
          ctx.globalAlpha = c.alpha * 0.6;
          ctx.lineWidth = 0.8 * Sz;
          ctx.stroke();
          ctx.restore();
          ctx.globalAlpha = c.alpha;
        }
      }
      if (level === 2 && c.fly >= 1) {
        const p = at(1);
        labels.push({ x: p[0], y: p[1] + 12 * Sz, text: String(c.order), color, alpha: Math.max(c.alpha, 0.6) });
      }
    }
    // level 2: the number of every cord under its tip; a label that would collide drops to the next row
    if (labels.length) {
      font(NUM_PX, 'ui-monospace, Consolas, monospace');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const rows = labelRows(labels.map((l) => ({ x: l.x, w: ctx.measureText(l.text).width })), 3 * dpr);
      const base = Math.max(...labels.map((l) => l.y));
      labels.forEach((l, i) => {
        ctx.globalAlpha = l.alpha;
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, l.x, base + rows[i] * (NUM_PX + 3) * dpr);
      });
    }
    // level 1: the name of each block under the middle of its main run of cords
    if (level === 1 && text.blocks) {
      font(NUM_PX, 'ui-monospace, Consolas, monospace');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const b of ['st', 'lo'] as const) {
        // the label stays put during the trip: it sits under the middle of the whole block (its final lanes) and shows once
        // a first cord of the block has landed, instead of following the middle of the cords landed so far
        const all = items.filter((c) => c.block === b).sort((p, q) => p.lane - q.lane);
        if (!all.some((c) => c.fly >= 1)) continue;
        const mid = all[Math.floor((all.length - 1) / 2)];
        const p = P(mid.lane, len + 18, mid.z);
        ctx.globalAlpha = Math.max(levelAlpha(level, b, picked), 0.6);
        ctx.fillStyle = col[b];
        ctx.fillText(text.blocks[b], p[0], p[1]);
      }
    }
    // level 3: the residual cords and their sum, under their tips
    if (level === 3) {
      const rest = items.filter((c) => c.block === 're' && c.fly >= 1);
      if (rest.length) {
        const mid = rest[Math.floor(rest.length / 2)];
        const p = P(mid.lane, len + 18, mid.z);
        font(NOTE_PX, 'Georgia, serif');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.globalAlpha = 1;
        ctx.fillStyle = col.re;
        const s = text.residual(residualSum);
        const wText = ctx.measureText(s).width;
        const x = Math.max(wText / 2 + 6 * dpr, Math.min(W - wText / 2 - 6 * dpr, p[0]));
        ctx.fillText(s, x, p[1]);
      }
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic';
    labelPx = minFont < Infinity ? minFont : null;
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
    yaw = 0;
    pitch = PITCH0;
    redraw();
  }
  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = canvas.getBoundingClientRect();
    const k = W / Math.max(1, r.width);
    return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
  };
  canvas.addEventListener('pointerdown', (e) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* capture unavailable: the drag still works over the canvas */
    }
    if (touches.size === 2) {
      const [p1, p2] = [...touches.values()];
      pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, z: zoom };
      drag = null;
      return;
    }
    drag = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) {
      const [p1, p2] = [...touches.values()];
      setZoom(pinch.z * (Math.hypot(p1.x - p2.x, p1.y - p2.y) / pinch.d));
      return;
    }
    if (!drag) return;
    yaw += (e.clientX - drag.x) * 0.01;
    pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch + (e.clientY - drag.y) * 0.006));
    drag = { x: e.clientX, y: e.clientY };
    redraw();
  });
  const end = (e: PointerEvent): void => {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return; // plain wheel: the page scrolls
      e.preventDefault();
      setZoom(wheelZoom(zoom, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY), local(e));
    },
    { passive: false },
  );
  canvas.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft') yaw -= 0.15;
    else if (k === 'ArrowRight') yaw += 0.15;
    else if (k === 'ArrowUp') pitch = Math.max(-PITCH_MAX, pitch - 0.1);
    else if (k === 'ArrowDown') pitch = Math.min(PITCH_MAX, pitch + 0.1);
    else if (k === '+' || k === '=') setZoom(zoom * ZOOM_STEP);
    else if (k === '-') setZoom(zoom / ZOOM_STEP);
    else if (k === '0') resetZoom();
    else return;
    e.preventDefault();
    redraw();
  });
  new ResizeObserver(() => redraw()).observe(canvas);
  new IntersectionObserver((es) => {
    onScreen = es.some((x) => x.isIntersecting);
    redraw();
  }).observe(canvas);
  new MutationObserver(() => {
    readColors();
    redraw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) redraw();
  });

  const probe = {
    get level(): Level2 {
      return level;
    },
    get yaw(): number {
      return yaw;
    },
    get zoom(): number {
      return zoom;
    },
    get picked(): Block | null {
      return picked;
    },
    /** smallest font (CSS px) drawn on the canvas in the last painted frame; null when that frame drew no text */
    get labelPx(): number | null {
      return labelPx;
    },
    /** scroll progress of the travel from scene 1 (1 = every cord at rest) */
    get travel(): number {
      return travel;
    },
    cords: (): { order: number; lane: number; x: number; z: number; visible: boolean; block: Block }[] =>
      items.map((c) => ({ order: c.order, lane: c.lane, x: c.xTip, z: c.z, visible: c.shown, block: c.block })),
  };
  Object.defineProperty(window, '__chiqaqStage2', { value: probe, configurable: true });

  function snap(): void {
    for (const c of items) {
      c.alpha = c.toAlpha;
      c.z = c.toZ;
    }
  }
  readColors();
  targets();
  snap();
  stepNow(performance.now());
  redraw();
  return {
    setLevel(l) {
      level = l;
      targets();
      redraw();
    },
    pickBlock(b) {
      picked = b;
      targets();
      redraw();
    },
    setTravel(p) {
      if (p === travel) return;
      travel = p;
      targets();
      if (!painted || !onScreen) snap(); // nobody sees the fade: the next frame drawn shows the stage of the scroll
      redraw();
    },
    zoomBy(f) {
      setZoom(zoom * f);
    },
    resetZoom,
  };
}
